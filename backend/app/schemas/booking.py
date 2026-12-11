from datetime import datetime, timezone
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator

from app.schemas.event import EventResponse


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
    def ensure_utc_timezone(cls, value: datetime) -> datetime:
        if value.tzinfo is None:
            return value.replace(tzinfo=timezone.utc)
        return value.astimezone(timezone.utc)
