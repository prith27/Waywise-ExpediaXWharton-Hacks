from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.orm import Session

from data.loader import get_description, invalidate_cache
from db.database import get_db
from db.models import GuestAnswer
from db.schemas import GuestAnswerCreate, GuestAnswerOut

router = APIRouter()
DbSession = Annotated[Session, Depends(get_db)]


# ── /prompts — lightweight: city name + generic unbiased chips ────────────────

@router.get("/prompts/{property_id}")
def get_prompts(property_id: str):
    """
    Returns a generic placeholder and hardcoded sentiment chips for the first
    review form. No aspect targeting here — that starts only after the guest
    submits their free-text review (POST /aspect-pipeline/follow-up-questions).
    """
    desc = get_description(property_id)
    city = str(desc.get("city") or "") if desc else ""
    return {
        "placeholder": f"Tell us about your stay{' in ' + city if city else ''} — what stood out, good or bad?",
        "chips": [
            {"text": "Room was spotless —", "sentiment": "positive"},
            {"text": "Really friendly staff —", "sentiment": "positive"},
            {"text": "Great location —", "sentiment": "positive"},
            {"text": "Could be cleaner —", "sentiment": "negative"},
            {"text": "A bit noisy —", "sentiment": "negative"},
            {"text": "Excellent value —", "sentiment": "positive"},
        ],
        "quick_answers": [],
        "gap_type": "",
        "gap_reason": "",
        "city": city,
    }


# ── /impact — show guest answer as the "after" state ─────────────────────────

class ImpactRequest(BaseModel):
    property_id: str
    gap_type: str
    question: str
    answer: str


@router.post("/impact")
def get_impact(payload: ImpactRequest):
    """
    Returns a before/after impact card payload. The guest's answer is the
    'after' state; old_info is null (no prior guest-verified entry).
    """
    return {
        "updated_info": payload.answer,
        "old_info": None,
    }


@router.post("/answer", response_model=GuestAnswerOut)
def submit_answer(payload: GuestAnswerCreate, db: DbSession):
    row = GuestAnswer(
        property_id=payload.property_id,
        gap_type=payload.gap_type,
        question=payload.question,
        answer=payload.answer,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    invalidate_cache(payload.property_id)
    return row


