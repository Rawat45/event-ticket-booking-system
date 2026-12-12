from datetime import datetime, timedelta, timezone


def make_event_payload(
    event_code="EVT-001",
    name="Coldplay Live",
    venue="DY Patil Stadium",
    category="concert",
    days_from_now=10,
    ticket_price=4500.0,
    seats_available=100,
):
    event_time = (datetime.now(timezone.utc) + timedelta(days=days_from_now)).isoformat()
    return {
        "event_code": event_code,
        "name": name,
        "venue": venue,
        "category": category,
        "date_time": event_time,
        "ticket_price": ticket_price,
        "seats_available": seats_available,
    }


def test_unauthenticated_access_to_events_rejected(client):
    response = client.get("/api/events")
    assert response.status_code in (401, 403)


def test_admin_can_create_event(client, admin_headers):
    payload = make_event_payload()
    response = client.post("/api/events", json=payload, headers=admin_headers)
    assert response.status_code == 201
    data = response.json()
    assert data["event_code"] == "EVT-001"
    assert data["name"] == "Coldplay Live"
    assert data["seats_available"] == 100
    assert "id" in data


def test_regular_user_cannot_create_event(client, user_headers):
    response = client.post("/api/events", json=make_event_payload(), headers=user_headers)
    assert response.status_code == 403


def test_duplicate_event_code_on_create_rejected(client, admin_headers):
    first = client.post("/api/events", json=make_event_payload(event_code="DUP-01"), headers=admin_headers)
    assert first.status_code == 201

    second = client.post(
        "/api/events",
        json=make_event_payload(event_code="DUP-01", name="Another Show"),
        headers=admin_headers,
    )
    assert second.status_code == 409


def test_get_events_returns_only_upcoming_events(client, admin_headers, user_headers):
    client.post("/api/events", json=make_event_payload(event_code="FUT-01", days_from_now=5), headers=admin_headers)
    client.post("/api/events", json=make_event_payload(event_code="PAST-01", days_from_now=-2), headers=admin_headers)

    response = client.get("/api/events", headers=user_headers)
    assert response.status_code == 200
    codes = [event["event_code"] for event in response.json()]
    assert "FUT-01" in codes
    assert "PAST-01" not in codes


def test_admin_can_update_event_and_duplicate_code_rejected(client, admin_headers, user_headers):
    ev1 = client.post("/api/events", json=make_event_payload(event_code="UPD-01"), headers=admin_headers).json()
    client.post("/api/events", json=make_event_payload(event_code="UPD-02"), headers=admin_headers)

    forbidden = client.put(f"/api/events/{ev1['id']}", json={"name": "Hacked"}, headers=user_headers)
    assert forbidden.status_code == 403

    updated = client.put(
        f"/api/events/{ev1['id']}",
        json={"name": "Coldplay World Tour", "ticket_price": 5000.0},
        headers=admin_headers,
    )
    assert updated.status_code == 200
    assert updated.json()["name"] == "Coldplay World Tour"
    assert updated.json()["ticket_price"] == 5000.0

    conflict = client.put(
        f"/api/events/{ev1['id']}",
        json={"event_code": "UPD-02"},
        headers=admin_headers,
    )
    assert conflict.status_code == 409


def test_admin_can_delete_event(client, admin_headers, user_headers):
    ev = client.post("/api/events", json=make_event_payload(event_code="DEL-01"), headers=admin_headers).json()

    forbidden = client.delete(f"/api/events/{ev['id']}", headers=user_headers)
    assert forbidden.status_code == 403

    deleted = client.delete(f"/api/events/{ev['id']}", headers=admin_headers)
    assert deleted.status_code == 204

    events = client.get("/api/events", headers=user_headers).json()
    assert all(e["id"] != ev["id"] for e in events)


def test_search_events_with_filters(client, admin_headers, user_headers):
    client.post(
        "/api/events",
        json=make_event_payload(
            event_code="SRCH-1",
            name="PyCon India",
            venue="Bengaluru Convention Center",
            category="conference",
            days_from_now=15,
            ticket_price=1500.0,
        ),
        headers=admin_headers,
    )
    client.post(
        "/api/events",
        json=make_event_payload(
            event_code="SRCH-2",
            name="IPL Final",
            venue="Narendra Modi Stadium",
            category="sports",
            days_from_now=30,
            ticket_price=8000.0,
        ),
        headers=admin_headers,
    )

    by_category = client.get("/api/events/search?category=conference", headers=user_headers)
    assert by_category.status_code == 200
    assert len(by_category.json()) == 1
    assert by_category.json()[0]["event_code"] == "SRCH-1"

    by_price = client.get("/api/events/search?min_price=5000&max_price=10000", headers=user_headers)
    assert by_price.status_code == 200
    assert [e["event_code"] for e in by_price.json()] == ["SRCH-2"]

    by_venue = client.get("/api/events/search?venue=Bengaluru", headers=user_headers)
    assert by_venue.status_code == 200
    assert [e["event_code"] for e in by_venue.json()] == ["SRCH-1"]

    start_date = (datetime.now(timezone.utc) + timedelta(days=20)).isoformat()
    end_date = (datetime.now(timezone.utc) + timedelta(days=40)).isoformat()
    by_date = client.get(
        "/api/events/search",
        params={"start_date": start_date, "end_date": end_date},
        headers=user_headers,
    )
    assert by_date.status_code == 200
    assert [e["event_code"] for e in by_date.json()] == ["SRCH-2"]


def test_create_and_update_event_rejects_whitespace_only_fields(client, admin_headers):
    bad_create = client.post(
        "/api/events",
        json=make_event_payload(event_code="WS-01", name="   "),
        headers=admin_headers,
    )
    assert bad_create.status_code == 422

    ev = client.post(
        "/api/events",
        json=make_event_payload(event_code="WS-02"),
        headers=admin_headers,
    ).json()

    bad_update = client.put(
        f"/api/events/{ev['id']}",
        json={"venue": "   "},
        headers=admin_headers,
    )
    assert bad_update.status_code == 422


def test_update_event_rejects_explicit_null_values(client, admin_headers):
    ev = client.post(
        "/api/events",
        json=make_event_payload(event_code="NULL-01"),
        headers=admin_headers,
    ).json()

    resp = client.put(
        f"/api/events/{ev['id']}",
        json={"name": None, "ticket_price": None},
        headers=admin_headers,
    )
    assert resp.status_code in (400, 422)


def test_search_events_invalid_ranges_rejected(client, user_headers):
    bad_price = client.get(
        "/api/events/search?min_price=5000&max_price=1000",
        headers=user_headers,
    )
    assert bad_price.status_code in (400, 422)

    start_date = (datetime.now(timezone.utc) + timedelta(days=10)).isoformat()
    end_date = (datetime.now(timezone.utc) + timedelta(days=2)).isoformat()
    bad_dates = client.get(
        "/api/events/search",
        params={"start_date": start_date, "end_date": end_date},
        headers=user_headers,
    )
    assert bad_dates.status_code in (400, 422)
