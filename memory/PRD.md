# Vedo Records — PRD

## Original problem statement
Client "Vedo Records" (owner: virtualpratham@gmail.com) runs 3 recording studios in Varanasi, Patna, Delhi. Artists apply online for recording/mixing/mastering, staff/engineers deliver the work, and the owner sees & controls everything from one dashboard.

## Personas & routes
- **Owner** (virtualpratham@gmail.com — auto-role on first sign-in) → `/admin`
- **Studio staff** (assigned to one studio) → `/studio`
- **Artist / client** → `/dashboard`

## Architecture
- FastAPI + MongoDB, React 19 (CRA), TailwindCSS, shadcn/ui, react-query, Phosphor Icons, wavesurfer.js, react-day-picker.
- Auth: Emergent-managed Google OAuth (httpOnly cookie).
- **Payments: Manual UPI only** — client pays to `UPI_ID` env value (currently `viveksharmaofficial6@oksbi`), submits UTR from any project detail page; owner or the assigned studio staff confirms/rejects via a Pending UPI Confirmations panel. Auto-transitions project status on confirm.
- **Service catalogue: 6 services** — Recording, Mixing, Mastering, Full Production, Lyrics, Composition. **Owner controls per-studio rates** for every service from `/admin/studios → Rates`. Rates stored in `studios.service_rates` (map of service_id → paise-int-INR). Public Studio Detail + Apply form both read live rates from the selected studio.
- File storage: Emergent object storage — WAV; artists stream (no download) until fully paid.
- Emails: Emergent-managed Resend (`EMERGENT_EMAIL_KEY`).

## Implemented modules (in build order)
1. **MVP + Split Admin** — landing, Google auth, role routing, apply→pay→deliver flow, admin console with Overview / Projects / Artists / Staff / Studios / Payments.
2. **Studio-scoped staff access** — one studio login per studio; owner pre-provisions staff with `studio_id`.
3. **Portfolio / Work** — public "Work" section on landing + `/admin/work` for CRUD.
4. **Prospects** — public lead capture form on landing + `/admin/prospects` inbox.
5. **Studio detail + Slot management** — public `/studios/{id}` with services & availability; SlotManager (owner + that studio's staff) embedded in `/admin/studios` and `/studio`.
6. **Landing enhancements** — "How it works" 5-step, Stats block, two-column Contact + lead form.
7. **P2 — Book slot · Waveform · Invoice PDF** — artist "Book" button on studio detail pre-fills Apply with slot; wavesurfer.js audio player; reportlab-generated branded invoice PDF per paid phase.
8. **P1 — Resend emails · shadcn Calendar · Studio CRUD** — 4 fire-and-forget email triggers; Popover+Calendar on `/apply`; owner Edit + Delete-with-cascade on `/admin/studios`.
9. **Manual UPI payments (2026-02)** — Razorpay entirely removed. Endpoints: `GET /payments/config`, `POST /payments/{id}/submit`, `GET /projects/{id}/payments`, `GET /payments/pending`, `PATCH /payments/{order_id}/confirm`, `DELETE /payments/{order_id}`. UI: artist UPI card + reusable `PendingPaymentsPanel` in owner + staff dashboards.
10. **Lyrics + Composition services (2026-02)** — added as two new services across Landing, Apply, StudioDetail, StudioDashboard walk-in dropdown.
11. **Owner-controlled per-studio service rates (2026-02)** —
    - Backend: `studios.service_rates` (map of 6 service ids → INR). `seed_studios` back-fills existing docs. `PATCH /api/studios/{id}` accepts an optional `service_rates` dict (owner only, validated). `GET` responses always merge in defaults for any missing keys via `with_default_rates`.
    - Frontend: `/admin/studios` shows a "Rates" toggle per studio → inline `RateEditor` with the 6 services and a Save button.
    - `StudioDetail.jsx` renders `studio.service_rates[serviceId]` instead of hardcoded prices.
    - `Apply.jsx` shows lowest-across-studios "from" price until a studio is picked, then locks to that studio's exact rate and auto-fills `quoted_amount`.

## Tests
- Manual UPI + per-studio rates verified end-to-end via curl + Playwright screenshots.
- Owner-only rate patch enforced (artist gets HTTP 403).

## Backlog
- P2: Multi-file deliverables per project.
- P2: Pytest-xdist race cleanup in TestProjectsStudioScoped / TestMessagesStudioScoped.
- P2: Auto-detect duplicate UTRs and warn owner on confirm.
- P2: UPI QR code image next to the copy chip on the payment card.
