from typing import List
from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.booking import Booking
from app.models.event import Event
from app.models.user import User
from app.repositories.booking_repository import BookingRepository
from app.repositories.event_repository import EventRepository
from app.time_utils import now_utc_naive


class BookingService:
    def __init__(self, db: Session):
        self.db = db
        self.booking_repo = BookingRepository(db)
        self.event_repo = EventRepository(db)

    def _validate_event_not_started(self, event: Event) -> None:
        if event.date_time <= now_utc_naive():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot book tickets for an event that has already started or passed.",
            )

    def _validate_cancellation_eligibility(self, booking: Booking, user: User) -> None:
        if booking.user_id != user.id:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You can only cancel your own bookings.",
            )
        if booking.status == "cancelled":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This booking has already been cancelled.",
            )
        if booking.event.date_time <= now_utc_naive():
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Cannot cancel a booking after the event has started.",
            )

    def book_tickets(self, event_id: int, tickets: int, user: User) -> Booking:
        event = self.event_repo.get_by_id(event_id)
        if not event:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Event not found.")

        self._validate_event_not_started(event)

        if not self.event_repo.decrement_seats_if_available(event.id, tickets):
            self.db.rollback()
            self.db.refresh(event)
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Only {event.seats_available} seat(s) available for this event.",
            )

        booking = Booking(
            user_id=user.id,
            event_id=event.id,
            tickets=tickets,
            total_price=round(event.ticket_price * tickets, 2),
            booked_at=now_utc_naive(),
            status="confirmed",
        )
        return self.booking_repo.create(booking)

    def list_user_bookings(self, user: User) -> List[Booking]:
        return self.booking_repo.list_by_user(user.id)

    def cancel_booking(self, booking_id: int, user: User) -> Booking:
        booking = self.booking_repo.get_by_id(booking_id)
        if not booking:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Booking not found.")

        self._validate_cancellation_eligibility(booking, user)

        if not self.booking_repo.mark_cancelled_if_confirmed(booking.id, user.id):
            self.db.rollback()
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="This booking has already been cancelled.",
            )

        self.event_repo.increment_seats(booking.event_id, booking.tickets)
        self.db.commit()
        self.db.expire_all()
        return self.booking_repo.get_by_id(booking_id)
