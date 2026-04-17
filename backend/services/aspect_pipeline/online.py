from __future__ import annotations

from typing import Any

from db.aspect_pipeline_models import HotelAspectState
from services.aspect_pipeline.config import ONLINE_CANDIDATE_LIMIT


def fetch_top_hotel_candidates(
    db: Any,
    *,
    hotel_id: str,
    limit: int = ONLINE_CANDIDATE_LIMIT,
) -> list[HotelAspectState]:
    return (
        db.query(HotelAspectState)
        .filter(HotelAspectState.hotel_id == hotel_id)
        .order_by(HotelAspectState.combined_score.desc())
        .limit(limit)
        .all()
    )
