from __future__ import annotations

from datetime import datetime, date

from sqlalchemy import Boolean, Date, DateTime, Float, Integer, String, Text, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from db.database import Base


class ReviewAspectEvidence(Base):
    __tablename__ = "review_aspect_evidence"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    hotel_id: Mapped[str] = mapped_column(String, nullable=False, index=True)
    review_id: Mapped[str] = mapped_column(String, nullable=False, index=True)
    source: Mapped[str] = mapped_column(String, nullable=False, default="manual", index=True)
    taxonomy_label: Mapped[str] = mapped_column(String, nullable=False, index=True)
    polarity_label: Mapped[str] = mapped_column(String, nullable=False)
    acquisition_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    trigger_phrase: Mapped[str | None] = mapped_column(Text, nullable=True)
    trigger_start: Mapped[int | None] = mapped_column(Integer, nullable=True)
    trigger_end: Mapped[int | None] = mapped_column(Integer, nullable=True)
    match_type: Mapped[str | None] = mapped_column(String, nullable=True)
    match_score: Mapped[float | None] = mapped_column(Float, nullable=True)
    positive_score: Mapped[float] = mapped_column(Float, nullable=False)
    neutral_score: Mapped[float] = mapped_column(Float, nullable=False)
    negative_score: Mapped[float] = mapped_column(Float, nullable=False)
    trigger_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    has_conflict: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    trigger_details_json: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())


class HotelAspectState(Base):
    __tablename__ = "hotel_aspect_state"
    __table_args__ = (
        UniqueConstraint("hotel_id", "taxonomy_label", name="uq_hotel_aspect_state_hotel_taxonomy"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    hotel_id: Mapped[str] = mapped_column(String, nullable=False, index=True)
    taxonomy_label: Mapped[str] = mapped_column(String, nullable=False, index=True)
    as_of_date: Mapped[date] = mapped_column(Date, nullable=False)
    weighted_mentions: Mapped[float] = mapped_column(Float, nullable=False)
    weighted_positive: Mapped[float] = mapped_column(Float, nullable=False)
    weighted_neutral: Mapped[float] = mapped_column(Float, nullable=False)
    weighted_negative: Mapped[float] = mapped_column(Float, nullable=False)
    prob_positive: Mapped[float] = mapped_column(Float, nullable=False)
    prob_neutral: Mapped[float] = mapped_column(Float, nullable=False)
    prob_negative: Mapped[float] = mapped_column(Float, nullable=False)
    dominant_polarity: Mapped[str] = mapped_column(String, nullable=False)
    last_mention_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    days_since_last_mention: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    average_age_days: Mapped[float] = mapped_column(Float, nullable=False, default=0.0)
    coverage_deficiency: Mapped[float] = mapped_column(Float, nullable=False)
    staleness: Mapped[float] = mapped_column(Float, nullable=False)
    uncertainty: Mapped[float] = mapped_column(Float, nullable=False)
    combined_score: Mapped[float] = mapped_column(Float, nullable=False)
    evidence_rows: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
    )


class AspectBootstrapJob(Base):
    __tablename__ = "aspect_bootstrap_jobs"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    scope: Mapped[str] = mapped_column(String, nullable=False)  # full | single_hotel
    target_hotel_id: Mapped[str | None] = mapped_column(String, nullable=True, index=True)
    status: Mapped[str] = mapped_column(String, nullable=False, index=True)  # queued | running | succeeded | failed
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    as_of_date: Mapped[date] = mapped_column(Date, nullable=False)
    total_hotels: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    processed_hotels: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_reviews: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    processed_reviews: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    evidence_rows_written: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    state_rows_written: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    started_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime, server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime,
        server_default=func.now(),
        onupdate=func.now(),
    )

