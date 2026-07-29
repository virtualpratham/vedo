# Vedo Records — PRD

## Original problem statement
Client "Vedo Records" (owner: virtualpratham@gmail.com) runs 3 recording studios in Varanasi, Patna, Delhi. Artists apply online for recording/mixing/mastering, staff/engineers deliver the work, and the owner sees & controls everything from one dashboard.

## Personas & routes
- **Owner** (virtualpratham@gmail.com — auto-role on first sign-in) → `/admin`
- **Studio staff** (assigned to one studio) → `/studio`
- **Artist / client** → `/dashboard`

## Architecture
- FastAPI + MongoDB, React 19 (CRA), TailwindCSS, shadcn/ui, react-query, Phosphor Icons, react-fast-marquee.
- Auth: Emergent-managed Google OAuth (httpOnly cookie).
- Payments: Razorpay 50/50 (placeholder keys — owner adds real keys to enable checkout).
- File storage: Emergent object storage — WAV; artists stream (no download) until fully paid.

## Implemented (2026-02-01)
### MVP + Split Admin
- Landing (hero, marquee, services, 3-studio showcase, work portfolio, contact).
- Google OAuth + role-adaptive routing (`/admin`, `/studio`, `/dashboard`).
- Artist Apply flow with quote → 50% upfront + 50% before delivery via Razorpay.
- 8-step project workflow, threaded messaging, WAV upload + preview-only stream.
- `/admin` console: Overview stats · Projects (filter/search) · Artists · Staff · Studios · Work · Prospects · Payments.

### Studio-scoped access
- One studio login per studio. Staff assigned via `studio_id` sees all projects for that studio only.
- Owner can pre-provision staff (email + name + studio) — invited badge until they sign in with Google.
- Backend: `can_access_project` helper enforces access on all read/write endpoints.

### Portfolio / Work
- Public /work section on landing; owner manages via `/admin/work` (add + delete). `GET /api/portfolio` public, `POST/DELETE` owner-only.

### Prospects (Lead capture)
- Public inline form on landing (name/email/phone/message) → `POST /api/prospects` (no auth).
- `/admin/prospects` — mark contacted, delete, new/contacted split with counts.

### Studio detail + Slot management
- Public studio detail at `/studios/{studio_id}` — hero, description, services, availability.
- `SlotManager` shared component: `GET /api/studios/{id}/slots` public; `POST/PATCH/DELETE` allowed for owner OR staff whose `studio_id` matches. Status: available · booked · blocked.
- Slot manager embedded expandable per studio in `/admin/studios` and always visible in `/studio` dashboard.

### Landing enhancements
- "How it works" 5-step section (Apply → Pay 50% → We create → Preview → Delivered).
- Stats block (3 studios · 500+ sessions · 48h turnaround · 100% ownership).
- Two-column CTA + lead capture in Contact.

## Tests
- 72/72 backend pytest pass sequentially; 18 new tests (prospects/slots/studio detail) also pass under xdist.
- Frontend 100% across 7 iterations. Pre-existing xdist race in `TestProjectsStudioScoped` documented — not a production bug.

### 2026-02-01 · P2 features: Book slot · Waveform · Invoice PDF
- **Book this slot** — public studio detail page now shows a "Book" button on every `available` slot. Signed-in artists → `/apply?studio_id=…&slot_id=…&date=…&start=…&end=…` with a "Slot reserved for booking" banner and prefilled studio/date. Backend `POST /api/projects` accepts optional `slot_id`; verifies status=available and atomically marks the slot booked + links `project_id`.
- **Waveform visualisation** — new `WaveformPlayer` component (wavesurfer.js) replaces native audio in project detail. Custom red progress on white waveform, play/pause button, current/total time, download-prevention for artists until fully paid.
- **Invoice PDF** — new `GET /api/projects/{id}/invoice?phase=initial|final` returns a branded PDF (reportlab). Artists see "Invoice" download links on each paid phase card + a "Fully paid" block with both invoices. RBAC: artist owner, staff of studio, or owner only.
- P0: Owner to add real `RAZORPAY_KEY_ID`+`SECRET` to enable live payments.
- P1: Resend email invites for pre-provisioned staff (auto "you've been invited" email).
- P1: Automatic email notifications (application received, deliverable ready, payment received).
- P2: Artist-side "Book this slot" button on studio detail (currently slots are informational).
- P2: Waveform visualisation, invoice PDF, studio edit/delete UI, xdist race fix.
