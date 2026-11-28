# Risk Information Sheet — CollegeTech Fest Management System (CTFMS)

| Project Field | Details |
| :--- | :--- |
| **Project Title** | CollegeTech Fest Management System (CTFMS) |
| **Document Type** | Risk Information Sheet (RIS) |
| **Version** | 1.0 |
| **Prepared For** | Software Engineering & Project Management – Mini Project |
| **Repository** | https://github.com/hemanshujivnani4-hj/Software_frontend |

---

## Risk Register & Mitigation Matrix

| Risk ID | Risk Description | Category | Probability | Impact | Risk Score | Mitigation Strategy | Contingency Plan | Owner | Status |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **R-01** | **Seat Overbooking / Race Condition**: Concurrent students registering for the last available seat in a popular event (e.g., Hackathon, Esports) | Technical / Concurrency | Medium | High | High | Wrap capacity check, duplicate check, and pass insertion inside SQLite `BEGIN IMMEDIATE` transactions with `UNIQUE(event_id, user_id)` constraint. | Reject excess requests with HTTP `409 Conflict` and display real-time remaining seats on the UI. | Backend Lead | Mitigated |
| **R-02** | **Unauthorized Access / Privilege Escalation**: Students attempting to access Organizer/Admin endpoints (event CRUD, gate check-in, analytics, winner publishing) | Security | Medium | Critical | High | Enforce `role` checks via `requireRole(['organizer', 'admin'])` on all privileged routes; force `role = 'student'` on public `POST /api/auth/register`. | Return HTTP `403 Forbidden`, log unauthorized attempts, and rotate `TOKEN_SECRET` if token compromise is suspected. | Backend Lead | Mitigated |
| **R-03** | **Duplicate or Forged Gate Passes**: Attendees using invalid, duplicate, or already-checked-in `CTFMS-XXXXXX` pass codes at event gates | Operational / Security | Medium | High | High | Generate cryptographically random 6-character `CTFMS-XXXXXX` codes with DB `UNIQUE` constraint; validate against `POST /api/registrations/checkin-by-code`. | Return HTTP `409` with existing check-in timestamp if already scanned; allow Organizers to verify via attendee directory. | Organizer / Gate Ops | Mitigated |
| **R-04** | **SQLite Database Corruption or Accidental Data Loss**: Sudden process crash or disk write failure during peak fest registrations | Data / Infrastructure | Low | Critical | Medium | Enable SQLite WAL mode (`PRAGMA journal_mode = WAL`) and foreign key integrity (`PRAGMA foreign_keys = ON`); exclude runtime DB from Git via `.gitignore`. | Restore from periodic `.sqlite` backups or re-initialize baseline structure with `node backend/src/seed.js`. | System Admin | Monitored |
| **R-05** | **Network / Venue Wi-Fi Outage During Gate Check-In**: Slow or dropped internet at college auditoriums/quads delaying QR pass verification | Operational | Medium | Medium | Medium | Keep frontend lightweight (zero external CDN/framework bloat) and host API + SPA on local campus server (`localhost:3000` / LAN). | Use manual pass-code search in the Organizer Console attendee table or export attendee list before gate opening. | Event Coordinator | Planned |
| **R-06** | **Invalid Team Size or Closed Event Registration**: Users submitting undersized/oversized teams or registering for closed/completed events | Functional / Validation | High | Low | Medium | Enforce `status === 'open'` and `min_team_size <= members.length <= max_team_size` on both frontend registration modal and backend API. | Return clear HTTP `400 Bad Request` validation messages so users can correct team rosters immediately. | Full-Stack Lead | Mitigated |
| **R-07** | **Scope Creep & Schedule Slippage**: Adding extra features (e.g., live payment gateway, email SMTP) delaying mini-project delivery | Project Management | Medium | Medium | Medium | Lock core MVP scope (Auth, Events, Registrations, Passes, Schedule, Leaderboard, Console) and use zero-dependency Node.js built-ins. | Defer non-core integrations to Phase 2; maintain passing `npm test` suite for all core workflows. | Project Manager | Controlled |
