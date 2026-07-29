# Vedo Records — PRD

## Original problem statement
Client "Vedo Records" (owner: virtualpratham@gmail.com) runs 3 recording studios. Artists apply online for recording/mixing/mastering, staff/engineers deliver the work, and the owner sees & controls everything from one dashboard. Inspired by the Audife WordPress theme (dark cinematic aesthetic).

## Personas
- **Owner** (virtualpratham@gmail.com — auto-role on first sign-in) → routed to `/admin`
- **Staff / engineer** → routed to `/studio`
- **Artist / client** → routed to `/dashboard`

## Architecture
- FastAPI backend, MongoDB, React 19 (CRA + craco), TailwindCSS, shadcn/ui, react-query, Phosphor Icons, react-fast-marquee.
- Auth: Emergent-managed Google OAuth (session token in httpOnly cookie). Role-based routing on both client and server.
- Payments: Razorpay (placeholder keys — owner must provide real keys to enable checkout). 50% initial + 50% final.
- File storage: Emergent object storage; artists stream (no download) until fully paid.

## Implemented
### 2026-02-01 · Initial MVP
- Landing page (hero, marquee, services, 3-studio showcase, CTA)
- Google OAuth + role auto-assignment
- Unified `/dashboard` (role-adaptive)
- Application flow, project detail w/ 8-step timeline
- Deliverable upload + preview-only WAV stream
- Threaded messaging, Razorpay 50/50 checkout
- 100% backend test pass

### 2026-02-01 · Owner adds staff directly from admin
- New backend endpoint: `POST /api/staff` (owner) — pre-provisions a staff user with email + name + studio_id. When the invited engineer later signs in with Google using that email, they inherit the pre-set role & studio automatically.
- Duplicates handled: if the email already exists, the user is promoted to staff and studio_id is updated.
- Frontend: `/admin/staff` now has an **Add staff** button → inline form with name / email / studio dropdown → invite in one click.
- Invited users are visually marked with an "Invited" badge until they complete their first Google sign-in.
- Fixed a small race where studio/role dropdowns rendered stale before async studio list loaded — switched to controlled `value` prop.
- New concept: **one studio login per studio** (Studio A/B/C). Anyone from that studio can use it.
- `PATCH /api/users/{id}/studio` (owner-only) assigns a staff user to exactly one studio.
- `list_projects` / `get_project` / `deliverable` / `stream` / `messages` / `status update` all use single `can_access_project()` helper:
  - Owner → everything
  - Staff → **all projects in their studio** (via `studio_id` match)
  - Artist → own projects only
- Removed per-project `Assign staff` dropdown (no longer needed).
- Studio Console UI (`/studio`) now shows studio name & location in header ("Vedo Studio A · Varanasi"), and warns if not yet assigned.
- Admin `/admin/staff` now has a per-user "Studio" dropdown that instantly unlocks that studio's projects for the staff.

### Verified live
- Staff (Demo Engineer) assigned to Studio A → `GET /api/projects` returns exactly the 2 projects that came into Studio A (Midnight EP · Test Song). Studio B and C projects invisible. Owner still sees all 5.
- New backend: `GET /api/payments` (owner, with enrichment)
- New role-based routing:
  - `/admin` — Owner Console (sidebar layout)
    - Overview (5 stats + recent activity)
    - Projects (searchable + status filter)
    - Artists (search + role dropdown)
    - Staff (search + role dropdown)
    - Studios (list + add-studio form)
    - Payments (ledger + received/pending totals)
  - `/studio` — Staff dashboard (assignments only)
  - `/dashboard` — Artist dashboard (own projects)
- `Protected` component enforces role at route level; `RoleRedirect` on `/dashboard` sends owner→`/admin`, staff→`/studio`
- `AuthCallback` redirects by role after Google sign-in
- 20/20 backend + all frontend routing tests pass

## Backlog / next tasks
- P0: Owner to add real `RAZORPAY_KEY_ID` + `RAZORPAY_KEY_SECRET` to enable live payments.
- P1: Session scheduling calendar per studio (day/week view, avoid double-booking).
- P1: Email notifications via Resend — application received, deliverable ready, payment received.
- P1: Lead-capture form on landing → owner's "Prospects" tab (+ conversion boost).
- P2: Invoice PDF (GST-friendly) auto-generated on payment.
- P2: Waveform visualisation and multi-file deliverables per project.
- P2: Studio delete / edit UI (backend supports create only right now).
