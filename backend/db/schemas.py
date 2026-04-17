from datetime import datetime, date
from typing import Optional
from pydantic import BaseModel


class GuestAnswerCreate(BaseModel):
    property_id: str
    gap_type: str
    question: Optional[str] = None
    answer: str


class GuestAnswerOut(BaseModel):
    id: int
    property_id: str
    gap_type: str
    question: Optional[str]
    answer: str
    submitted_at: datetime

    model_config = {"from_attributes": True}


class VendorChangeCreate(BaseModel):
    property_id: str
    change_type: str
    description: str
    effective_date: date


class VendorChangeOut(BaseModel):
    id: int
    property_id: str
    change_type: str
    description: str
    effective_date: date
    logged_at: datetime

    model_config = {"from_attributes": True}
