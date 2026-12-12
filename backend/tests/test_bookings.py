from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta, timezone

from tests.conftest import register_and_get_headers


def create_sample_event(client, admin_headers, event_code="BK-001", days_from_now=5, price=500.0, seats=10):
    event_time = (datetime.now(timezone.utc) + timedelta(days=days_from_now)).isoformat()
    resp = client.post(
        "/api/events",
        json={
            "event_code": event_code,
            "name": "Tech Summit",
            "venue": "Main Arena",
            "category": "conference",
            "date_time": event_time,
            "ticket_price": price,
            "seats_available": seats,
        },
        headers=admin_headers,
    )
    assert resp.status_code == 201
    return resp.json()


def test_admin_can_add_seats_and_regular_user_cannot(client, admin_headers, user_headers):
    event = create_sample_event(client, admin_headers, event_code="SEAT-01", seats=10)

    forbidden = client.post(f"/api/events/{event['id']}/add-seats", json={"seats": 20}, headers=user_headers)
    assert forbidden.status_code == 403

    invalid = client.post(f"/api/events/{event['id']}/add-seats", json={"seats": 0}, headers=admin_headers)
    assert invalid.status_code in (400, 422)

    added = client.post(f"/api/events/{event['id']}/add-seats", json={"seats": 50}, headers=admin_headers)
    assert added.status_code == 200
    assert added.json()["seats_available"] == 60


def test_book_tickets_success_decrements_seats_and_snapshots_price(client, admin_headers, user_headers):
    event = create_sample_event(client, admin_headers, event_code="BOOK-01", price=1200.0, seats=10)

    resp = client.post(f"/api/events/{event['id']}/book", json={"tickets": 3}, headers=user_headers)
    assert resp.status_code == 201
    booking = resp.json()
    assert booking["event_id"] == event["id"]
    assert booking["tickets"] == 3
    assert booking["total_price"] == 3600.0
    assert booking["status"] == "confirmed"
    assert "booked_at" in booking

    # Verify seats decreased
    upcoming = client.get("/api/events", headers=user_headers).json()
    updated_event = next(e for e in upcoming if e["id"] == event["id"])
    assert updated_event["seats_available"] == 7

    # Price change after booking must NOT alter existing booking total_price
    client.put(f"/api/events/{event['id']}", json={"ticket_price": 2500.0}, headers=admin_headers)
    my_bookings = client.get("/api/bookings/me", headers=user_headers).json()
    assert len(my_bookings) == 1
    assert my_bookings[0]["total_price"] == 3600.0


def test_book_invalid_ticket_counts_and_overbooking_rejected(client, admin_headers, user_headers):
    event = create_sample_event(client, admin_headers, event_code="VAL-01", seats=5)

    for bad_tickets in (0, -2, 1.5):
        resp = client.post(f"/api/events/{event['id']}/book", json={"tickets": bad_tickets}, headers=user_headers)
        assert resp.status_code in (400, 422)

    over = client.post(f"/api/events/{event['id']}/book", json={"tickets": 6}, headers=user_headers)
    assert over.status_code == 400

    # Seats must remain unchanged after rejected attempts
    upcoming = client.get("/api/events", headers=user_headers).json()
    ev = next(e for e in upcoming if e["id"] == event["id"])
    assert ev["seats_available"] == 5


def test_cannot_book_past_event(client, admin_headers, user_headers):
    past_event = create_sample_event(client, admin_headers, event_code="PAST-BK", days_from_now=-1, seats=20)
    resp = client.post(f"/api/events/{past_event['id']}/book", json={"tickets": 1}, headers=user_headers)
    assert resp.status_code == 400


def test_get_my_bookings_only_returns_logged_in_users_bookings(client, admin_headers, user_headers):
    other_headers = register_and_get_headers(client, "Other User", "other@test.com", role="user")
    event = create_sample_event(client, admin_headers, event_code="MINE-01", seats=10)

    client.post(f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=user_headers)
    client.post(f"/api/events/{event['id']}/book", json={"tickets": 1}, headers=other_headers)

    user_bookings = client.get("/api/bookings/me", headers=user_headers).json()
    assert len(user_bookings) == 1
    assert user_bookings[0]["tickets"] == 2


def test_cancel_booking_restores_seats_and_blocks_double_cancel(client, admin_headers, user_headers):
    event = create_sample_event(client, admin_headers, event_code="CAN-01", seats=10)
    booking = client.post(f"/api/events/{event['id']}/book", json={"tickets": 4}, headers=user_headers).json()

    cancelled = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
    assert cancelled.status_code == 200
    assert cancelled.json()["status"] == "cancelled"

    # Seats restored back to 10
    upcoming = client.get("/api/events", headers=user_headers).json()
    ev = next(e for e in upcoming if e["id"] == event["id"])
    assert ev["seats_available"] == 10

    # Double cancellation rejected and seats do not increase again
    second_cancel = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
    assert second_cancel.status_code == 400

    upcoming_after = client.get("/api/events", headers=user_headers).json()
    ev_after = next(e for e in upcoming_after if e["id"] == event["id"])
    assert ev_after["seats_available"] == 10


def test_only_booking_owner_can_cancel_and_not_after_event_starts(client, admin_headers, user_headers):
    other_headers = register_and_get_headers(client, "Intruder", "intruder@test.com", role="user")
    event = create_sample_event(client, admin_headers, event_code="OWN-01", days_from_now=2, seats=10)
    booking = client.post(f"/api/events/{event['id']}/book", json={"tickets": 2}, headers=user_headers).json()

    # Another user cannot cancel
    forbidden = client.post(f"/api/bookings/{booking['id']}/cancel", headers=other_headers)
    assert forbidden.status_code == 403

    # Move event start time into the past to verify post-start cancellation is blocked
    past_time = (datetime.now(timezone.utc) - timedelta(hours=1)).isoformat()
    client.put(f"/api/events/{event['id']}", json={"date_time": past_time}, headers=admin_headers)

    too_late = client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)
    assert too_late.status_code == 400


def test_concurrent_bookings_cannot_oversell_seats(client, admin_headers, user_headers):
    second_user = register_and_get_headers(client, "Second User", "second@test.com", role="user")
    event = create_sample_event(client, admin_headers, event_code="RACE-BK", seats=10)

    def attempt_book(headers):
        return client.post(f"/api/events/{event['id']}/book", json={"tickets": 6}, headers=headers)

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(attempt_book, [user_headers, second_user]))

    statuses = sorted(r.status_code for r in results)
    assert statuses == [201, 400]

    upcoming = client.get("/api/events", headers=user_headers).json()
    ev = next(e for e in upcoming if e["id"] == event["id"])
    assert ev["seats_available"] == 4


def test_concurrent_cancellations_restore_seats_only_once(client, admin_headers, user_headers):
    event = create_sample_event(client, admin_headers, event_code="RACE-CN", seats=10)
    booking = client.post(f"/api/events/{event['id']}/book", json={"tickets": 4}, headers=user_headers).json()

    def attempt_cancel(_):
        return client.post(f"/api/bookings/{booking['id']}/cancel", headers=user_headers)

    with ThreadPoolExecutor(max_workers=2) as pool:
        results = list(pool.map(attempt_cancel, [1, 2]))

    statuses = sorted(r.status_code for r in results)
    assert statuses == [200, 400]

    upcoming = client.get("/api/events", headers=user_headers).json()
    ev = next(e for e in upcoming if e["id"] == event["id"])
    assert ev["seats_available"] == 10
