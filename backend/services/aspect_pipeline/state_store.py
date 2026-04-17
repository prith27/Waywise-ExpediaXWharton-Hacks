from __future__ import annotations

from datetime import date
from typing import Any

from db.aspect_pipeline_models import HotelAspectState, ReviewAspectEvidence
from services.aspect_pipeline.evidence import PRODUCTION_EVIDENCE_SOURCES
from services.aspect_pipeline.metrics import compute_hotel_aspect_metrics


def _apply_metric_row(
    state: HotelAspectState,
    *,
    hotel_id: str,
    as_of: date,
    metric_row: dict[str, object],
) -> None:
    state.hotel_id = hotel_id
    state.taxonomy_label = str(metric_row["taxonomy_label"])
    state.as_of_date = as_of
    state.weighted_mentions = float(metric_row["weighted_mentions"])
    state.weighted_positive = float(metric_row["weighted_positive"])
    state.weighted_neutral = float(metric_row["weighted_neutral"])
    state.weighted_negative = float(metric_row["weighted_negative"])
    state.prob_positive = float(metric_row["prob_positive"])
    state.prob_neutral = float(metric_row["prob_neutral"])
    state.prob_negative = float(metric_row["prob_negative"])
    state.dominant_polarity = str(metric_row["dominant_polarity"])
    state.last_mention_date = metric_row["last_mention_date"]
    state.days_since_last_mention = int(metric_row["days_since_last_mention"])
    state.average_age_days = float(metric_row["average_age_days"])
    state.coverage_deficiency = float(metric_row["coverage_deficiency"])
    state.staleness = float(metric_row["staleness"])
    state.uncertainty = float(metric_row["uncertainty"])
    state.combined_score = float(metric_row["combined_score"])
    state.evidence_rows = int(metric_row["evidence_rows"])


def rebuild_hotel_aspect_state(
    db: Any,
    *,
    hotel_id: str,
    as_of: date,
) -> list[HotelAspectState]:
    evidence_rows = (
        db.query(ReviewAspectEvidence)
        .filter(
            ReviewAspectEvidence.hotel_id == hotel_id,
            ReviewAspectEvidence.source.in_(PRODUCTION_EVIDENCE_SOURCES),
        )
        .order_by(ReviewAspectEvidence.created_at.desc())
        .all()
    )
    metric_rows = compute_hotel_aspect_metrics(evidence_rows, as_of=as_of)

    existing_rows = (
        db.query(HotelAspectState)
        .filter(HotelAspectState.hotel_id == hotel_id)
        .all()
    )
    existing_by_label = {row.taxonomy_label: row for row in existing_rows}
    seen_labels: set[str] = set()

    for metric_row in metric_rows:
        taxonomy_label = str(metric_row["taxonomy_label"])
        state = existing_by_label.get(taxonomy_label)
        if state is None:
            state = HotelAspectState(hotel_id=hotel_id, taxonomy_label=taxonomy_label, as_of_date=as_of)
            db.add(state)
        _apply_metric_row(state, hotel_id=hotel_id, as_of=as_of, metric_row=metric_row)
        seen_labels.add(taxonomy_label)

    for state in existing_rows:
        if state.taxonomy_label not in seen_labels:
            db.delete(state)

    db.commit()

    return (
        db.query(HotelAspectState)
        .filter(HotelAspectState.hotel_id == hotel_id)
        .order_by(HotelAspectState.combined_score.desc())
        .all()
    )
