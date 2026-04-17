from __future__ import annotations

from datetime import date, datetime

from pydantic import BaseModel, Field


class TriggerDetailOut(BaseModel):
    trigger_phrase: str
    start: int
    end: int
    match_score: float
    match_type: str
    polarity_label: str
    polarity_confidence: float
    positive_score: float
    neutral_score: float
    negative_score: float


class CollapsedEvidenceOut(BaseModel):
    taxonomy_label: str
    polarity_label: str
    positive_score: float
    neutral_score: float
    negative_score: float
    trigger_count: int
    has_conflict: bool
    trigger_details: list[TriggerDetailOut]


class IncrementalReviewRequest(BaseModel):
    hotel_id: str
    review_text: str = Field(min_length=1)
    review_id: str | None = None
    acquisition_date: date | None = None
    as_of: date | None = None
    use_fuzzy: bool = False
    fuzzy_threshold: int = 88


class IncrementalReviewResponse(BaseModel):
    hotel_id: str
    review_id: str
    source: str
    as_of: date
    evidence_count: int
    rows: list[CollapsedEvidenceOut]
    state_count: int
    state_rows: list["HotelAspectStateOut"]


class AspectMetricOut(BaseModel):
    taxonomy_label: str
    weighted_mentions: float
    weighted_positive: float
    weighted_neutral: float
    weighted_negative: float
    prob_positive: float
    prob_neutral: float
    prob_negative: float
    dominant_polarity: str
    last_mention_date: date | None
    days_since_last_mention: int
    average_age_days: float
    coverage_deficiency: float
    staleness: float
    uncertainty: float
    combined_score: float
    evidence_rows: int


class HotelAspectStateOut(BaseModel):
    id: int
    hotel_id: str
    taxonomy_label: str
    as_of_date: date
    weighted_mentions: float
    weighted_positive: float
    weighted_neutral: float
    weighted_negative: float
    prob_positive: float
    prob_neutral: float
    prob_negative: float
    dominant_polarity: str
    last_mention_date: date | None
    days_since_last_mention: int
    average_age_days: float
    coverage_deficiency: float
    staleness: float
    uncertainty: float
    combined_score: float
    evidence_rows: int
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class RebuildHotelAspectStateResponse(BaseModel):
    hotel_id: str
    as_of: date
    count: int
    rows: list[HotelAspectStateOut]


class HotelAspectTableResponse(BaseModel):
    hotel_id: str
    count: int
    rows: list[HotelAspectStateOut]


class BootstrapStartRequest(BaseModel):
    hotel_id: str | None = None
    as_of: date | None = None


class AspectBootstrapJobOut(BaseModel):
    id: str
    scope: str
    target_hotel_id: str | None
    status: str
    error_message: str | None
    as_of_date: date
    total_hotels: int
    processed_hotels: int
    total_reviews: int
    processed_reviews: int
    evidence_rows_written: int
    state_rows_written: int
    started_at: datetime | None
    finished_at: datetime | None
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class BootstrapStartResponse(BaseModel):
    started: bool
    message: str
    job: AspectBootstrapJobOut


class OnlineAspectCandidateOut(BaseModel):
    aspect: str
    combined_score: float
    coverage_deficiency: float
    staleness: float
    uncertainty: float
    dominant_polarity: str
    evidence_rows: int


class TopAspectCandidatesResponse(BaseModel):
    hotel_id: str
    count: int
    candidates: list[OnlineAspectCandidateOut]


class FollowUpQuestionsRequest(BaseModel):
    hotel_id: str
    current_review_text: str = Field(min_length=1)


class FollowUpQuestionOut(BaseModel):
    question: str
    reason: str


class FollowUpQuestionsResponse(BaseModel):
    hotel_id: str
    candidate_count: int
    candidates: list[OnlineAspectCandidateOut]
    questions: list[FollowUpQuestionOut]


IncrementalReviewResponse.model_rebuild()

