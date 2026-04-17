"""
Loads Description_PROC.csv and Reviews_PROC.csv into memory at startup.
All CSV data is read-only — new contributions go to SQLite, not here.
"""

import json
import re
from datetime import datetime, timedelta
from pathlib import Path
from typing import Any

import pandas as pd

_DATA_DIR = Path(__file__).parent.parent.parent / "data"

_desc_df: pd.DataFrame | None = None
_reviews_df: pd.DataFrame | None = None

# Per-property gap analysis cache: {property_id: gap_result}
# Invalidated when new guest_answers or vendor_changes arrive for that property.
_gap_cache: dict[str, Any] = {}

# Per-property review digest cache: {property_id: ReviewDigest dict}
# Computed once at startup from all N reviews → fixed-size ~400-token context.
# Invalidated alongside the gap cache.
_digest_cache: dict[str, Any] = {}

def load_data():
    global _desc_df, _reviews_df
    _desc_df = pd.read_csv(_DATA_DIR / "Description_PROC.csv")
    _reviews_df = pd.read_csv(_DATA_DIR / "Reviews_PROC.csv")
    _reviews_df["acquisition_date"] = pd.to_datetime(
        _reviews_df["acquisition_date"], format="mixed", dayfirst=False
    )
    print(f"[loader] Loaded {len(_desc_df)} properties, {len(_reviews_df)} reviews")


def warm_gap_cache():
    """
    Eagerly run gap detection for all 13 properties at startup so the first
    API request for any property is fast. Cache is invalidated per-property
    when new guest_answers or vendor_changes are written.
    """
    _ensure_loaded()
    from db.database import SessionLocal
    from services.gap_detector import detect_gaps

    db = SessionLocal()
    try:
        property_ids = _desc_df["eg_property_id"].tolist()
        for pid in property_ids:
            gaps = detect_gaps(pid, db)
            set_gap_cache(pid, gaps)
        print(f"[loader] Warmed gap cache for {len(property_ids)} properties")
    except Exception as e:
        print(f"[loader] Gap cache warm-up failed (non-fatal): {e}")
    finally:
        db.close()


def warm_digest_cache():
    """
    Pre-compute ReviewDigest for all 13 properties at startup.
    Pass 1 (pandas) runs synchronously; Pass 2 (GPT-4.1-mini) is attempted
    but falls back to structured prose if the API key is missing.
    This converts up to 1000+ raw reviews into a fixed ~400-token context object.
    """
    _ensure_loaded()
    from services.review_digest import build_digest

    rows = _desc_df[["eg_property_id", "city"]].to_dict(orient="records")
    success = 0
    for row in rows:
        pid = row["eg_property_id"]
        city = str(row.get("city") or "")
        try:
            digest = build_digest(pid, city)
            set_digest_cache(pid, digest)
            success += 1
        except Exception as e:
            print(f"[loader] Digest failed for {city or pid[:8]}: {e}")
    print(f"[loader] Warmed digest cache for {success}/{len(rows)} properties")


def warm_property_about():
    """
    Generate and persist structured 'about' summaries for all properties.
    Skips any property that already has a row in property_about (idempotent).
    One GPT-4.1-mini call per missing property — never called again after that.
    """
    _ensure_loaded()
    from db.database import SessionLocal
    from db.models import PropertyAbout
    from services.property_about import generate_about
    import json

    db = SessionLocal()
    try:
        existing = {row.property_id for row in db.query(PropertyAbout.property_id).all()}
        all_ids = _desc_df["eg_property_id"].tolist()
        missing = [pid for pid in all_ids if str(pid) not in existing]

        if not missing:
            print(f"[loader] Property about: all {len(all_ids)} already saved — skipping")
            return

        success = 0
        for pid in missing:
            pid = str(pid)
            desc = get_description(pid) or {}
            city = desc.get("city", pid[:8])
            try:
                about = generate_about(desc)
                row = PropertyAbout(property_id=pid, about_json=json.dumps(about))
                db.add(row)
                db.commit()
                success += 1
                print(f"[loader] About saved for {city}")
            except Exception as e:
                db.rollback()
                print(f"[loader] About failed for {city}: {e}")

        print(f"[loader] Property about: generated {success}/{len(missing)} new summaries")
    finally:
        db.close()


def _ensure_loaded():
    if _desc_df is None:
        load_data()


def get_properties() -> list[dict]:
    _ensure_loaded()
    rows = []
    for _, row in _desc_df.iterrows():
        review_count = len(_reviews_df[_reviews_df["eg_property_id"] == row["eg_property_id"]])
        def _str(v):
            return "" if pd.isna(v) else str(v)

        rows.append({
            "id": row["eg_property_id"],
            "city": _str(row.get("city", "")),
            "province": _str(row.get("province", "")),
            "country": _str(row.get("country", "")),
            "star_rating": None if pd.isna(row.get("star_rating")) else float(row["star_rating"]),
            "avg_rating": None if pd.isna(row.get("guestrating_avg_expedia")) else float(row["guestrating_avg_expedia"]),
            "review_count": review_count,
        })
    return sorted(rows, key=lambda x: x["review_count"], reverse=True)


def get_description(property_id: str) -> dict | None:
    _ensure_loaded()
    rows = _desc_df[_desc_df["eg_property_id"] == property_id]
    if rows.empty:
        return None
    row = rows.iloc[0].to_dict()
    # Replace NaN with None for JSON serialisation
    return {k: (None if pd.isna(v) else v) for k, v in row.items()}


def get_reviews(property_id: str) -> list[dict]:
    _ensure_loaded()
    rows = _reviews_df[_reviews_df["eg_property_id"] == property_id]
    return rows.to_dict(orient="records")


def get_recent_reviews(property_id: str, days: int = 90) -> list[dict]:
    _ensure_loaded()
    cutoff = _reviews_df["acquisition_date"].max() - timedelta(days=days)
    rows = _reviews_df[
        (_reviews_df["eg_property_id"] == property_id) &
        (_reviews_df["acquisition_date"] >= cutoff)
    ]
    return rows.to_dict(orient="records")


def parse_rating(rating_val) -> dict:
    if pd.isna(rating_val):
        return {}
    try:
        return json.loads(rating_val)
    except Exception:
        return {}


def invalidate_cache(property_id: str):
    _gap_cache.pop(property_id, None)
    _digest_cache.pop(property_id, None)


def get_gap_cache(property_id: str) -> Any | None:
    return _gap_cache.get(property_id)


def set_gap_cache(property_id: str, value: Any):
    _gap_cache[property_id] = value


def get_digest_cache(property_id: str) -> Any | None:
    return _digest_cache.get(property_id)


def set_digest_cache(property_id: str, value: Any):
    _digest_cache[property_id] = value
