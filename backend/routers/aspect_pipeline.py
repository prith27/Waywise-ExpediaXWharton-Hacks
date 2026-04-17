from __future__ import annotations

from datetime import date
from typing import Annotated
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from db.aspect_pipeline_models import HotelAspectState, ReviewAspectEvidence
from db.aspect_pipeline_schemas import (
    AspectBootstrapJobOut,
    BootstrapStartRequest,
    BootstrapStartResponse,
    FollowUpQuestionsRequest,
    FollowUpQuestionsResponse,
    FollowUpQuestionOut,
    HotelAspectTableResponse,
    HotelAspectStateOut,
    IncrementalReviewRequest,
    IncrementalReviewResponse,
    OnlineAspectCandidateOut,
    RebuildHotelAspectStateResponse,
    TopAspectCandidatesResponse,
)
from db.database import get_db
from services.aspect_pipeline.bootstrap import get_job_by_id, start_bootstrap_job
from services.aspect_pipeline.evidence import (
    EVIDENCE_SOURCE_INCREMENTAL,
    analyze_review,
    persist_collapsed_rows,
)
from services.aspect_pipeline.online import fetch_top_hotel_candidates
from services.aspect_pipeline.state_store import rebuild_hotel_aspect_state
from services.question_gen import generate_structured_follow_up_questions

router = APIRouter()


def _candidate_out(row) -> OnlineAspectCandidateOut:
    return OnlineAspectCandidateOut(
        aspect=row.taxonomy_label,
        combined_score=float(row.combined_score),
        coverage_deficiency=float(row.coverage_deficiency),
        staleness=float(row.staleness),
        uncertainty=float(row.uncertainty),
        dominant_polarity=str(row.dominant_polarity),
        evidence_rows=int(row.evidence_rows),
    )


@router.get("/aspect-pipeline/top-candidates/{hotel_id}", response_model=TopAspectCandidatesResponse)
def get_top_aspect_candidates(hotel_id: str, db: Annotated[Session, Depends(get_db)]):
    rows = fetch_top_hotel_candidates(db, hotel_id=hotel_id)
    candidates = [_candidate_out(row) for row in rows]
    return TopAspectCandidatesResponse(hotel_id=hotel_id, count=len(candidates), candidates=candidates)


@router.get(
    "/aspect-pipeline/hotel-state/{hotel_id}",
    response_model=HotelAspectTableResponse,
    responses={404: {"description": "No aspect state found for this hotel"}},
)
def get_hotel_aspect_table(hotel_id: str, db: Annotated[Session, Depends(get_db)]):
    rows = (
        db.query(HotelAspectState)
        .filter(HotelAspectState.hotel_id == hotel_id)
        .order_by(HotelAspectState.combined_score.desc())
        .all()
    )
    if not rows:
        raise HTTPException(status_code=404, detail=f"No aspect state found for hotel: {hotel_id}")
    return HotelAspectTableResponse(
        hotel_id=hotel_id,
        count=len(rows),
        rows=[HotelAspectStateOut.model_validate(r) for r in rows],
    )


@router.post(
    "/aspect-pipeline/hotel-state/{hotel_id}/rebuild",
    response_model=RebuildHotelAspectStateResponse,
)
def rebuild_single_hotel_aspect_state(
    hotel_id: str,
    db: Annotated[Session, Depends(get_db)],
    as_of: date | None = None,
):
    as_of_date = as_of or date.today()
    rows = rebuild_hotel_aspect_state(db, hotel_id=hotel_id, as_of=as_of_date)
    return RebuildHotelAspectStateResponse(
        hotel_id=hotel_id,
        as_of=as_of_date,
        count=len(rows),
        rows=rows,
    )


@router.post("/aspect-pipeline/bootstrap/start", response_model=BootstrapStartResponse, status_code=202)
def start_aspect_bootstrap(
    payload: BootstrapStartRequest,
    db: Annotated[Session, Depends(get_db)],
):
    as_of_date = payload.as_of or date.today()
    started, job, message = start_bootstrap_job(
        db,
        target_hotel_id=payload.hotel_id,
        as_of=as_of_date,
    )
    return BootstrapStartResponse(
        started=started,
        message=message,
        job=AspectBootstrapJobOut.model_validate(job),
    )


@router.post(
    "/aspect-pipeline/incremental-review",
    response_model=IncrementalReviewResponse,
    responses={502: {"description": "Incremental aspect analysis failed"}},
)
def process_incremental_review(
    payload: IncrementalReviewRequest,
    db: Annotated[Session, Depends(get_db)],
):
    try:
        rows = analyze_review(
            payload.review_text,
            use_fuzzy=payload.use_fuzzy,
            fuzzy_threshold=payload.fuzzy_threshold,
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Incremental aspect analysis failed: {exc}") from exc

    review_id = payload.review_id or f"incremental-{uuid4()}"
    db.query(ReviewAspectEvidence).filter(
        ReviewAspectEvidence.hotel_id == payload.hotel_id,
        ReviewAspectEvidence.review_id == review_id,
        ReviewAspectEvidence.source == EVIDENCE_SOURCE_INCREMENTAL,
    ).delete(synchronize_session=False)

    evidence_count = persist_collapsed_rows(
        db,
        hotel_id=payload.hotel_id,
        review_id=review_id,
        source=EVIDENCE_SOURCE_INCREMENTAL,
        acquisition_date=payload.acquisition_date,
        rows=rows,
        commit=False,
    )
    db.commit()

    as_of_date = payload.as_of or date.today()
    state_rows = rebuild_hotel_aspect_state(db, hotel_id=payload.hotel_id, as_of=as_of_date)
    return IncrementalReviewResponse(
        hotel_id=payload.hotel_id,
        review_id=review_id,
        source=EVIDENCE_SOURCE_INCREMENTAL,
        as_of=as_of_date,
        evidence_count=evidence_count,
        rows=rows,
        state_count=len(state_rows),
        state_rows=state_rows,
    )


@router.post(
    "/aspect-pipeline/follow-up-questions",
    response_model=FollowUpQuestionsResponse,
    responses={
        404: {"description": "No precomputed candidates found"},
        502: {"description": "Follow-up generation failed"},
    },
)
def generate_follow_up_questions(
    payload: FollowUpQuestionsRequest,
    db: Annotated[Session, Depends(get_db)],
):
    rows = fetch_top_hotel_candidates(db, hotel_id=payload.hotel_id)
    if not rows:
        raise HTTPException(
            status_code=404,
            detail=f"No precomputed candidates found for hotel: {payload.hotel_id}",
        )

    candidates = [_candidate_out(row) for row in rows]
    try:
        questions = generate_structured_follow_up_questions(
            current_review_text=payload.current_review_text,
            candidates=[candidate.model_dump() for candidate in candidates],
        )
    except Exception as exc:
        raise HTTPException(status_code=502, detail=f"Follow-up generation failed: {exc}") from exc

    return FollowUpQuestionsResponse(
        hotel_id=payload.hotel_id,
        candidate_count=len(candidates),
        candidates=candidates,
        questions=[FollowUpQuestionOut.model_validate(item) for item in questions],
    )


@router.get(
    "/aspect-pipeline/bootstrap/jobs/{job_id}",
    response_model=AspectBootstrapJobOut,
    responses={404: {"description": "Bootstrap job not found"}},
)
def get_aspect_bootstrap_job(job_id: str, db: Annotated[Session, Depends(get_db)]):
    job = get_job_by_id(db, job_id)
    if job is None:
        raise HTTPException(status_code=404, detail=f"Bootstrap job not found: {job_id}")
    return AspectBootstrapJobOut.model_validate(job)

