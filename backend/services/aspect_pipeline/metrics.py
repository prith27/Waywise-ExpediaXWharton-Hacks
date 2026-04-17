from __future__ import annotations

from collections import defaultdict
from datetime import date
from math import exp, log
from typing import Any

from db.aspect_pipeline_models import ReviewAspectEvidence
from services.aspect_pipeline.config import (
    COVERAGE_TAU,
    RECENCY_DECAY_TAU_DAYS,
    STALENESS_TAU_DAYS,
    UNCERTAINTY_EPSILON,
    WEIGHT_COVERAGE_DEFICIENCY,
    WEIGHT_STALENESS,
    WEIGHT_UNCERTAINTY,
)


def _evidence_date(row: ReviewAspectEvidence) -> date:
    if row.acquisition_date:
        return row.acquisition_date
    return row.created_at.date()


def _days_old(evidence_day: date, as_of: date) -> int:
    return max(0, (as_of - evidence_day).days)


def _time_decay_weight(days_old: int) -> float:
    return exp(-float(days_old) / RECENCY_DECAY_TAU_DAYS)


def _coverage_deficiency(weighted_mentions: float) -> float:
    return exp(-weighted_mentions / COVERAGE_TAU)


def _staleness(average_age_days: float) -> float:
    return 1.0 - exp(-average_age_days / STALENESS_TAU_DAYS)


def _normalized_entropy(probabilities: list[float]) -> float:
    k = len(probabilities)
    if k <= 1:
        return 0.0
    entropy = -sum(p * log(p + UNCERTAINTY_EPSILON) for p in probabilities)
    return entropy / log(float(k))


def _combined_score(coverage_deficiency: float, staleness: float, uncertainty: float) -> float:
    raw = (
        WEIGHT_COVERAGE_DEFICIENCY * coverage_deficiency
        + WEIGHT_STALENESS * staleness
        + WEIGHT_UNCERTAINTY * uncertainty
    )
    weight_sum = WEIGHT_COVERAGE_DEFICIENCY + WEIGHT_STALENESS + WEIGHT_UNCERTAINTY
    if weight_sum <= 0:
        return raw
    return raw / weight_sum


def _compute_weighted_components(
    group: list[ReviewAspectEvidence],
    *,
    as_of: date,
) -> tuple[float, float, float, float, float, date | None]:
    weighted_mentions = 0.0
    weighted_positive = 0.0
    weighted_neutral = 0.0
    weighted_negative = 0.0
    weighted_age_sum = 0.0
    newest_mention: date | None = None

    for row in group:
        evidence_day = _evidence_date(row)
        age_days = _days_old(evidence_day, as_of)
        weight = _time_decay_weight(age_days)
        weighted_mentions += weight
        weighted_positive += weight * row.positive_score
        weighted_neutral += weight * row.neutral_score
        weighted_negative += weight * row.negative_score
        weighted_age_sum += weight * float(age_days)
        if newest_mention is None or evidence_day > newest_mention:
            newest_mention = evidence_day

    return (
        weighted_mentions,
        weighted_positive,
        weighted_neutral,
        weighted_negative,
        weighted_age_sum,
        newest_mention,
    )


def _compute_staleness_fields(
    *,
    weighted_mentions: float,
    weighted_age_sum: float,
    newest_mention: date | None,
    as_of: date,
) -> tuple[date | None, int, float, float]:
    if newest_mention is None:
        return None, 0, 0.0, 1.0

    days_since_last_mention = _days_old(newest_mention, as_of)
    average_age_days = (weighted_age_sum / weighted_mentions) if weighted_mentions > 0 else 0.0
    staleness_value = _staleness(average_age_days)
    return newest_mention, days_since_last_mention, average_age_days, staleness_value


def compute_hotel_aspect_metrics(
    rows: list[ReviewAspectEvidence],
    *,
    as_of: date,
) -> list[dict[str, Any]]:
    grouped: dict[str, list[ReviewAspectEvidence]] = defaultdict(list)
    for row in rows:
        grouped[row.taxonomy_label].append(row)

    output: list[dict[str, Any]] = []
    for taxonomy_label, group in grouped.items():
        (
            weighted_mentions,
            weighted_positive,
            weighted_neutral,
            weighted_negative,
            weighted_age_sum,
            newest_mention,
        ) = _compute_weighted_components(group, as_of=as_of)

        if weighted_mentions > 0:
            q_pos = weighted_positive / weighted_mentions
            q_neu = weighted_neutral / weighted_mentions
            q_neg = weighted_negative / weighted_mentions
        else:
            q_pos = 0.0
            q_neu = 0.0
            q_neg = 0.0

        (
            last_mention_date,
            days_since_last_mention,
            average_age_days,
            staleness_value,
        ) = _compute_staleness_fields(
            weighted_mentions=weighted_mentions,
            weighted_age_sum=weighted_age_sum,
            newest_mention=newest_mention,
            as_of=as_of,
        )

        coverage_deficiency_value = _coverage_deficiency(weighted_mentions)
        uncertainty_value = _normalized_entropy([q_pos, q_neu, q_neg])
        combined_score_value = _combined_score(
            coverage_deficiency=coverage_deficiency_value,
            staleness=staleness_value,
            uncertainty=uncertainty_value,
        )

        score_map = {"positive": q_pos, "neutral": q_neu, "negative": q_neg}
        dominant_polarity = max(score_map.items(), key=lambda item: item[1])[0]

        output.append(
            {
                "taxonomy_label": taxonomy_label,
                "weighted_mentions": weighted_mentions,
                "weighted_positive": weighted_positive,
                "weighted_neutral": weighted_neutral,
                "weighted_negative": weighted_negative,
                "prob_positive": q_pos,
                "prob_neutral": q_neu,
                "prob_negative": q_neg,
                "dominant_polarity": dominant_polarity,
                "last_mention_date": last_mention_date,
                "days_since_last_mention": days_since_last_mention,
                "average_age_days": average_age_days,
                "coverage_deficiency": coverage_deficiency_value,
                "staleness": staleness_value,
                "uncertainty": uncertainty_value,
                "combined_score": combined_score_value,
                "evidence_rows": len(group),
            }
        )

    return sorted(output, key=lambda row: row["combined_score"], reverse=True)
