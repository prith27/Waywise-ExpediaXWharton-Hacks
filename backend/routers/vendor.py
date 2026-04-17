from __future__ import annotations

from datetime import date, timedelta

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from data.loader import get_description, invalidate_cache, get_gap_cache, set_gap_cache
from db.database import get_db
from db.models import GuestAnswer, VendorChange
from db.schemas import VendorChangeCreate, VendorChangeOut
from services.gap_detector import detect_gaps

router = APIRouter()


@router.get("/vendor/dashboard/{property_id}")
def vendor_dashboard(property_id: str, db: Session = Depends(get_db)):
    desc = get_description(property_id)
    if desc is None:
        raise HTTPException(status_code=404, detail="Property not found")

    # Use cache or rerun gap detection
    cached = get_gap_cache(property_id)
    if cached is not None:
        gaps = cached
    else:
        gaps = detect_gaps(property_id, db)
        set_gap_cache(property_id, gaps)

    layer1 = [g.__dict__ for g in gaps if g.layer == 1]
    layer2 = [g.__dict__ for g in gaps if g.layer == 2]
    layer3 = [g.__dict__ for g in gaps if g.layer == 3]

    # Fetch recent guest answers (most recent 20)
    recent_answers = (
        db.query(GuestAnswer)
        .filter(GuestAnswer.property_id == property_id)
        .order_by(GuestAnswer.submitted_at.desc())
        .limit(20)
        .all()
    )

    # Fetch vendor changes
    vendor_changes = (
        db.query(VendorChange)
        .filter(VendorChange.property_id == property_id)
        .order_by(VendorChange.logged_at.desc())
        .all()
    )

    # Freshness score
    freshness = _compute_freshness(gaps, recent_answers)

    return {
        "property_id": property_id,
        "city": desc.get("city"),
        "country": desc.get("country"),
        "freshness_score": freshness,
        "layer1_gaps": [_gap_dict(g) for g in gaps if g.layer == 1],
        "layer2_gaps": [_gap_dict(g) for g in gaps if g.layer == 2],
        "layer3_gaps": [_gap_dict(g) for g in gaps if g.layer == 3],
        "recent_answers": [
            {
                "id": a.id,
                "gap_type": a.gap_type,
                "question": a.question,
                "answer": a.answer,
                "submitted_at": a.submitted_at.isoformat(),
            }
            for a in recent_answers
        ],
        "vendor_changes": [
            {
                "id": c.id,
                "change_type": c.change_type,
                "description": c.description,
                "effective_date": c.effective_date.isoformat(),
                "logged_at": c.logged_at.isoformat(),
            }
            for c in vendor_changes
        ],
    }


@router.post("/vendor/change", response_model=VendorChangeOut)
def log_vendor_change(payload: VendorChangeCreate, db: Session = Depends(get_db)):
    row = VendorChange(
        property_id=payload.property_id,
        change_type=payload.change_type,
        description=payload.description,
        effective_date=payload.effective_date,
    )
    db.add(row)
    db.commit()
    db.refresh(row)
    invalidate_cache(payload.property_id)
    return row


def _gap_dict(g) -> dict:
    return {
        "gap_type": g.gap_type,
        "layer": g.layer,
        "priority": round(g.priority, 3),
        "reason": g.reason,
        "field": g.field,
    }


def _compute_freshness(gaps, recent_answers) -> int:
    """
    0–100 score.
    Base: start at 100, subtract 5 per gap (capped deduction at 60).
    Bonus: +2 per answer in last 30 days, capped at +20.
    """
    base = max(40, 100 - len(gaps) * 5)

    cutoff = date.today() - timedelta(days=30)
    recent_count = sum(
        1 for a in recent_answers
        if a.submitted_at.date() >= cutoff
    )
    bonus = min(recent_count * 2, 20)
    return min(100, base + bonus)
