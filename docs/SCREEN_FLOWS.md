# ClassFlow v2 — Full Interface Design and UX Specification

**Version 2.0, 2026-11-29.** This is the intended UI contract. Design != verified implementation; compare with `docs/PROTOTYPE_IMPLEMENTATION_DESIGN.md` and acceptance results.

## Product information architecture

```mermaid
flowchart TD
  SignIn[Sign in / role] --> Lecturer[Lecturer dashboard]
  SignIn --> Student[Student mobile dashboard]
  Lecturer --> Courses[Courses and session cards]
  Courses --> LClass[Classroom: session, feedback, polls]
  Courses --> LAttend[Attendance: photo count, gate, QR, corrections, report]
  Courses --> LAI[AI: video summary and homework review]
  Student --> MyClass[Session: status, attendance, poll, feedback]
  QR[QR scan into HTTPS link] --> SignIn
  QR --> MyClass
  MyClass --> Geo[Consent-based GPS check-in]
  MyClass --> Correction[Cancel / request correction]
```

## Ideal student (smartphone 360px minimum)

1. **Landing / sign-in:** obvious authenticated session; link QR query retained across sign-in. If QR invalid or expired, actionable text and access to ordinary session list. No unnecessary setup screens.
2. **Session overview:** title/course, current state, clearly visible attendance status (`Not registered`, `Registered`, `Needs lecturer review`, `Closed`).
3. **QR + GPS panel:** camera app opens link; the student presses a single labelled consent action. Browser prompts GPS; show spinner with timeout; never collect or persist raw coordinates. Server verifies token, radius, accuracy, approved capacity, enrolled identity and one-registration limit.
4. **Success panel:** visible confirmation and remaining cap, but never promise absolute physical-presence verification; provide refresh and own cancellation when open.
5. **Recovery panels:** precise messages for `Expired QR`, `Location permission denied`, `GPS accuracy too low`, `Outside classroom radius`, `Capacity full`, `Already registered`, `Session closed`, `Connectivity problem`. Each includes one next action (rescan, enable GPS, contact lecturer, retry safely).
6. **Corrections:** explain desired attendance state and reason; submit once, see pending/approved/rejected status. Own attendance may be cancelled while session open, with audit.
7. **Engagement:** single active poll, one vote per account, written feedback during or after class, plus a separate homework review action for two permitted files. Students see their own private comments/records only, not classmates' attendance or identities.
8. **Student profile:** editable public-facing display name; no ability to change role or other users' profiles; name appears on permitted instructor exports.

## Ideal lecturer (desktop/tablet and responsive mobile)

1. **Courses/sessions:** list/open/create/edit sessions, scope by lecturer-owned course in production; one-class proof-of-concept uses existing shared session cards.
2. **Classroom tab:** open/close session, live feedback, create/close polls, totals and refresh state.
3. **Attendance tab, phase 1 — count:** upload approved photo; show YOLO boxes and raw count with accuracy warning; allow manual adjustment; never auto-confirm a raw count.
4. **Attendance tab, phase 2 — venue/gate:** show approved count, registered count, remaining count, over-cap state; confirm classroom venue (GPS or manually), radius and acceptable device accuracy; mandatory audit reason for cap changes.
5. **Attendance tab, phase 3 — invite:** rotate time-limited QR, display readable full-size code and direct link for accessibility. Show expiry and warn when origin is HTTP/localhost because cross-device GPS needs HTTPS.
6. **Attendance tab, phase 4 — report:** show readable names, session timestamps and attendance method; CSV download properly escapes formulas. Instructor may add/remove a named student with required reason, subject to cap; correction requests can be approved/rejected. Audit list explains changes.
7. **AI tab:** lecture-video summary and homework rubric/comparison. Clearly labelled as drafts requiring human verification. The hosted site uses browser ONNX and the authenticated Gemini Edge Function.
8. **Operations/settings:** recording consent, status, session timeline, evidence logs and known limitations.

## Design system and accessibility

- Large, descriptive action buttons (minimum 44px), semantic labels on inputs, error alerts with `role="alert"`, status text with `role="status"`, readable contrast, predictable keyboard tab order.
- Mobile top priority is student attendance: no lecturer-only lecture summary or photo controls on student screen; homework review is available to students.
- Lecturer uses distinct tabs: Classroom, Attendance, AI; when the active tab changes, the selected class remains stable.
- Countdown/expiry and capacity state do not rely on color alone. Numeric values are labelled `Detected heads`, `Approved capacity`, `Registered students`, `Remaining slots`.
- QR token is never included in public comments, telemetry or Git commits. It may be visible to an authorized lecturer so students can scan it.
- Build supports Chrome/Edge, current Android browsers, responsive phone widths; GPS only on secure contexts. Offline navigation and network loss are explicit errors, not silent retries.

## Primary user stories and edge cases

| User story | Normal scenario | Exceptional case | Expected UI |
|---|---|---|---|
| As student, register in class | Open valid QR, consent GPS, check in | GPS refused | Explain limitation and suggest lecturer correction |
| As student, avoid duplicate | Tap twice after registration | Second request | Already registered; counter unchanged |
| As lecturer, limit registrations | Confirm 38 from photo | Two compete for last seat | Only one accepted; remaining never negative |
| As lecturer, correct count | YOLO 35, actual 38 | Lower to 34 after 36 registered | Keep 36, show over-cap and block new |
| As student, correct error | Incorrect presence record | Session closed | Submit correction request to lecturer |
| As lecturer, correct student | Manual add/remove | Full cap | Reject addition until cap revised, preserve audit |
| As lecturer, demonstrate | Local ML worker + hosted mobile site | AI local worker unavailable on phone | Clear separation, never show broken public AI endpoint |

## Wire-level screen references

1. `Login` → `Session cards` → `Student classroom`.
2. `Lecturer session` → `Attendance controls` → `YOLO photo` → `Approved count and venue` → `QR` → `Live roster/CSV` → `Audit/corrections`.
3. `Lecturer session` → `Classroom polls and comments`.
4. `Lecturer session` → `AI video summary` / `AI homework comparison`.

## Acceptance walkthrough

- From a fresh phone browser, scanning a valid QR lands on the correct session; after authenticating and permitting location, the student sees a real database-confirmed status.
- Another device sees the updated count after refresh/realtime and cannot create a second attendance row for the same student.
- With cap reached, a second unique student is refused; a legitimate lecturer increase unlocks one slot without deleting prior rows.
- Student can request correction; lecturer can resolve it with a reason, and the audit/report reflect it.
- Switch role on the same browser; student cannot see lecturer-only actions, and RLS/RPC forbids equivalent direct requests.
- A student denied GPS has a useful alternate action, never an automatic unverified check-in.