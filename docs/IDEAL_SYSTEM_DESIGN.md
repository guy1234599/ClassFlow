# ClassFlow — Ideal System Design (Target Architecture)

**Version:** 2.0 · 2026-11-29 · Design specification, NOT evidence of deployment.  
**Primary source:** Ariel University I2SE Ex2, *Vibe Coding & Deep Designing: Web-based Teaching Tool*.  
**Purpose:** Fully specify a realistic, implementable teaching system, including QR/GPS attendance and a reconciled photo-derived attendance cap. The separately documented demo is a bounded subset, not a production claim.

## 1. Scope and success

### Problem
Traditional teaching services scatter presence reporting, classroom feedback, live comprehension checks, lecture recordings, and homework feedback across tools. An instructor needs a classroom-first service; a student needs a fast mobile browser journey.

### Functional areas
1. **Attendance (highest priority):** easy check-in, anonymous image count with lecturer correction, QR invitation, proximity checks, duplicate prevention, finite quota, student/lecturer corrections, and a spreadsheet containing human-readable approved roster fields.
2. **Feedback:** text suggestions, timestamped, private to the student/lecturer, delivered in real-time with polling fallback.
3. **Polls:** lecturer creates and closes 2–6-choice questions, students vote once, counts reconcile with database.
4. **Lecture recording summaries:** consented media → Gemini multimedia analysis → evidence-linked summary → lecturer review/publish; supported failure/retry paths.
5. **Homework review and comparison:** permitted source submissions and rubric → Gemini analysis → code-supported findings for each submission and anonymized comparison → lecturer approval; never assert that the LLM compiled/executed code.

### Roles
- **Student:** authenticate, join sessions for their enrolled course, scan QR, choose whether to disclose current position, view own attendance, request a correction or cancel before a defined cutoff, send feedback, vote and view released AI outputs.
- **Lecturer:** own courses/sessions, set the lecture location and geofence, approve a YOLO+manual count, generate/rotate QR, review utilization and correction requests, manually reconcile registered attendance with audited reason, run polls, inspect feedback, approve AI drafts and export reports.
- **Course administrator (future deployable role):** manage course lecturer and enrollments, not automatically permitted to view student files without a need.
- **Services:** Supabase Auth, Postgres/RLS, secure application API, YOLO worker, Gemini provider, file storage, job queue.

### Out of scope
Physical-presence proof, face recognition, offline GPS verification, automatic authoritative grading, automatic plagiarism accusations, silent collection of location, university SSO/Moodle/Zoom integration unless authorized. QR and GPS are **fraud friction**, not tamper-proof identity or physical location evidence.

## 2. Deployment, trust boundaries and communication

```mermaid
flowchart TB
  Browser[Student/lecturer browser · HTTPS] -->|Auth / DB read / secure RPC| Supabase[Supabase Auth + Postgres/RLS]
  Browser -->|Authenticated API calls| API[Protected application backend · HTTPS]
  API -->|JWT verification and service authorization| Supabase
  API -->|Photo inference| YOLO[Isolated YOLO service/worker]
  API -->|Authorized media and rubric| Gemini[Google Gemini API]
  API -->|Temporary approved uploads| Storage[Private storage + retention policy]
  API -->|Background processing| Jobs[Queue + status + retries]
```

- The **React static bundle** can be served from any HTTPS web host; no localhost dependency or confidential token in it.
- **Attendance transactions** execute server-side in narrowly granted, role-checked Postgres RPC functions so lock+quota+one-user uniqueness are atomic. Never trust a client-side count or permission check.
- The Python/Gemini/YOLO API is **not the authority for attendance**. Its job is model inference. In production the API validates signed Supabase access tokens, course roles/ownership, file type/size, request frequency and audit IDs before any processing.
- Secrets (Gemini API key and service credentials) live only on the backend. No public deployment of the present unauthenticated FastAPI process.
- Demo: React and Python may run on a lecturer laptop, Supabase remains cloud-hosted. For GPS from a separate phone, the student-facing page must use HTTPS (geolocation is a secure-context API); a plain `http://192.168...` LAN demo does not meet that precondition. A deployed HTTPS student page can use the same Supabase RPCs while AI remains a separately demonstrated local prototype.
- External API URLs are configured per environment (`VITE_*` only for public browser config; no secrets).

## 3. QR / GPS / headcount attendance — precise domain rules

### Terms
- **Detected count:** raw YOLO image estimate, possibly inaccurate and NOT a list of individuals.
- **Confirmed count:** lecturer-reviewed integer; the only basis for the **check-in capacity** in the current product. If the photo includes lecturers, visitors or students absent from registration, instructor must explicitly adjust it. Store provenance and changes.
- **Quota:** maximum simultaneously active registrations for one session, including lecturer-entered records. `remaining=max(0,confirmed_count-active_count)`.
- **Registration:** `(session_id,student_id)` can occur at most once at a time; historical corrections/cancellations live in audit events.
- **QR token:** random, high entropy, per session, revocable/rotatable and time-limited. Scanning opens a URL; the normal phone camera can read it. It is not a personal identifier.
- **Geofence:** instructor-approved center latitude/longitude and maximum radius. Student browser obtains latitude, longitude and horizontal accuracy after explicit user consent. The server uses a distance calculation and rejects poor accuracy/out-of-range, but client-reported coordinates can be spoofed.

### Preconditions for auto-check-in
1. Real signed-in user, profile role `student`, enrolled in the session's course in the target system.
2. Session status `open`, QR enabled and not expired or rotated, matching token.
3. Confirmed cap exists and is positive. Total existing active registrations < cap.
4. GPS consent provided, browser secured via HTTPS, coordinates finite and in range, reported accuracy acceptable, within lecturer's configured geofence. No raw student GPS coordinates persisted.
5. No active registration already exists for that `(session, student)`. An existing record returns **already checked in**, not a second row.

### Atomicity / concurrency
A Postgres `SECURITY DEFINER` function with an explicit caller-role check obtains a row lock on the attendance gate, checks the live session, token, GPS and live count, inserts one record and returns the result **within the same transaction**. All registration paths, including manual lecturer actions, use the same locked gate. Unique constraints remain a second line of defense. Direct authenticated INSERT to `attendance_records` is revoked to prevent bypass.

### Corrections and status transitions
- Before open: lecturer may stage a photo count and GPS venue; no student check-in.
- Open: lecturer creates/rotates time-limited QR; GPS check-in begins after cap confirmed.
- **Student cancellation:** only the student's own active attendance during an open session; frees exactly one seat; audit preserves prior registration. A subsequent valid QR+GPS registration can restore it.
- **Student correction request:** self-submitted reason, pending/approved/rejected by lecturer. Students do not mutate another student's attendance.
- **Lecturer correction:** with nonempty reason, approve requests or add/remove an enrolled student manually; audited who, when, before/after and reason. If cap is full, lecturer first adjusts confirmed count; no silent bypass.
- **Cap changed upward:** more capacity immediately. **Cap lowered below current attendance:** keep existing registrations, mark `over_capacity`, block additions until reconciled; never silently delete records.
- **QR expiry/rotation:** previous token becomes unusable. Already confirmed attendance is unchanged.
- **Closed session:** automatic changes stop; only a privileged, audited lecturer correction policy can amend history after closure in target design.

### Privacy and accessibility
Ask geolocation once after explicit action; display clear purpose, distance and accuracy outcomes. Do not record or publish precise student coordinates. No location supplied means request manual lecturer check-in. Indoor GPS errors and disabled permissions are valid alternative paths. QR can also be opened as a normal link; do not require a special scanning app. Avoid presenting GPS as anti-spoofing security.

## 4. Logical data model

| Entity | Key fields | Constraints and ownership |
|---|---|---|
| `profiles` | id, role, display_name | One Auth ID; names visible to permitted lecturer, self-update name only |
| `courses` | id, title, owner_lecturer_id | Target multi-course scope; not fully present in single-class demo |
| `enrollments` | course_id, student_id, status | One membership per course; prerequisite for target check-in |
| `class_sessions` | id, course_id, title, starts_at, status, lecturer_id | Only lecturer/owner may modify |
| `attendance_gates` | session_id, confirmed_count, raw_detected_count, geo center, radius_m, max_accuracy_m, qr_token, expires_at, version | Lecturer read/write through protected methods; never expose location center/token to unauthorized clients |
| `attendance_records` | session_id, student_id, checked_in_at, method | Unique `(session_id,student_id)`, lecturer and own student read |
| `attendance_audit_events` | session_id, actor_id, student_id, operation, reason, before/after, at | Append-only trusted server actions |
| `attendance_correction_requests` | session_id, student_id, reason, status, resolved_by, resolved_at | Student own rows, lecturer course scope; history kept |
| `headcount_measurements` | session_id, model, raw_count, verified_count, confidence, at | Aggregate only; photo stored transiently with permission |
| `feedback_messages` | session_id, student_id, content, created_at | Student own, course lecturer view |
| `polls`, `poll_options`, `poll_votes` | session linkage, status, choices, unique vote | Course-authorized lecturer lifecycle; one vote per student |
| `media_jobs`, `summary_drafts` | file_id, owner, status, evidence, generated text, approval | Private, time-limited, controlled retention |
| `homework_submissions`, `review_drafts` | course, rubric, permitted sources, review, approval | Course-scoped; access limited by role and student identity |

**Current demo** already has the session/feedback/poll/attendance tables. Its migration adds `attendance_gates`, audit, correction requests and a `display_name` to existing profiles. The demo still has one-class role policies; target production must introduce explicit course ownership and enrollment before using this as a multi-course product.

## 5. Service boundaries and API contracts

| Operation | Client request | Response / invariant | Execution |
|---|---|---|---|
| `getAttendanceGate` | session ID (lecturer) | cap, QR token+expiry, location config, count | protected DB read |
| `saveAttendanceGate` | session, cap, optional raw count, center, radius, reason | new gate/version, audit event | role-checking RPC |
| `rotateAttendanceQr` | session ID | fresh random token, new expiry | role-checking RPC |
| `qrCheckIn` | QR token, lat, lng, accuracy | confirmed / already / capacity_full / invalid_code / inaccurate / outside / closed | locked RPC, never direct insert |
| `cancelMyAttendance` | session ID + reason | own registration removed, audit recorded | locked RPC |
| `requestAttendanceCorrection` | session ID + reason | pending request | role-checked RPC/table policy |
| `lecturerCorrectAttendance` | session, student ID, present?, reason | manual change, audit and quota check | locked RPC |
| `attendanceReport` | session ID | permitted name, timestamp, method + aggregate capacity/count | RLS-backed query/RPC |
| `inferHeadcount` | authorized photo + confidence | boxes and raw count | authenticated image API |
| `summarizeLecture` | approved video + language | source-grounded draft/processing job | authenticated Gemini API |
| `reviewHomework` | authorized files + rubric | evidence-linked comparative draft | authenticated Gemini API |

All mutations return typed errors with retry hints; no secrets or raw provider stack traces to clients. Use idempotency keys for transport retries in production; unique constraints protect duplicate registration even if a request repeats.

## 6. Detailed UI design (target)

### IA/navigation
- **Public:** Sign in, invitation status, privacy policy, accessibility/help.
- **Student mobile:** My courses → current session → QR join or open scanned link → consented location check-in → attendance status and request correction → live poll → feedback → published summaries → own assignment review.
- **Lecturer desktop/mobile:** Courses/sessions → open/close → take photo or upload → review and correct detected count → save gate and GPS venue → display large QR+short-lived link and real-time `checked_in/cap` → roster and corrections → CSV → feedback → polls → lecture/video review → homework comparison → results.
- **Administration (target):** courses/enrollments, policies, retention and audit review.

### Screen interaction requirements
- Touch targets at least 44×44 px; responsive width from 360 px; keyboard operability and semantic labels/status messages.
- Student QR route survives login redirect (`?join=<random-token>`), handles expired token and permission rejection, and has non-camera link fallback.
- Lecturer separates *YOLO raw estimate*, *lecturer confirmed count*, *registered count*, and *remaining places* with four differently named values. Avoid equating people detected with named registrations.
- Counts update on refresh and optionally realtime. Never indicate success before RPC commits.
- Errors have recovery actions: enable location, retry fresh GPS sample, ask lecturer for correction, scan current QR, request increased cap, contact lecturer.
- Correction history is append-only in lecturer view; no silent edits.
- Mobile students are not forced to view lecturer-only ML panels.

## 7. Security / threat model

| Threat | Control | Residual risk |
|---|---|---|
| QR photographed/shared remotely | short TTL + rotation + Auth + proximity + optional enrollment | QR can still be forwarded, GPS spoofed |
| GPS spoof / inaccurate indoors | explicit consent, server-side radius and accuracy gate, lecturer manual override audit | client coordinates inherently untrusted |
| Registration overflow race | lock gate row + count+insert in one DB transaction | non-RPC legacy write path must be removed |
| Student forges identity/cap | `auth.uid()` / trusted RPC role checks; revoke direct writes; RLS | service account misconfiguration |
| Lecturer data crosses courses | ownership/enrollments in RLS and API, course-scoped authorization | one-class demo not multi-course safe |
| Public unauthenticated AI endpoint | verify JWT and class ownership before model access, rate limits, uploads scans | local prototype endpoint is **not** deployable publicly unchanged |
| Gemini data exposure | explicit permission, minimal permitted data, private storage and deletion | provider privacy and free-tier terms |
| Unauthorized report access / CSV formulas | authorized roster queries, CSV escaping and formula neutralization | copied CSV may still be redistributed |
| Denial of service / costs | quota, per-user and provider rate limiting, async worker | provider outages and bill spikes |

## 8. Measurable requirements and test plan

- FR-A1: A check-in on a valid QR+GPS+open session below cap creates one record; reattempt does not create another.
- FR-A2: 100 parallel check-in attempts against cap 38 yield **no more than 38 committed records**.
- FR-A3: expired/revoked QR, missing permission, bad accuracy, out-of-range, closed session and unconfirmed cap each reject with an actionable message.
- FR-A4: lecturer cap update is durable, visible on refresh, audited; shrinking below active attendance does not erase rows.
- FR-A5: student cancellation and lecturer correction are audited; negative or over-capacity records are prevented.
- FR-A6: lecturer spreadsheet provides readable permitted roster data and recorded methods; never leak reports to students.
- FR-P1/F1: vote uniqueness, option ownership, poll closure, feedback length, private visibility enforced by DB/RLS.
- FR-ML1: YOLO tests include representative additional images, count error and ambiguity; no identity inference.
- FR-ML2: video summary checks reference transcript claims and timestamps; LLM homework claims independently checked against real compiler/tests.
- NFR-S1: HTTPS for GPS, per-role permissions, no browser secrets, rate limiting on public services.
- NFR-U1: 360px smartphone flows with physical device, <=3 interactions from scanned QR (once authenticated and permission granted) to confirmed check-in.
- NFR-R1: network failures and retries never count a duplicate or silently lose data.

Use layers: pure unit tests, DB/RLS + concurrency tests, signed-in browser E2E, GPS permission/outdoor and indoor trials, reproducible 10-minute lecture demo. Log SHA, environment, fixture and PASS/FAIL; do not claim quality beyond tested samples.

## 9. Operational requirements / ADRs

- **ADR-001:** React/TypeScript web client and Supabase server-side rules; separates UI from trusted database mutations.
- **ADR-002:** QR scanned with the native phone camera; link is opaque/ephemeral and not a student identifier.
- **ADR-003:** GPS is a privacy-conscious proximity signal, not reliable proof of presence; manual override and fallback required.
- **ADR-004:** Confirmed photo/manual count is a hard registration cap for demo per requested policy; cap is revisable and audited; quota races handled atomically.
- **ADR-005:** Keep user identity/authenticated attendance separate from YOLO anonymous headcount.
- **ADR-006:** HTTPS frontend is necessary for cross-device browser geolocation; local dev server is demonstration infrastructure only.
- **ADR-007:** AI drafts always require human review, never automatic grading or biometric matching.
- **ADR-008:** Production deployment needs per-course ownership, backend authentication, event logs/monitoring, signed media transfer, cost controls and retention compliance. Demo does not claim these are operational.

## 10. Completion criteria

**Design complete** when every Ex2 feature and new attendance rule maps to user stories, data, API contract, screen, error flow, UML, test, security boundary, and explicit production/demo scope. **Implementation complete** only after migration applied in a test Supabase project, app deployed over HTTPS for mobile GPS, real authorized student/lecturer E2E, capacity concurrency and correction acceptance, CSV reconciliation, existing AI smoke tests and a 10-minute rehearsal. Separate actual PASS evidence from aspirational design.