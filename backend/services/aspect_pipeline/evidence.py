from __future__ import annotations

import json
from collections import defaultdict
from datetime import date
from statistics import fmean
from typing import Any

from db.aspect_pipeline_models import ReviewAspectEvidence
from .config import CONFLICT_MARGIN
from .matching import match_aspects
from .polarity import score_polarity
from .types import TriggerPolarity

EVIDENCE_SOURCE_MANUAL = "manual"
EVIDENCE_SOURCE_BATCH = "batch"
EVIDENCE_SOURCE_BOOTSTRAP = "bootstrap"
EVIDENCE_SOURCE_INCREMENTAL = "incremental"
PRODUCTION_EVIDENCE_SOURCES = (
    EVIDENCE_SOURCE_BOOTSTRAP,
    EVIDENCE_SOURCE_INCREMENTAL,
)


def _has_conflict(positive: float, neutral: float, negative: float) -> bool:
    # Placeholder rule; exact threshold policy is intentionally deferred.
    if positive <= neutral or negative <= neutral:
        return False
    return abs(positive - negative) <= CONFLICT_MARGIN


def analyze_review(
    review_text: str,
    *,
    use_fuzzy: bool,
    fuzzy_threshold: int,
) -> list[dict[str, object]]:
    matches = match_aspects(review_text, use_fuzzy=use_fuzzy, fuzzy_threshold=fuzzy_threshold)
    if not matches:
        return []

    trigger_scores: list[TriggerPolarity] = []
    for match in matches:
        scored = score_polarity(review_text, match.trigger_phrase)
        trigger_scores.append(
            TriggerPolarity(
                taxonomy_label=match.taxonomy_label,
                trigger_phrase=match.trigger_phrase,
                start=match.start,
                end=match.end,
                match_score=match.match_score,
                match_type=match.match_type,
                positive_score=float(scored["positive_score"]),
                neutral_score=float(scored["neutral_score"]),
                negative_score=float(scored["negative_score"]),
                polarity_label=str(scored["polarity_label"]),
                polarity_confidence=float(scored["polarity_confidence"]),
            )
        )

    by_taxonomy: dict[str, list[TriggerPolarity]] = defaultdict(list)
    for row in trigger_scores:
        by_taxonomy[row.taxonomy_label].append(row)

    collapsed: list[dict[str, object]] = []
    for taxonomy_label, rows in by_taxonomy.items():
        pos = fmean([r.positive_score for r in rows])
        neu = fmean([r.neutral_score for r in rows])
        neg = fmean([r.negative_score for r in rows])
        score_map = {"positive": pos, "neutral": neu, "negative": neg}
        final_label = max(score_map.items(), key=lambda item: item[1])[0]
        collapsed.append(
            {
                "taxonomy_label": taxonomy_label,
                "polarity_label": final_label,
                "positive_score": pos,
                "neutral_score": neu,
                "negative_score": neg,
                "trigger_count": len(rows),
                "has_conflict": _has_conflict(pos, neu, neg),
                "trigger_details": [
                    {
                        "trigger_phrase": r.trigger_phrase,
                        "start": r.start,
                        "end": r.end,
                        "match_score": r.match_score,
                        "match_type": r.match_type,
                        "polarity_label": r.polarity_label,
                        "polarity_confidence": r.polarity_confidence,
                        "positive_score": r.positive_score,
                        "neutral_score": r.neutral_score,
                        "negative_score": r.negative_score,
                    }
                    for r in rows
                ],
            }
        )

    return sorted(collapsed, key=lambda row: row["taxonomy_label"])


def persist_collapsed_rows(
    db: Any,
    *,
    hotel_id: str,
    review_id: str,
    source: str,
    acquisition_date: date | None,
    rows: list[dict[str, object]],
    commit: bool = True,
) -> int:
    persisted: list[ReviewAspectEvidence] = []
    for row in rows:
        first_trigger = (row.get("trigger_details") or [{}])[0]
        persisted.append(
            ReviewAspectEvidence(
                hotel_id=hotel_id,
                review_id=review_id,
                source=source,
                taxonomy_label=str(row["taxonomy_label"]),
                polarity_label=str(row["polarity_label"]),
                acquisition_date=acquisition_date,
                trigger_phrase=first_trigger.get("trigger_phrase"),
                trigger_start=first_trigger.get("start"),
                trigger_end=first_trigger.get("end"),
                match_type=first_trigger.get("match_type"),
                match_score=first_trigger.get("match_score"),
                positive_score=float(row["positive_score"]),
                neutral_score=float(row["neutral_score"]),
                negative_score=float(row["negative_score"]),
                trigger_count=int(row["trigger_count"]),
                has_conflict=bool(row["has_conflict"]),
                trigger_details_json=json.dumps(row.get("trigger_details", [])),
            )
        )
    if persisted:
        db.add_all(persisted)
        if commit:
            db.commit()
    elif commit:
        db.commit()
    return len(persisted)

