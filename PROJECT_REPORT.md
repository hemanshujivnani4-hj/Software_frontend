# CollegeTech Fest Management System (CTFMS) — Project Report

## 1. Executive Summary
The **CollegeTech Fest Management System (CTFMS)** is a full-stack web application designed to manage a multi-day college technical festival. It provides a unified portal for students, event organizers, and administrators to discover events, manage solo and team registrations, issue and verify `CTFMS-XXXXXX` digital passes, broadcast announcements, publish leaderboards, and monitor live festival analytics.

- **Runtime & Stack**: Node.js (`>=22`, zero external runtime dependencies), SQLite (`node:sqlite` with foreign keys enabled), HTML5/CSS3/ES Modules SPA.
- **Repository**: [SOFTWARE-FRONTEND-](https://github.com/hemanshujivnani4-hj/SOFTWARE-FRONTEND-) (`main` branch, commit `bda85c8`).

---

## 2. System Architecture

```mermaid
flowchart LR
    Client["Responsive SPA (frontend/)"] -->|REST + Bearer Token| Router["HTTP Router & Static Server (backend/src/app.js)"]
    Router --> Auth["Auth & RBAC (auth.js)"]
    Router --> Routes["Modular Route Handlers (routes/*.js)"]
    Routes --> DB["SQLite Database (db.js / ctfms.sqlite)"]
```

### Directory Structure
- `backend/src/` — Modular REST API, SQLite schema, authentication, and seed script
- `frontend/` — Single Page Application (`index.html`, `styles.css`, `js/views/*`, `js/modals.js`, `js/qr.js`)
- `tests/` — Automated API integration test suite (`tests/api.test.js`)

---

## 3. Database Design
The relational SQLite database enforces referential integrity (`PRAGMA foreign_keys = ON`) and uses WAL mode for concurrent reads/writes.

| Table | Purpose | Key Constraints |
| :--- | :--- | :--- |
| `users` | Stores students, organizers, and admins | Unique `email`, `role IN ('student','organizer','admin')`, salted `scrypt` `password_hash` |
| `events` | Multi-day fest events & capacity rules | `day_number >= 1`, `capacity >= 1`, `fee >= 0`, `status IN ('open','closed','completed','draft')` |
| `registrations` | Solo/team registrations & digital passes | Unique `pass_code` (`CTFMS-XXXXXX`), `UNIQUE(event_id, user_id)`, `ON DELETE CASCADE` |
| `announcements` | Priority-badged fest updates | `priority IN ('info','important','urgent')`, FK to `users(id)` |
| `results` | Event podium standings (1st, 2nd, 3rd) | `position IN (1,2,3)`, `UNIQUE(event_id, position)`, `ON DELETE CASCADE` |

---

## 4. Security & Role-Based Access Control (RBAC)
- **Password Hashing**: `crypto.scryptSync` with a per-user 16-byte random salt and `crypto.timingSafeEqual` verification.
- **Session Tokens**: HMAC-SHA256 signed bearer tokens (`header.payload.signature`) with expiration.
- **Roles**:
  - **Student**: Sign up, sign in, browse/filter events, register solo or as a team, view/print/cancel digital passes, view schedule, announcements, and leaderboard.
  - **Organizer**: All student permissions + create/edit/delete events, verify passes at the gate, manage attendees, broadcast announcements, and publish winners.
  - **Admin**: Full access across all events, registrations, analytics, announcements, and results.

---

## 5. REST API Summary
- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Events**: `GET /api/events` (filters: `category`, `day`, `status`, `search`), `GET /api/events/:id`, `POST /api/events`, `PUT /api/events/:id`, `DELETE /api/events/:id`
- **Registrations & Gate Check-In**: `GET /api/registrations/my`, `GET /api/registrations`, `POST /api/registrations` (transactional capacity, duplicate, open-status, and team-size enforcement), `POST /api/registrations/checkin-by-code`, `PATCH /api/registrations/:id/checkin`, `DELETE /api/registrations/:id`
- **Schedule, Feed, Results & Analytics**: `GET /api/schedule`, `GET/POST/DELETE /api/announcements`, `GET/POST/DELETE /api/results`, `GET /api/overview`, `GET /api/stats`

---

## 6. Frontend SPA Views
1. **Explore Events**: Hero section with live overview stats, keyword search, day/status dropdowns, category filter pills, seat-capacity progress bars, event detail modal, and solo/team registration modal.
2. **Schedule & Feed**: Day-by-day timeline grouped by fest days alongside a priority-badged announcements feed.
3. **My Passes**: Digital pass cards with `CTFMS-XXXXXX` codes, deterministic SVG QR-style matrices, check-in status, team roster, print-ready ticket modal (`@media print`), and cancellation.
4. **Leaderboard**: Event-grouped 1st/2nd/3rd podium standings with scores and prize notes.
5. **Organizer / Admin Console**: Live analytics cards (events, registrations, check-in rate, confirmed entry fees), quick gate check-in by pass code, searchable attendee table, event CRUD modal, announcement broadcaster, and winner publisher.
6. **1-Click Demo Logins**: Built into the Sign In modal for Student (`student@ctfms.edu`), Organizer (`organizer@ctfms.edu`), and Admin (`admin@ctfms.edu`) with password `DemoPass123!`.

---

## 7. Verification & Test Results
- **Automated Integration Tests** (`npm test`): **7 / 7 suites passed** (`tests/api.test.js`), verifying SPA static asset serving, authentication, RBAC restrictions, event CRUD & filtering, registration capacity/duplicate/team-size/open-status rules, gate check-ins, announcements, results, and live analytics.
- **Frontend Syntax Validation**: `node --check` passed on all 9 frontend ES module files.
- **Database Seeding**: `node backend/src/seed.js --force` populated `backend/data/ctfms.sqlite` with 5 users, 9 events, 7 registrations, 3 announcements, and 3 podium results.
