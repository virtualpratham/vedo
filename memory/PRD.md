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
- Payments: Razorpay 50/50 (placeholder keys — owner adds real keys to enable checkout).
- File storage: Emergent object storage — WAV; artists stream (no download) until fully paid.
- Emails: Emergent-managed Resend (`EMERGENT_EMAIL_KEY`).

## Implemented modules (in build order)
1. **MVP + Split Admin** — landing, Google auth, role routing, apply→pay→deliver flow, admin console with Overview / Projects / Artists / Staff / Studios / Payments.
2. **Studio-scoped staff access** — one studio login per studio; owner pre-provisions staff with `studio_id`. Access enforced by `can_access_project` helper.
3. **Portfolio / Work** — public "Work" section on landing + `/admin/work` for CRUD.
4. **Prospects** — public lead capture form on landing + `/admin/prospects` inbox.
5. **Studio detail + Slot management** — public `/studios/{id}` with services & availability; SlotManager (owner + that studio's staff) embedded in `/admin/studios` and `/studio`.
6. **Landing enhancements** — "How it works" 5-step, Stats block, two-column Contact + lead form.
7. **P2 — Book slot · Waveform · Invoice PDF** — artist "Book" button on studio detail pre-fills Apply with slot; wavesurfer.js audio player with async-safe error handling; reportlab-generated branded invoice PDF per paid phase.
8. **P1 — Resend emails · shadcn Calendar · Studio CRUD** — 4 fire-and-forget email triggers (staff invite, application received, deliverable ready, payment received); Popover+Calendar on `/apply`; owner Edit + Delete-with-cascade on `/admin/studios`.

## Tests
- ~100 backend tests across the suite (sequential 100%). Pre-existing xdist race in a couple of studio-scoped tests flagged in backlog.
- Frontend 100% verified via testing_agent across all iterations.

## Backlog
- P0: Owner to add real `RAZORPAY_KEY_ID` + `SECRET` to enable live payments.
- P2: Multi-file deliverables per project.
- P2: Pytest-xdist race cleanup in TestProjectsStudioScoped / TestMessagesStudioScoped.
