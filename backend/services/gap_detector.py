"""
Three-layer gap detection.

Layer 1 — Description gaps:  which amenity/policy fields are empty in CSV?
Layer 2 — Rating dead zones: which of 14 rating sub-categories are ≥95% null/zero?
Layer 3 — Staleness:         which topics haven't appeared in text for >90 days
                             AND haven't been answered via guest_answers recently?

Returns a ranked list of Gap objects.
SQLite guest_answers are used to downrank already-answered gaps.
"""

from __future__ import annotations

import re
from dataclasses import dataclass, field
from datetime import timedelta
from typing import Optional

import pandas as pd
from sqlalchemy.orm import Session

from data.loader import (
    get_description,
    get_recent_reviews,
    get_reviews,
    parse_rating,
)

# ── Layer 1: amenity fields to check ────────────────────────────────────────
AMENITY_FIELDS = [
    "property_amenity_accessibility",
    "property_amenity_activities_nearby",
    "property_amenity_business_services",
    "property_amenity_conveniences",
    "property_amenity_family_friendly",
    "property_amenity_food_and_drink",
    "property_amenity_guest_services",
    "property_amenity_internet",
    "property_amenity_outdoor",
    "property_amenity_parking",
    "property_amenity_spa",
    "property_amenity_things_to_do",
]

POLICY_FIELDS = [
    "check_in_start_time",
    "check_in_end_time",
    "check_out_time",
    "check_in_instructions",
    "know_before_you_go",
    "pet_policy",
    "children_and_extra_bed_policy",
]

# ── Layer 2: rating sub-categories ──────────────────────────────────────────
RATING_KEYS = [
    "roomcleanliness",
    "service",
    "roomcomfort",
    "hotelcondition",
    "roomquality",
    "convenienceoflocation",
    "neighborhoodsatisfaction",
    "valueformoney",
    "roomamenitiesscore",
    "communication",
    "ecofriendliness",
    "checkin",
    "onlinelisting",
    "location",
]

# ── Layer 3: topic keywords ──────────────────────────────────────────────────
TOPIC_KEYWORDS: dict[str, list[str]] = {
    "spa":          ["spa", "massage", "sauna", "treatment", "wellness"],
    "pool":         ["pool", "swimming", "hot tub", "jacuzzi"],
    "checkin":      ["check-in", "check in", "checkin", "arrival", "front desk", "reception"],
    "breakfast":    ["breakfast", "buffet", "morning meal", "brunch"],
    "wifi":         ["wifi", "wi-fi", "internet", "connection", "online"],
    "parking":      ["parking", "park", "garage", "valet"],
    "valueformoney":["value", "worth", "price", "expensive", "cheap", "affordable", "cost"],
    "noise":        ["noise", "noisy", "quiet", "loud", "sound"],
    "location":     ["location", "nearby", "walking distance", "central", "transport"],
    "staff":        ["staff", "service", "helpful", "friendly", "rude", "team"],
}

# Gap types that map to rating sub-categories (for cross-referencing)
TOPIC_TO_RATING: dict[str, str] = {
    "checkin":       "checkin",
    "valueformoney": "valueformoney",
    "location":      "location",
    "staff":         "service",
}


@dataclass
class Gap:
    gap_type: str
    layer: int           # 1, 2, or 3
    priority: float      # higher = more important (0.0–1.0 scale before LLM)
    reason: str
    field: Optional[str] = None   # which field / dimension triggered this


def detect_gaps(property_id: str, db: Session, review_text: str = "") -> list[Gap]:
    """
    Run all 3 layers and return deduplicated, prioritised Gap list.
    guest_answers in DB downrank already-covered gap_types.
    """
    desc = get_description(property_id)
    if desc is None:
        return []

    gaps: dict[str, Gap] = {}

    # ── Layer 1 ──────────────────────────────────────────────────────────────
    for f in AMENITY_FIELDS:
        val = desc.get(f)
        if val is None or (isinstance(val, str) and val.strip() in ("", "[]", "null")):
            gap_type = _field_to_topic(f)
            if gap_type and gap_type not in gaps:
                gaps[gap_type] = Gap(
                    gap_type=gap_type,
                    layer=1,
                    priority=0.7,
                    reason=f"Amenity field '{f}' is empty in property description.",
                    field=f,
                )

    for f in POLICY_FIELDS:
        val = desc.get(f)
        if val is None or (isinstance(val, str) and val.strip() in ("", "[]", "null")):
            gap_type = _field_to_topic(f)
            if gap_type and gap_type not in gaps:
                gaps[gap_type] = Gap(
                    gap_type=gap_type,
                    layer=1,
                    priority=0.65,
                    reason=f"Policy field '{f}' is missing.",
                    field=f,
                )

    # ── Layer 2 ──────────────────────────────────────────────────────────────
    all_reviews = get_reviews(property_id)
    if all_reviews:
        rating_nulls = _compute_rating_null_rates(all_reviews)
        for rkey, null_rate in rating_nulls.items():
            if null_rate >= 0.95:
                gap_type = rkey  # use rating key as gap_type
                if gap_type not in gaps:
                    gaps[gap_type] = Gap(
                        gap_type=gap_type,
                        layer=2,
                        priority=0.6 + (null_rate - 0.95),  # slightly higher for >95%
                        reason=f"Rating sub-category '{rkey}' is {null_rate:.0%} null across all reviews.",
                        field=rkey,
                    )

    # ── Layer 3 ──────────────────────────────────────────────────────────────
    recent_reviews = get_recent_reviews(property_id, days=90)
    recent_text = " ".join(
        str(r.get("review_text", "") or "") + " " + str(r.get("review_title", "") or "")
        for r in recent_reviews
    ).lower()

    all_text = " ".join(
        str(r.get("review_text", "") or "") + " " + str(r.get("review_title", "") or "")
        for r in all_reviews
    ).lower()

    for topic, keywords in TOPIC_KEYWORDS.items():
        # Check if topic appears in recent 90-day reviews
        in_recent = any(kw in recent_text for kw in keywords)
        if not in_recent:
            in_all = any(kw in all_text for kw in keywords)
            days_stale = _days_since_topic(all_reviews, keywords)
            if days_stale is not None and days_stale > 90:
                if topic not in gaps:
                    gaps[topic] = Gap(
                        gap_type=topic,
                        layer=3,
                        priority=0.5 + min(days_stale / 365, 0.4),
                        reason=f"Topic '{topic}' last appeared in reviews {days_stale} days ago.",
                    )
            elif not in_all:
                if topic not in gaps:
                    gaps[topic] = Gap(
                        gap_type=topic,
                        layer=3,
                        priority=0.55,
                        reason=f"Topic '{topic}' has never been mentioned in any review.",
                    )

    # ── Downrank already-answered gaps ───────────────────────────────────────
    from db.models import GuestAnswer, VendorChange
    from datetime import date
    recent_answers = (
        db.query(GuestAnswer)
        .filter(GuestAnswer.property_id == property_id)
        .all()
    )
    answered_types = {a.gap_type for a in recent_answers}

    for gap_type in answered_types:
        if gap_type in gaps:
            gaps[gap_type].priority *= 0.3  # heavy downrank if already answered

    # ── Inject date-gated vendor changes as gap candidates ───────────────────
    # Only surface changes whose effective_date <= today (the guest could have
    # experienced them). This ensures we ask guests about real new features.
    today = date.today()
    active_changes = (
        db.query(VendorChange)
        .filter(
            VendorChange.property_id == property_id,
            VendorChange.effective_date <= today,
        )
        .all()
    )
    for change in active_changes:
        # Map change_type to a gap_type topic
        topic = _change_type_to_topic(change.change_type, change.description)
        if topic and topic not in gaps:
            gaps[topic] = Gap(
                gap_type=topic,
                layer=3,
                priority=0.8,  # high priority — vendor specifically wants feedback
                reason=f"Vendor logged a change on {change.effective_date}: {change.description[:80]}",
            )
        elif topic and topic in gaps:
            # Boost existing gap to ensure this change gets surfaced
            gaps[topic].priority = max(gaps[topic].priority, 0.8)
            gaps[topic].reason = f"Vendor change + {gaps[topic].reason}"

    # ── If review text was provided, boost gaps mentioned in it ──────────────
    if review_text:
        review_lower = review_text.lower()
        for topic, keywords in TOPIC_KEYWORDS.items():
            if topic in gaps and any(kw in review_lower for kw in keywords):
                gaps[topic].priority = min(gaps[topic].priority * 1.3, 1.0)

    result = sorted(gaps.values(), key=lambda g: g.priority, reverse=True)
    return result


def _field_to_topic(field: str) -> Optional[str]:
    mapping = {
        "property_amenity_spa":             "spa",
        "property_amenity_pool":            "pool",
        "property_amenity_parking":         "parking",
        "property_amenity_outdoor":         "outdoor",
        "property_amenity_food_and_drink":  "breakfast",
        "property_amenity_internet":        "wifi",
        "property_amenity_activities_nearby": "activities",
        "property_amenity_business_services": "business",
        "property_amenity_conveniences":    "conveniences",
        "property_amenity_family_friendly": "family",
        "property_amenity_guest_services":  "staff",
        "property_amenity_accessibility":   "accessibility",
        "property_amenity_things_to_do":    "activities",
        "check_in_start_time":              "checkin",
        "check_in_end_time":                "checkin",
        "check_out_time":                   "checkin",
        "check_in_instructions":            "checkin",
        "know_before_you_go":               "checkin",
        "pet_policy":                       "pet_policy",
        "children_and_extra_bed_policy":    "family",
    }
    return mapping.get(field)


def _compute_rating_null_rates(reviews: list[dict]) -> dict[str, float]:
    """Return null/zero rate for each rating sub-category across all reviews."""
    if not reviews:
        return {}
    counts = {k: 0 for k in RATING_KEYS}
    totals = {k: 0 for k in RATING_KEYS}
    for r in reviews:
        parsed = parse_rating(r.get("rating"))
        for k in RATING_KEYS:
            totals[k] += 1
            val = parsed.get(k)
            if val is None or val == 0.0:
                counts[k] += 1
    return {k: counts[k] / totals[k] for k in RATING_KEYS if totals[k] > 0}


def _days_since_topic(reviews: list[dict], keywords: list[str]) -> Optional[int]:
    """Return days since the most recent review mentioning any keyword."""
    if not reviews:
        return None
    latest_date = None
    max_date = None

    for r in reviews:
        acq = r.get("acquisition_date")
        if acq is None:
            continue
        try:
            dt = pd.to_datetime(acq)
            if max_date is None or dt > max_date:
                max_date = dt
            text = (str(r.get("review_text", "") or "") + " " + str(r.get("review_title", "") or "")).lower()
            if any(kw in text for kw in keywords):
                if latest_date is None or dt > latest_date:
                    latest_date = dt
        except Exception:
            continue

    if max_date is None:
        return None
    if latest_date is None:
        return 9999  # never mentioned
    return (max_date - latest_date).days


def _change_type_to_topic(change_type: str, description: str) -> Optional[str]:
    """Map a vendor change to the most relevant gap_type topic keyword."""
    desc_lower = description.lower()
    # Check description keywords first for specificity
    keyword_map = {
        # More specific terms first to avoid false matches
        "spa": ["spa", "massage", "sauna", "wellness", "treatment"],
        "pool": ["pool", "swim", "hot tub", "jacuzzi"],
        "outdoor": ["garden", "terrace", "rooftop", "outdoor space", "patio", "pool deck"],
        "breakfast": ["breakfast", "buffet", "brunch"],
        "wifi": ["wifi", "wi-fi", "internet", "broadband"],
        "parking": ["parking", "valet", "garage"],
        "checkin": ["check-in", "check in", "reception", "front desk", "arrival"],
        "valueformoney": ["pricing", "rate change", "fee", "price increase"],
        "staff": ["staff", "team", "concierge"],
        "activities": ["gym", "fitness", "sport", "activity", "recreation"],
        "accessibility": ["wheelchair", "accessible", "elevator", "lift"],
    }
    for topic, keywords in keyword_map.items():
        if any(kw in desc_lower for kw in keywords):
            return topic
    # Fall back to change_type
    fallback = {
        "amenity": "activities",
        "policy": "checkin",
        "renovation": "outdoor",
        "other": None,
    }
    return fallback.get(change_type)
