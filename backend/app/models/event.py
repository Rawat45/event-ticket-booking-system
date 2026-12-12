from sqlalchemy import CheckConstraint, Column, DateTime, Float, Integer, String
from sqlalchemy.orm import relationship

from app.database import Base


class Event(Base):
    __tablename__ = "events"
    __table_args__ = (
        CheckConstraint("seats_available >= 0", name="ck_events_seats_non_negative"),
        CheckConstraint("ticket_price >= 0", name="ck_events_price_non_negative"),
    )

    id = Column(Integer, primary_key=True, index=True)
    event_code = Column(String(64), unique=True, index=True, nullable=False)
    name = Column(String(200), nullable=False)
    venue = Column(String(200), nullable=False)
    category = Column(String(100), index=True, nullable=False)
    date_time = Column(DateTime, index=True, nullable=False)
    ticket_price = Column(Float, nullable=False)
    seats_available = Column(Integer, nullable=False)

    bookings = relationship("Booking", back_populates="event", cascade="all, delete-orphan")
