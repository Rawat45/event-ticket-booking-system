from datetime import datetime
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.models.event import Event
from app.repositories.event_repository import EventRepository
from app.schemas.event import EventCreateRequest, EventUpdateRequest
from app.time_utils import now_utc_naive, to_utc_naive


class EventService:
    def __init__(self, db: Session):
        self.db = db
        self.repo = EventRepository(db)

    def _get_or_404(self, event_id: int) -> Event:
        event = self.repo.get_by_id(event_id)
        if not event:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")
        return event

    def _ensure_unique_code(self, code: str, exclude_event_id: Optional[int] = None) -> None:
        existing = self.repo.get_by_code(code)
        if existing and existing.id != exclude_event_id:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Event code '{code}' already exists.",
            )

    def create_event(self, payload: EventCreateRequest) -> Event:
        normalized_code = payload.event_code.strip()
        self._ensure_unique_code(normalized_code)
        event = Event(
            event_code=normalized_code,
            name=payload.name.strip(),
            venue=payload.venue.strip(),
            category=payload.category.strip(),
            date_time=to_utc_naive(payload.date_time),
            ticket_price=payload.ticket_price,
            seats_available=payload.seats_available,
        )
        try:
            return self.repo.create(event)
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Event code '{normalized_code}' already exists.",
            )

    def list_upcoming_events(self) -> List[Event]:
        return self.repo.list_upcoming(now_utc_naive())

    def search_events(
        self,
        name: Optional[str] = None,
        venue: Optional[str] = None,
        category: Optional[str] = None,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
    ) -> List[Event]:
        normalized_start = to_utc_naive(start_date) if start_date else None
        normalized_end = to_utc_naive(end_date) if end_date else None
        if normalized_start and normalized_end and normalized_start > normalized_end:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="start_date cannot be after end_date.",
            )
        if min_price is not None and max_price is not None and min_price > max_price:
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
                detail="min_price cannot exceed max_price.",
            )
        return self.repo.search(
            name=name,
            venue=venue,
            category=category,
            start_date=normalized_start,
            end_date=normalized_end,
            min_price=min_price,
            max_price=max_price,
        )

    def update_event(self, event_id: int, payload: EventUpdateRequest) -> Event:
        event = self._get_or_404(event_id)
        updates = payload.model_dump(exclude_unset=True)

        if updates.get("event_code") is not None:
            new_code = updates["event_code"].strip()
            self._ensure_unique_code(new_code, exclude_event_id=event.id)
            updates["event_code"] = new_code

        for text_field in ("name", "venue", "category"):
            if updates.get(text_field) is not None:
                updates[text_field] = updates[text_field].strip()

        if updates.get("date_time") is not None:
            updates["date_time"] = to_utc_naive(updates["date_time"])

        for field, value in updates.items():
            setattr(event, field, value)

        try:
            return self.repo.save(event)
        except IntegrityError:
            self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="Event update conflicts with an existing record.",
            )

    def add_seats(self, event_id: int, seats: int) -> Event:
        event = self._get_or_404(event_id)
        self.repo.increment_seats(event_id, seats)
        self.db.commit()
        self.db.refresh(event)
        return event

    def delete_event(self, event_id: int) -> None:
        event = self._get_or_404(event_id)
        self.repo.delete(event)
