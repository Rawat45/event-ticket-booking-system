from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

from app.time_utils import ensure_utc_aware


class EventCreateRequest(BaseModel):
    event_code: str = Field(..., min_length=1, max_length=64)
    name: str = Field(..., min_length=1, max_length=200)
    venue: str = Field(..., min_length=1, max_length=200)
    category: str = Field(..., min_length=1, max_length=100)
    date_time: datetime
    ticket_price: float = Field(..., ge=0)
    seats_available: StrictInt = Field(..., ge=0)


class EventUpdateRequest(BaseModel):
    event_code: Optional[str] = Field(None, min_length=1, max_length=64)
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    venue: Optional[str] = Field(None, min_length=1, max_length=200)
    category: Optional[str] = Field(None, min_length=1, max_length=100)
    date_time: Optional[datetime] = None
    ticket_price: Optional[float] = Field(None, ge=0)
    seats_available: Optional[StrictInt] = Field(None, ge=0)


class EventResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    event_code: str
    name: str
    venue: str
    category: str
    date_time: datetime
    ticket_price: float
    seats_available: int

    @field_validator("date_time", mode="after")
    @classmethod
    def serialize_utc(cls, value: datetime) -> datetime:
        return ensure_utc_aware(value)
