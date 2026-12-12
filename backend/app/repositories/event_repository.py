from datetime import datetime
from typing import List, Optional
from sqlalchemy import update
from sqlalchemy.orm import Session

from app.models.event import Event


class EventRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_by_id(self, event_id: int) -> Optional[Event]:
        return self.db.query(Event).filter(Event.id == event_id).first()

    def get_by_code(self, event_code: str) -> Optional[Event]:
        return self.db.query(Event).filter(Event.event_code == event_code).first()

    def list_upcoming(self, now_utc: datetime) -> List[Event]:
        return (
            self.db.query(Event)
            .filter(Event.date_time > now_utc)
            .order_by(Event.date_time.asc())
            .all()
        )

    def search(
        self,
        name: Optional[str] = None,
        venue: Optional[str] = None,
        category: Optional[str] = None,
        start_date: Optional[datetime] = None,
        end_date: Optional[datetime] = None,
        min_price: Optional[float] = None,
        max_price: Optional[float] = None,
    ) -> List[Event]:
        query = self.db.query(Event)
        if name:
            query = query.filter(Event.name.ilike(f"%{name.strip()}%"))
        if venue:
            query = query.filter(Event.venue.ilike(f"%{venue.strip()}%"))
        if category:
            query = query.filter(Event.category.ilike(f"%{category.strip()}%"))
        if start_date is not None:
            query = query.filter(Event.date_time >= start_date)
        if end_date is not None:
            query = query.filter(Event.date_time <= end_date)
        if min_price is not None:
            query = query.filter(Event.ticket_price >= min_price)
        if max_price is not None:
            query = query.filter(Event.ticket_price <= max_price)
        return query.order_by(Event.date_time.asc()).all()

    def create(self, event: Event) -> Event:
        self.db.add(event)
        self.db.commit()
        self.db.refresh(event)
        return event

    def save(self, event: Event) -> Event:
        self.db.commit()
        self.db.refresh(event)
        return event

    def decrement_seats_if_available(self, event_id: int, tickets: int) -> bool:
        """Atomically deduct seats only when enough inventory remains."""
        result = self.db.execute(
            update(Event)
            .where(Event.id == event_id, Event.seats_available >= tickets)
            .values(seats_available=Event.seats_available - tickets)
        )
        return result.rowcount == 1

    def increment_seats(self, event_id: int, seats: int) -> bool:
        """Atomically add seats to prevent lost updates under concurrent writes."""
        result = self.db.execute(
            update(Event)
            .where(Event.id == event_id)
            .values(seats_available=Event.seats_available + seats)
        )
        return result.rowcount == 1

    def delete(self, event: Event) -> None:
        self.db.delete(event)
        self.db.commit()
