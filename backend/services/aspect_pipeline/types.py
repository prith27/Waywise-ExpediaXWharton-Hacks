from __future__ import annotations

from dataclasses import dataclass


@dataclass(slots=True)
class TriggerMatch:
    taxonomy_label: str
    trigger_phrase: str
    start: int
    end: int
    match_score: float
    match_type: str


@dataclass(slots=True)
class TriggerPolarity:
    taxonomy_label: str
    trigger_phrase: str
    start: int
    end: int
    match_score: float
    match_type: str
    positive_score: float
    neutral_score: float
    negative_score: float
    polarity_label: str
    polarity_confidence: float

