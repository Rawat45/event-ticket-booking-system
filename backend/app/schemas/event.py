from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, StrictInt, field_validator, model_validator

from app.time_utils import ensure_utc_aware


def _require_non_blank(value: str, field_label: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_label} cannot be blank.")
    return cleaned


class EventCreateRequest(BaseModel):
    event_code: str = Field(..., min_length=1, max_length=64)
    name: str = Field(..., min_length=1, max_length=200)
    venue: str = Field(..., min_length=1, max_length=200)
    category: str = Field(..., min_length=1, max_length=100)
    date_time: datetime
    ticket_price: float = Field(..., ge=0, allow_inf_nan=False)
    seats_available: StrictInt = Field(..., ge=0)

    @field_validator("event_code", "name", "venue", "category")
    @classmethod
    def validate_non_blank_text(cls, value: str, info) -> str:
        return _require_non_blank(value, info.field_name)


class EventUpdateRequest(BaseModel):
    event_code: Optional[str] = Field(None, min_length=1, max_length=64)
    name: Optional[str] = Field(None, min_length=1, max_length=200)
    venue: Optional[str] = Field(None, min_length=1, max_length=200)
    category: Optional[str] = Field(None, min_length=1, max_length=100)
    date_time: Optional[datetime] = None
    ticket_price: Optional[float] = Field(None, ge=0, allow_inf_nan=False)
    seats_available: Optional[StrictInt] = Field(None, ge=0)

    @field_validator("event_code", "name", "venue", "category")
    @classmethod
    def validate_non_blank_text(cls, value: Optional[str], info) -> Optional[str]:
        if value is None:
            return None
        return _require_non_blank(value, info.field_name)

    @model_validator(mode="after")
    def reject_explicit_nulls(self) -> "EventUpdateRequest":
        for field_name in self.model_fields_set:
            if getattr(self, field_name) is None:
                raise ValueError(f"Field '{field_name}' cannot be null.")
        return self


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
