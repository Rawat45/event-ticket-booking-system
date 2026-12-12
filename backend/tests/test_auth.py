def test_register_user_success(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Vansh Rawat",
            "email": "vansh@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["email"] == "vansh@example.com"
    assert data["name"] == "Vansh Rawat"
    assert data["role"] == "user"
    assert "id" in data
    assert "password" not in data
    assert "password_hash" not in data


def test_register_admin_success(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Admin User",
            "email": "admin@example.com",
            "password": "AdminPassword123!",
            "role": "admin",
        },
    )
    assert response.status_code == 201
    assert response.json()["role"] == "admin"


def test_register_duplicate_email_rejected(client):
    payload = {
        "name": "Vansh Rawat",
        "email": "duplicate@example.com",
        "password": "StrongPassword123!",
    }
    first = client.post("/api/auth/register", json=payload)
    assert first.status_code == 201

    second = client.post("/api/auth/register", json=payload)
    assert second.status_code in (400, 409)


def test_login_success_returns_jwt(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Vansh Rawat",
            "email": "login@example.com",
            "password": "StrongPassword123!",
        },
    )
    response = client.post(
        "/api/auth/login",
        json={
            "email": "login@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"


def test_login_invalid_password_rejected(client):
    client.post(
        "/api/auth/register",
        json={
            "name": "Vansh Rawat",
            "email": "wrongpass@example.com",
            "password": "StrongPassword123!",
        },
    )
    response = client.post(
        "/api/auth/login",
        json={
            "email": "wrongpass@example.com",
            "password": "WrongPassword!",
        },
    )
    assert response.status_code == 401


def test_register_whitespace_only_name_rejected(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "   ",
            "email": "blankname@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 422


def test_register_multibyte_password_over_72_bytes_rejected(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "Unicode User",
            "email": "unicode@example.com",
            "password": "🔒" * 25,
        },
    )
    assert response.status_code == 422


def test_register_response_created_at_includes_utc_timezone(client):
    response = client.post(
        "/api/auth/register",
        json={
            "name": "TZ User",
            "email": "tzuser@example.com",
            "password": "StrongPassword123!",
        },
    )
    assert response.status_code == 201
    created_at = response.json()["created_at"]
    assert created_at.endswith("Z") or created_at.endswith("+00:00")
