from datetime import datetime, timezone
from typing import List, Optional
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.event import Event
from app.repositories.event_repository import EventRepository
from app.schemas.event import EventCreateRequest, EventUpdateRequest, to_utc_naive


class EventService:
    def __init__(self, db: Session):
        self.repo = EventRepository(db)

    def _get_or_404(self, event_id: int) -> Event:
        event = self.repo.get_by_id(event_id)
        if not event:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Event not found.",
            )
        return event

    def create_event(self, payload: EventCreateRequest) -> Event:
        normalized_code = payload.event_code.strip()
        if self.repo.get_by_code(normalized_code):
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Event code '{normalized_code}' already exists.",
            )
        event = Event(
            event_code=normalized_code,
            name=payload.name.strip(),
            venue=payload.venue.strip(),
            category=payload.category.strip(),
            date_time=to_utc_naive(payload.date_time),
            ticket_price=payload.ticket_price,
            seats_available=payload.seats_available,
        )
        return self.repo.create(event)

    def list_upcoming_events(self) -> List[Event]:
        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
        return self.repo.list_upcoming(now_utc)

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
        return self.repo.search(
            name=name,
            venue=venue,
            category=category,
            start_date=to_utc_naive(start_date) if start_date else None,
            end_date=to_utc_naive(end_date) if end_date else None,
            min_price=min_price,
            max_price=max_price,
        )

    def update_event(self, event_id: int, payload: EventUpdateRequest) -> Event:
        event = self._get_or_404(event_id)
        updates = payload.model_dump(exclude_unset=True)

        if "event_code" in updates and updates["event_code"] is not None:
            new_code = updates["event_code"].strip()
            existing = self.repo.get_by_code(new_code)
            if existing and existing.id != event.id:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=f"Event code '{new_code}' already exists.",
                )
            updates["event_code"] = new_code

        for text_field in ("name", "venue", "category"):
            if text_field in updates and updates[text_field] is not None:
                updates[text_field] = updates[text_field].strip()

        if "date_time" in updates and updates["date_time"] is not None:
            updates["date_time"] = to_utc_naive(updates["date_time"])

        for field, value in updates.items():
            setattr(event, field, value)

        return self.repo.save(event)

    def add_seats(self, event_id: int, seats: int) -> Event:
        event = self._get_or_404(event_id)
        event.seats_available += seats
        return self.repo.save(event)

    def delete_event(self, event_id: int) -> None:
        event = self._get_or_404(event_id)
        self.repo.delete(event)
