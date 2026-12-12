# TicketCraft — Event Ticket Booking System

A full-stack Event Ticket Booking System built using **Test-Driven Development (TDD)**, clean layered architecture, and modern web technologies.

TicketCraft lets attendees browse upcoming events, filter by name/venue/category/date/price, reserve tickets with atomic seat inventory protection, and cancel eligible bookings before an event starts. Admin users can create, update, and delete events as well as add seats via a dedicated management interface.

---

## Tech Stack

### Backend
- **Framework**: Python + FastAPI
- **ORM & Database**: SQLAlchemy 2 (`sqlite:///./app.db` by default; PostgreSQL supported via `DATABASE_URL` with `pool_pre_ping=True`)
- **Authentication**: JWT (`PyJWT`, HS256) + `bcrypt` password hashing
- **Validation**: Pydantic v2
- **Testing**: `pytest` + FastAPI `TestClient` (`httpx`)

### Frontend
- **Framework**: React 19 + Vite 8
- **Styling**: Tailwind CSS v4 (`@tailwindcss/vite`)
- **Icons**: `lucide-react`

### CI/CD
- **GitHub Actions** ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)): Runs `pytest -v` (Python 3.12) and `npm ci && npm run build` (Node 20) on pushes and pull requests to `main` / `master`.

---

## Architecture & Project Structure

```text
event-ticket-booking-system/
├── .github/workflows/ci.yml      # Full-stack CI workflow
├── backend/
│   ├── app/
│   │   ├── models/               # SQLAlchemy ORM models (User, Event, Booking)
│   │   ├── schemas/              # Pydantic request/response contracts & validators
│   │   ├── repositories/         # Data access & atomic SQL update operations
│   │   ├── services/             # Business rules & transaction handling
│   │   ├── routers/              # FastAPI endpoints (/api/auth, /api/events, /api/bookings)
│   │   ├── config.py             # JWT & token expiration settings
│   │   ├── database.py           # Engine & session factory (SQLite / PostgreSQL)
│   │   ├── dependencies.py       # Auth & admin RBAC dependencies
│   │   ├── security.py           # bcrypt hashing & JWT signing
│   │   ├── time_utils.py         # UTC normalization & serialization helpers
│   │   └── main.py               # FastAPI app, CORS, router registration, /health
│   ├── tests/
│   │   ├── conftest.py           # Isolated SQLite test DB & auth header fixtures
│   │   ├── test_auth.py          # Auth & input validation tests
│   │   ├── test_events.py        # Event CRUD, RBAC, and search filter tests
│   │   └── test_bookings.py      # Booking, cancellation, and concurrency tests
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── api/client.js         # Fetch wrapper with 401 unauthorized callback
│   │   ├── components/           # Navbar, BookModal
│   │   ├── context/AuthContext.jsx # JWT persistence & expiry validation
│   │   ├── pages/                # AuthPage, EventsPage, MyBookingsPage, AdminPage
│   │   ├── App.jsx               # Tab-based application shell
│   │   └── main.jsx
│   ├── .env.example
│   └── package.json
├── docs/screenshots/             # Application screenshots
└── prompts/                      # Raw, unedited AI session transcripts
```

---

## API Endpoints & Business Rules

### Authentication
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register an `user` or `admin` account (rejects duplicate emails, blank names, and >72-byte passwords) |
| `POST` | `/api/auth/login` | Public | Authenticate with email/password and receive a Bearer JWT |

### Events (JWT Protected)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/events` | Admin | Create an event with a unique `event_code` |
| `GET` | `/api/events` | Authenticated | List all upcoming events ordered by `date_time` ascending |
| `GET` | `/api/events/search` | Authenticated | Filter events by `name`, `venue`, `category`, `start_date`, `end_date`, `min_price`, `max_price` |
| `PUT` | `/api/events/{id}` | Admin | Update event details (rejects duplicate `event_code`, blank strings, and explicit `null`s) |
| `DELETE` | `/api/events/{id}` | Admin | Delete an event |
| `POST` | `/api/events/{id}/add-seats` | Admin | Atomically add seats (`{ "seats": N }`, `N >= 1`) |

### Bookings (JWT Protected)
| Method | Endpoint | Access | Description |
| --- | --- | --- | --- |
| `POST` | `/api/events/{id}/book` | Authenticated | Book whole-number tickets (`>= 1`) for upcoming events; atomically decrements `seats_available` and snapshots `total_price` |
| `GET` | `/api/bookings/me` | Authenticated | View the logged-in user's booking history |
| `POST` | `/api/bookings/{id}/cancel` | Owner | Cancel a confirmed booking before the event starts and atomically restore seats (prevents double cancellation) |

### Health Check
- `GET /health` → `{"status": "ok"}`

---

## Local Setup & Running the Application

### Prerequisites
- **Python 3.12+** (tested on Python 3.14.3)
- **Node.js 20+** and **npm**

### 1. Backend Setup

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
```

Optional environment variables (defaults work out of the box for local SQLite development):
- `DATABASE_URL` — Defaults to `sqlite:///./app.db`. Supports PostgreSQL URLs (e.g., `postgresql://user:pass@localhost:5432/ticketcraft`).
- `JWT_SECRET` — Signing secret for HS256 JWTs (override in any non-dev deployment).
- `ACCESS_TOKEN_EXPIRE_MINUTES` — Defaults to `1440` (24 hours).
- `CORS_ORIGINS` — Comma-separated allowed origins (defaults to `http://localhost:5173`).

Start the API server:

```bash
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Interactive Swagger docs are available at `http://127.0.0.1:8000/docs`.

### 2. Frontend Setup

In a separate terminal:

```bash
cd frontend
npm install
cp .env.example .env   # Optional: defaults to http://127.0.0.1:8000
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Screenshots

### Authentication (Sign In / Create Account)
![Authentication Page](docs/screenshots/01-auth.png)

### Events Dashboard & Search Filters
![Events Dashboard](docs/screenshots/03-events-dashboard.png)

### My Bookings & Cancellation
![My Bookings](docs/screenshots/04-my-bookings.png)

### Admin Event Manager
![Admin Panel](docs/screenshots/02-admin-panel.png)

---

## Test Report

### Backend Test Suite (`pytest -v`)

Executed from `backend/` using `.venv/bin/pytest -v`:

```text
============================= test session starts ==============================
platform darwin -- Python 3.14.3, pytest-9.2.0, pluggy-1.7.0 -- /Users/vansh/event-ticket-booking/event-ticket-booking-system/backend/.venv/bin/python3.14
cachedir: .pytest_cache
rootdir: /Users/vansh/event-ticket-booking/event-ticket-booking-system/backend
plugins: anyio-4.16.0
collecting ...
collected 28 items

tests/test_auth.py::test_register_user_success PASSED                    [  3%]
tests/test_auth.py::test_register_admin_success PASSED                   [  7%]
tests/test_auth.py::test_register_duplicate_email_rejected PASSED        [ 10%]
tests/test_auth.py::test_login_success_returns_jwt PASSED                [ 14%]
tests/test_auth.py::test_login_invalid_password_rejected PASSED          [ 17%]
tests/test_auth.py::test_register_whitespace_only_name_rejected PASSED   [ 21%]
tests/test_auth.py::test_register_multibyte_password_over_72_bytes_rejected PASSED [ 25%]
tests/test_auth.py::test_register_response_created_at_includes_utc_timezone PASSED [ 28%]
tests/test_bookings.py::test_admin_can_add_seats_and_regular_user_cannot PASSED [ 32%]
tests/test_bookings.py::test_book_tickets_success_decrements_seats_and_snapshots_price PASSED [ 35%]
tests/test_bookings.py::test_book_invalid_ticket_counts_and_overbooking_rejected PASSED [ 39%]
tests/test_bookings.py::test_cannot_book_past_event PASSED               [ 42%]
tests/test_bookings.py::test_get_my_bookings_only_returns_logged_in_users_bookings PASSED [ 46%]
tests/test_bookings.py::test_cancel_booking_restores_seats_and_blocks_double_cancel PASSED [ 50%]
tests/test_bookings.py::test_only_booking_owner_can_cancel_and_not_after_event_starts PASSED [ 53%]
tests/test_bookings.py::test_concurrent_bookings_cannot_oversell_seats PASSED [ 57%]
tests/test_bookings.py::test_concurrent_cancellations_restore_seats_only_once PASSED [ 60%]
tests/test_events.py::test_unauthenticated_access_to_events_rejected PASSED [ 64%]
tests/test_events.py::test_admin_can_create_event PASSED                 [ 67%]
tests/test_events.py::test_regular_user_cannot_create_event PASSED       [ 71%]
tests/test_events.py::test_duplicate_event_code_on_create_rejected PASSED [ 75%]
tests/test_events.py::test_get_events_returns_only_upcoming_events PASSED [ 78%]
tests/test_events.py::test_admin_can_update_event_and_duplicate_code_rejected PASSED [ 82%]
tests/test_events.py::test_admin_can_delete_event PASSED                 [ 85%]
tests/test_events.py::test_search_events_with_filters PASSED             [ 89%]
tests/test_events.py::test_create_and_update_event_rejects_whitespace_only_fields PASSED [ 92%]
tests/test_events.py::test_update_event_rejects_explicit_null_values PASSED [ 96%]
tests/test_events.py::test_search_events_invalid_ranges_rejected PASSED  [100%]

======================== 28 passed, 1 warning in 17.38s ========================
```

### Frontend Production Build (`npm run build`)

Executed from `frontend/` using `npm run build`:

```text
vite v8.4.2 building client environment for production...
✓ 2219 modules transformed.
dist/index.html                   0.46 kB │ gzip:  0.31 kB
dist/assets/index-CC3lvUKD.css   26.48 kB │ gzip:  5.61 kB
dist/assets/index-DWtZATkH.js   259.79 kB │ gzip: 78.30 kB
✓ built in 251ms
```

---

## My AI Usage

### Tools Used
- **Gemini (via Google Antigravity)** for interactive architecture planning, Red-Green-Refactor TDD test authoring, backend/frontend implementation, code review, and bug hardening.

### How AI Was Used
1. **Project Scaffolding & Layered Design**: Used AI to scaffold the FastAPI router/service/repository/model separation, SQLite/PostgreSQL database configuration, and Vite + React + Tailwind CSS v4 frontend setup.
2. **TDD Workflow (Red-Green-Refactor)**:
   - Wrote failing tests first (`test(auth)`, `test(events)`, `test(bookings)`, `test(backend)`) before implementing or fixing functionality.
   - Implemented endpoints and validation to turn Red tests Green, followed by targeted refactoring commits (`refactor(auth)` extracting `security.py`, `refactor(backend)` centralizing `time_utils.py` and service validation guards).
3. **Frontend Implementation**: Used AI to generate the `AuthContext`, `fetch` API wrapper, responsive `Navbar`, `EventsPage` filter controls, `BookModal`, `MyBookingsPage`, and `AdminPage`.
4. **Code Review & Edge-Case Hardening**: Asked AI to audit the completed codebase for defects, uncovering and fixing concrete issues via TDD:
   - Concurrent seat overbooking and double-cancellation race conditions (resolved with atomic conditional SQL updates and DB `CHECK` constraints).
   - Explicit `null` fields in `PUT /api/events/{id}` causing SQLite `IntegrityError` 500s, whitespace-only strings bypassing `min_length=1`, multi-byte UTF-8 passwords exceeding bcrypt's 72-byte limit, and `UserResponse.created_at` UTC serialization.
   - Frontend token expiry handling (`401` interception and client-side JWT `exp` check), `BookModal` ticket input editing, search range validation, and timer cleanup.

### Reflection on Impact
AI significantly accelerated boilerplate creation (Pydantic schemas, repository CRUD, and Tailwind UI layout) and served as a strong second pair of eyes for subtle concurrency and validation edge cases. Maintaining a strict TDD discipline ensured that every AI-assisted implementation was verified against failing tests first rather than accepted blindly, keeping the codebase clean, modular, and easy to reason about.
