# ClassFlow — Prototype Implementation Blueprint (Version 2.0)

**Historical blueprint, prepared 2026-11-29.** This records an earlier implementation plan and baseline, not the final hosted state. For current architecture and execution evidence, use README.md, ARCHITECTURE.md, UML.md and TEST_STRATEGY.md. Read [`IDEAL_SYSTEM_DESIGN.md`](IDEAL_SYSTEM_DESIGN.md) for the intended full production system and its constraints. This document describes what our **current repository and one-class Supabase prototype** actually implement or plan to implement, without claiming full production readiness.

## 1. Baseline confirmed from code

- `client/` React + TypeScript + Vite, Supabase browser client, lecturer/student sign-in; existing session cards, attendance, feedback, polls.
- `server/headcount_api.py`: localhost-only FastAPI with YOLO head detection; lecturer photo/manual correction is currently **browser-only** with CSV; no DB count synchronisation.
- `server/gemini_summary_api.py`, `gemini_homework_api.py`: local Gemini adapters; user-reported real trials have been documented; the API has no server-side user authentication, MUST NOT be exposed to the public.
- `db/proposed_features.sql` deployed previously by user; Supabase RLS/constraints acceptance 18/18 PASS under SQL role simulation. New migration requires separate, explicit apply and tests.
- `profiles` has no human-readable names; lecturer attendance CSV currently contains UUIDs.
- Existing attendance inserts are direct from React, which bypasses any future check-in cap if not replaced.

## 2. Demo feature contract

| Feature | Concrete implementation | External dependency | Completion gate |
|---|---|---|---|
| Login, session selection | Supabase Auth + existing page + lecturer create session | Supabase | laptop and phone authenticated test |
| QR link | Lecturer generates/rotates DB-backed QR token; in-client QR SVG and copy link | Supabase RPC | scan from Android camera |
| GPS gate | Student requests geolocation on **HTTPS** UI; supplies lat/lon/accuracy to RPC; error alternative | browser permission + Supabase | real phone trial and denied-permission path |
| Capacity | Lecturer enters confirmed YOLO/manual count, teacher location, radius; durable gate, remaining slots; changing cap supported | Postgres gate table | no oversubscription under concurrent RPC calls |
| Corrections | Student cancels own open-session registration or requests correction; lecturer audits fixes | Postgres RPC/tables | actions persisted and logged |
| Report | Join attendance to authorized profile `display_name`; download sanitized CSV | Supabase RLS | CSV checks and student name |
| Feedback and polls | Existing browser flows, RLS and constraints | Supabase | maintain regressions |
| YOLO | Upload photo and boxes, lecturer-confirmed count → **Save count to session gate** | local Python | permitted sample, save/reload gate |
| Lecture summaries | Lecturer-side Gemini upload and human review | localhost Python + Gemini | bounded real test already performed |
| Homework reviews | Lecturer-side Gemini rubric and two source files, human review | localhost Python + Gemini | bounded real test already performed |

## 3. Demo choices and their rationale

1. **One-class authorization:** reuse existing lecturer/student role and session tables. A production multi-course system requires ownership/enrollment and a scoped RLS migration; state that explicitly.
2. **Supabase RPC authoritative check-in:** do not send `student_id` or capacity decisions from the browser. Database row lock + transaction guarantees no more than `cap` rows even with concurrency, and preserves identity.
3. **QR token:** random UUID issued by database; lecturer-only view of token; QR contains `https://your-public-web-app/?join=<token>` (production) or a local URL for link-only smoke tests. API validates token and expiration; no personally identifying data in QR.
4. **GPS:** student explicitly opts in when pressing `Check in using GPS`. Require a secure browsing context and configured target venue. Default radius 200m and maximum reported accuracy 200m (configurable by lecturer for indoor conditions). No student raw GPS coordinates persisted. Unreliable GPS routes to a lecturer adjustment rather than secretly bypassing it.
5. **Capacity:** lecturer must approve detected count or enter a manual count. Gate is **not** automatically set from YOLO. Lower cap below actual active check-ins is allowed and visibly marked over capacity; further automatic additions blocked. Manual lecturer changes require reason/audit.
6. **Corrections:** student may withdraw registration while the session is open; may submit a request for correction. Lecturer may add/remove attendance with reason using protected RPC; no direct user table mutations.
7. **AI:** local-only until backend authentication is added; accessible on laptop; publicly hosted student frontend must not expose broken AI buttons. This is a disclosed demo boundary, not a statement that production is local-only.
8. **Student name:** update only `profiles.display_name` via column-limited grant; lecturer can read names for attendance CSV, student cannot read peer profiles.

## 4. Screen-by-screen UI acceptance

**Student 360px:**
- Login screen with focusable fields and status text.
- QR opens `/?join=<token>`, retains token through login, selects correct session.
- Session page: course title/status, attendance status, GPS explanation, check-in button, remaining capacity, cancellation and correction request; feedback and live poll below. No raw coordinates displayed/persisted.
- Error cases: HTTP/no HTTPS, location denied, inaccurate, outside radius, QR expired, cap full, already present and session closed. One clear next action per error.

**Lecturer desktop:**
- Session cards and create-session form.
- Session controls: Open/Close, live registered count, confirmed cap, remaining count, explicit over-capacity warning.
- Photo panel: upload YOLO image, raw estimate, corrected count, *Save approved count to attendance gate*.
- QR/GPS panel: capture lecturer's current venue location by consent or input valid coordinates, radius/accuracy, save gate, rotate QR, show full-size QR and copy link.
- Attendance report: names/IDs/timestamps/method, search/filter or lightweight list, download CSV, correction actions and requests with reasons. Existing feedback/polls unchanged.
- AI panels remain lecturer-only and clearly labelled local demonstration where appropriate.

## 5. Proposed demo tables/functions

- `attendance_gates`: PK `session_id`, `confirmed_count`, `raw_detected_count`, `latitude`, `longitude`, `radius_m`, `max_accuracy_m`, secret `qr_token uuid`, `qr_expires_at`, last editor/time.
- `attendance_audit_events`: append-only actor/action/target/reason/timestamp and capacity values.
- `attendance_correction_requests`: unique pending request per student/session, lecturer review; RLS self/lecturer.
- `profiles.display_name`: safe human-readable report field.
- RPC: `classflow_set_attendance_gate`, `classflow_rotate_attendance_qr`, `classflow_check_in_qr`, `classflow_cancel_my_checkin`, `classflow_lecturer_correct_checkin`, `classflow_student_request_correction`, `classflow_lecturer_resolve_correction`, `classflow_get_qr_session`.
- **Migration must remove** legacy `attendance_insert_student` policy and direct authenticated insert permissions: an old direct POST cannot bypass GPS and cap.
- Existing one-class policies not automatically modified into multi-course production policies; document restrictions in SOW.

## 6. Backend trust, validation and tests

- All RPCs use caller role checks based on `auth.uid()` and profile; security-definer functions set a locked-down `search_path` and schema-qualified objects.
- Gate row lock must cover check-in, cancellation, lecturer adjustments, and cap edits.
- Unit tests: distance and location validation, QR parsing, CSV formula neutralization.
- SQL acceptance: direct attendance INSERT denied, valid/invalid QR, accuracy, out-of-range, full cap, race on final place, cancel frees slot, cap changes/audit, lecturer change, student peer privacy, correction requests.
- Browser acceptance: actual Android on HTTPS (not just device emulator), disabled geolocation, expired QR, student/lecturer account, correct attendance export.
- Re-run existing Python API mocks, React build/lint and Java fixture CI; update test plan and evidence with actual statuses only.

## 7. Demo/network setup and privacy

- For developer desktop, `npm run dev` on Vite and `uvicorn` on loopback only; Vite proxies model endpoints. This is NOT a production backend.
- For mobile GPS, deploy only the **static frontend** to HTTPS (Vercel or equivalent) using public `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`; call secured attendance RPC directly. Local YOLO/Gemini on a lecturer laptop can save gate values to the same Supabase DB; public site hides local-only AI controls.
- Use approved/synthetic photo/video/homework and test accounts, not private university student media; no real secrets in repository.
- Alternative local HTTPS with trusted development certificate is technically possible but requires device certificate trust setup and is less reproducible than static HTTPS hosting.

## 8. Delivery checklist

Before marking 'complete': DB migration actually applied and verified, all legacy direct inserts blocked, QR shown/scanned, GPS accepted/rejected on physical HTTPS phone, one-to-one attendance+cap reconciliation, logged corrections, CSV with names, role tests, AI trial evidence, user-facing README, SRS/UML/SoW aligned, 10-minute rehearsal, instructor form confirmation. Do not infer PASS from a prepared migration or passing CI alone.