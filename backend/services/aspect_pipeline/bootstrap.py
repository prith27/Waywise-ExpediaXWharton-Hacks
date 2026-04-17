from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timezone
from hashlib import sha256
from typing import Any
from uuid import uuid4

import pandas as pd

from data.loader import get_properties, get_reviews
from db.aspect_pipeline_models import AspectBootstrapJob, ReviewAspectEvidence
from db.database import SessionLocal
from services.aspect_pipeline.config import DEFAULT_FUZZY_THRESHOLD, DEFAULT_USE_FUZZY
from services.aspect_pipeline.evidence import (
    EVIDENCE_SOURCE_BOOTSTRAP,
    analyze_review,
    persist_collapsed_rows,
)
from services.aspect_pipeline.state_store import rebuild_hotel_aspect_state

JOB_STATUS_QUEUED = "queued"
JOB_STATUS_RUNNING = "running"
JOB_STATUS_SUCCEEDED = "succeeded"
JOB_STATUS_FAILED = "failed"
ACTIVE_JOB_STATUSES = {JOB_STATUS_QUEUED, JOB_STATUS_RUNNING}

_bootstrap_executor = ThreadPoolExecutor(max_workers=1)


def _safe_date(value: Any) -> date | None:
    if value is None:
        return None
    if isinstance(value, date):
        return value
    try:
        parsed = pd.to_datetime(value, format="mixed", dayfirst=False, errors="coerce")
    except Exception:
        return None
    if pd.isna(parsed):
        return None
    return parsed.date()


def _stable_review_id(hotel_id: str, acquisition_date: date | None, review_text: str) -> str:
    material = f"{hotel_id}|{acquisition_date.isoformat() if acquisition_date else ''}|{review_text.strip()}"
    digest = sha256(material.encode("utf-8")).hexdigest()[:20]
    return f"csv-{digest}"


def _target_hotels(target_hotel_id: str | None) -> list[str]:
    if target_hotel_id:
        return [target_hotel_id]
    return [str(row["id"]) for row in get_properties()]


def _eligible_review_rows(hotel_id: str) -> list[dict[str, Any]]:
    rows = get_reviews(hotel_id)
    return [row for row in rows if str(row.get("review_text") or "").strip()]


def _process_hotel(
    db: Any,
    *,
    hotel_id: str,
    as_of: date,
) -> tuple[int, int, int]:
    db.query(ReviewAspectEvidence).filter(
        ReviewAspectEvidence.hotel_id == hotel_id,
        ReviewAspectEvidence.source == EVIDENCE_SOURCE_BOOTSTRAP,
    ).delete(synchronize_session=False)
    db.commit()

    review_rows = _eligible_review_rows(hotel_id)
    processed_reviews = 0
    evidence_rows_written = 0
    for review_row in review_rows:
        review_text = str(review_row.get("review_text") or "").strip()
        acquisition_date = _safe_date(review_row.get("acquisition_date"))
        collapsed = analyze_review(
            review_text,
            use_fuzzy=DEFAULT_USE_FUZZY,
            fuzzy_threshold=DEFAULT_FUZZY_THRESHOLD,
        )
        if not collapsed:
            processed_reviews += 1
            continue
        review_id = _stable_review_id(hotel_id, acquisition_date, review_text)
        inserted = persist_collapsed_rows(
            db,
            hotel_id=hotel_id,
            review_id=review_id,
            source=EVIDENCE_SOURCE_BOOTSTRAP,
            acquisition_date=acquisition_date,
            rows=collapsed,
            commit=False,
        )
        evidence_rows_written += inserted
        processed_reviews += 1

    db.commit()
    rebuilt_rows = rebuild_hotel_aspect_state(db, hotel_id=hotel_id, as_of=as_of)
    return processed_reviews, evidence_rows_written, len(rebuilt_rows)


def _run_job(job_id: str) -> None:
    db = SessionLocal()
    try:
        job = db.query(AspectBootstrapJob).filter(AspectBootstrapJob.id == job_id).one()
        job.status = JOB_STATUS_RUNNING
        job.started_at = datetime.now(timezone.utc)
        db.commit()

        hotels = _target_hotels(job.target_hotel_id)
        job.total_hotels = len(hotels)
        db.commit()

        job.total_reviews = sum(len(_eligible_review_rows(hotel_id)) for hotel_id in hotels)
        db.commit()

        for hotel_id in hotels:
            processed_reviews, written_evidence_rows, rebuilt_state_rows = _process_hotel(
                db,
                hotel_id=hotel_id,
                as_of=job.as_of_date,
            )
            job.processed_hotels += 1
            job.processed_reviews += processed_reviews
            job.evidence_rows_written += written_evidence_rows
            job.state_rows_written += rebuilt_state_rows
            db.commit()

        job.status = JOB_STATUS_SUCCEEDED
        job.finished_at = datetime.now(timezone.utc)
        db.commit()
    except Exception as exc:  # broad by design to persist terminal job state
        job = db.query(AspectBootstrapJob).filter(AspectBootstrapJob.id == job_id).one_or_none()
        if job is not None:
            job.status = JOB_STATUS_FAILED
            job.error_message = str(exc)
            job.finished_at = datetime.now(timezone.utc)
            db.commit()
    finally:
        db.close()


def get_active_job(db: Any) -> AspectBootstrapJob | None:
    return (
        db.query(AspectBootstrapJob)
        .filter(AspectBootstrapJob.status.in_(ACTIVE_JOB_STATUSES))
        .order_by(AspectBootstrapJob.created_at.desc())
        .first()
    )


def get_job_by_id(db: Any, job_id: str) -> AspectBootstrapJob | None:
    return db.query(AspectBootstrapJob).filter(AspectBootstrapJob.id == job_id).one_or_none()


def start_bootstrap_job(
    db: Any,
    *,
    target_hotel_id: str | None,
    as_of: date,
) -> tuple[bool, AspectBootstrapJob, str]:
    active_job = get_active_job(db)
    if active_job is not None:
        return (
            False,
            active_job,
            "A bootstrap job is already running or queued.",
        )

    scope = "single_hotel" if target_hotel_id else "full"
    job = AspectBootstrapJob(
        id=str(uuid4()),
        scope=scope,
        target_hotel_id=target_hotel_id,
        status=JOB_STATUS_QUEUED,
        as_of_date=as_of,
        total_hotels=0,
        processed_hotels=0,
        total_reviews=0,
        processed_reviews=0,
        evidence_rows_written=0,
        state_rows_written=0,
    )
    db.add(job)
    db.commit()
    db.refresh(job)
    _bootstrap_executor.submit(_run_job, job.id)
    return True, job, "Bootstrap job started."
