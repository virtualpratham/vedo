# Vedo Records — PRD

## Original problem statement
Client "Vedo Records" (owner: virtualpratham@gmail.com) runs 3 recording studios. Artists apply online for recording/mixing/mastering, staff/engineers deliver the work, and the owner sees & controls everything from one dashboard. Inspired by the Audife WordPress theme (dark cinematic aesthetic).

## Personas
- **Owner** (virtualpratham@gmail.com — auto-role on first sign-in): full control — all projects, revenue, artists, staff, studios.
- **Studio staff / engineer**: sees & works on assigned projects, uploads deliverables, chats with the artist.
- **Artist / client**: applies for projects, pays 50% upfront + 50% before delivery, previews (but cannot download) deliverables until final payment.

## Architecture
- FastAPI backend, MongoDB, React 19 (CRA + craco), TailwindCSS, shadcn/ui, react-query, framer-motion, Phosphor Icons, react-fast-marquee.
- Auth: Emergent-managed Google OAuth (session token in httpOnly cookie).
- Payments: Razorpay (test placeholders in .env — owner must provide real keys to enable checkout).
- File storage: Emergent object storage for WAV uploads; streamed back via signed backend endpoint; artists get `Content-Disposition: inline` + `X-Preview-Only: true` header until full payment.

## Implemented (2026-02)
- Public landing page: hero, marquee, services, 3-studio showcase, CTA.
- Google OAuth login + role-based dashboards (artist / staff / owner).
- Project application flow (title, genre, service, studio, session date, quote, reference, notes).
- Project detail: status timeline (8 steps), payment card (50/50), deliverable upload/preview, threaded messaging, status update, staff assignment.
- Owner tools: stats (revenue, artists, staff, projects), user role management, all-projects table.
- Razorpay 50/50 split (initial + final) — verify + auto-progress project status to `in_progress` / `delivered`.
- Object-storage-backed audio player with preview-only lock (no download until final payment).

## Backlog / next tasks
- P0: Owner to add real `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` in backend/.env to enable live payments.
- P1: Session scheduling calendar per studio (currently free-text date).
- P1: Email notifications (Resend) — application received, deliverable ready, payment received.
- P1: Studio manager CRUD UI (list already backed by /api/studios; create endpoint exists — needs UI).
- P2: Audio waveform visualisation and multi-file deliverables per project.
- P2: Invoice PDF export and GST-friendly invoicing.
- P2: Public portfolio / testimonials management.
