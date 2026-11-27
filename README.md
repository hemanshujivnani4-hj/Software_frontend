# CollegeTech Fest Management System (CTFMS)

A full-stack web application for managing a multi-day college technical festival — featuring event discovery, solo and team registrations, unique `CTFMS-XXXXXX` digital passes with QR codes, gate check-ins, live announcements, leaderboards, and a role-protected Organizer/Admin Operations Console.

## Tech Stack

- **Backend**: Node.js (`>=22`, built-in `node:http`, `node:sqlite`, `node:crypto`) — zero external runtime dependencies
- **Database**: SQLite with `PRAGMA foreign_keys = ON` and WAL mode
- **Frontend**: Responsive Single Page Application (HTML5, CSS3, modular ES Modules, deterministic SVG QR generator, print-ready pass layout)
- **Tests**: Node.js built-in test runner (`node --test`) with full HTTP API integration tests

## Project Structure

```text
├── backend/
│   └── src/
│       ├── app.js                  # HTTP router, error handling & static SPA server
│       ├── auth.js                 # scrypt password hashing & HMAC-SHA256 bearer tokens
│       ├── config.js               # Environment configuration
│       ├── db.js                   # SQLite schema & foreign key constraints
│       ├── http.js                 # JSON parsing & HttpError helpers
│       ├── seed.js                 # Idempotent realistic fest seed data
│       ├── server.js               # Server bootstrapper
│       └── routes/
│           ├── auth.js             # /api/auth/*
│           ├── events.js           # /api/events/*
│           ├── registrations.js    # /api/registrations/*
│           └── community.js        # /api/schedule, announcements, results, overview, stats
├── frontend/
│   ├── index.html                  # SPA shell
│   ├── styles.css                  # Responsive UI + @media print pass stylesheet
│   └── js/
│       ├── api.js                  # Fetch client + token persistence
│       ├── app.js                  # Application state & navigation
│       ├── modals.js               # Auth, Event Detail, Registration, Print Pass, Event CRUD modals
│       ├── qr.js                   # Deterministic QR-style matrix SVG generator
│       └── views/
│           ├── explore.js          # Hero stats, filters, event cards, capacity bars
│           ├── schedule.js         # Day-by-day timeline & official announcements feed
│           ├── passes.js           # Digital passes, QR codes, print & cancel actions
│           ├── leaderboard.js      # Event podium standings (1st/2nd/3rd)
│           └── console.js          # Role-protected analytics, gate check-in, CRUD, publishing
├── tests/
│   └── api.test.js                 # Automated end-to-end API integration tests
└── package.json
```

## Setup & Running

### Prerequisites
- Node.js **v22+** (tested on Node v26.10.0)

### 1. Start the Application
```bash
npm start
```
The server automatically initializes the SQLite database at `backend/data/ctfms.sqlite`, seeds realistic TechFest data on first boot, and serves both the API and SPA at:
- `http://localhost:3000`

Optional environment variables:
- `PORT` (default `3000`)
- `DB_PATH` (default `backend/data/ctfms.sqlite`)
- `TOKEN_SECRET` (HMAC signing secret)

To reset and re-seed the database manually:
```bash
node backend/src/seed.js --force
```

### 2. Run Automated Tests
```bash
npm test
```

## Demo Login Credentials

You can use the **1-click Demo Login** buttons inside the Sign In modal, or sign in manually with:

| Role | Email | Password |
| :--- | :--- | :--- |
| **Student** | `student@ctfms.edu` | `DemoPass123!` |
| **Organizer** | `organizer@ctfms.edu` | `DemoPass123!` |
| **Admin** | `admin@ctfms.edu` | `DemoPass123!` |

## REST API Summary

### Authentication
- `POST /api/auth/register` — Register a student account (`201`)
- `POST /api/auth/login` — Authenticate and receive a bearer token (`200`)
- `GET /api/auth/me` — Get current authenticated user profile (`200`)

### Events
- `GET /api/events` — List events with optional `category`, `day`, `status`, `search` filters
- `GET /api/events/:id` — Get single event details and live seat counts
- `POST /api/events` — Create an event *(Organizer / Admin)*
- `PUT /api/events/:id` — Update an event *(Organizer / Admin)*
- `DELETE /api/events/:id` — Delete an event *(Organizer / Admin)*

### Registrations & Gate Check-In
- `GET /api/registrations/my` — List current user's passes
- `GET /api/registrations` — List/filter all registrations *(Organizer / Admin)*
- `POST /api/registrations` — Register solo or as a team (enforces `open` status, capacity, duplicate check, and team size bounds)
- `POST /api/registrations/checkin-by-code` — Verify & check in by `CTFMS-XXXXXX` pass code *(Organizer / Admin)*
- `PATCH /api/registrations/:id/checkin` — Toggle/update gate check-in state *(Organizer / Admin)*
- `DELETE /api/registrations/:id` — Cancel own pass (student) or remove registration (organizer/admin)

### Schedule, Announcements, Results & Analytics
- `GET /api/schedule` — Day-grouped fest timeline
- `GET /api/announcements`, `POST /api/announcements`, `DELETE /api/announcements/:id`
- `GET /api/results`, `POST /api/results`, `DELETE /api/results/:id`
- `GET /api/overview` — Public fest summary metrics
- `GET /api/stats` — Detailed organizer/admin analytics (events, registrations, check-in rate, confirmed revenue)
