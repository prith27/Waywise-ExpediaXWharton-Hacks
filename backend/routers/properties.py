import json
import math
from typing import Annotated
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from data.loader import get_properties, get_description, get_reviews
from db.database import get_db
from db.models import PropertyAbout

router = APIRouter()
DbSession = Annotated[Session, Depends(get_db)]


def _sanitise(obj):
    """Recursively replace NaN/Inf floats with None for JSON safety."""
    if isinstance(obj, float) and (math.isnan(obj) or math.isinf(obj)):
        return None
    if isinstance(obj, dict):
        return {k: _sanitise(v) for k, v in obj.items()}
    if isinstance(obj, list):
        return [_sanitise(v) for v in obj]
    return obj


@router.get("/properties")
def list_properties():
    return get_properties()


@router.get("/property/{property_id}")
def get_property(property_id: str, db: DbSession):
    desc = get_description(property_id)
    if desc is None:
        raise HTTPException(status_code=404, detail="Property not found")
    recent = _sanitise(get_reviews(property_id)[-20:])

    # Attach pre-computed structured about if available
    about_row = db.query(PropertyAbout).filter(PropertyAbout.property_id == property_id).first()
    about = json.loads(about_row.about_json) if about_row else None

    return {"description": desc, "recent_reviews": recent, "about": about}
