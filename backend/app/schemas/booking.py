from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

from app.schemas.event import EventResponse
from app.time_utils import ensure_utc_aware


class AddSeatsRequest(BaseModel):
    seats: StrictInt = Field(..., ge=1)


class BookingCreateRequest(BaseModel):
    tickets: StrictInt = Field(..., ge=1)


class BookingResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    user_id: int
    event_id: int
    tickets: int
    total_price: float
    booked_at: datetime
    status: str
    event: Optional[EventResponse] = None

    @field_validator("booked_at", mode="after")
    @classmethod
    def serialize_utc(cls, value: datetime) -> datetime:
        return ensure_utc_aware(value)
