# ClassFlow — Primary Use Cases
**Proposed flows; actual execution requires integration testing.**

### UC-01 Student check-in (P0)
**Actor:** signed-in student. **Preconditions:** open session visible. **Flow:** open phone view → tap Check In → DB checks current user/session → insert record → show confirmation. **Alternate:** already present → show existing confirmation; closed/missing → reject; offline → safe retry. **Postcondition:** exactly one (session, student) record. **Tests:** ATT-01..06.

### UC-02 Attendance export (P0)
**Actor:** lecturer. **Flow:** select session → view authenticated check-ins → export CSV → open spreadsheet. **Alternates:** empty session → header only; student attempts peer export → denied. **Important:** an anonymous photo count cannot populate individual student identities. **Tests:** ATT-07..10.

### UC-03 Manage session (P0)
Lecturer creates class session, opens it for check-in, closes it to prevent further participation. Student cannot change status. Concurrent close/write race must be addressed by DB rules. **Tests:** SES-01..04.

### UC-04 Feedback (P1)
Student submits a nonblank, max-1000-character comment in open session. Lecturer sees comments; student cannot read other students' private feedback. Reject empty, closed-session and unauthorized requests. **Tests:** FDB-01..04.

### UC-05 Instant poll (P1)
Lecturer creates question and 2–6 answers → opens poll → students each select one choice → lecturer reads aggregate votes → closes poll. Reject stale/closed/invalid options, second votes, non-lecturer status edits. **Tests:** POL-01..07.

### UC-06 Image headcount (P2)
Lecturer provides permitted class image → head detector returns boxes and confidences → aggregate estimate shown separately from check-ins → optional human correction. Model failure means manual count. No identification. **Tests:** AI-01..05.

### UC-07 Recording summary (P2)
Authorized recording/transcript → validate format → transcription with timestamps → evidence-grounded summary draft → lecturer approves/rejects. Missing audio, privacy restriction and hallucination are explicit failure states. **Tests:** VID-01..05.

### UC-08 Homework review (P2)
Approved submission + rubric → adapter extracts code/text evidence → LLM drafts rubric-aligned feedback → human verifies → optional anonymized cross-submission patterns. Never expose a student's full private solution to peers. **Tests:** HWK-01..06.

**Core user journey:** Lecturer opens session → student mobile check-in → lecturer report & CSV → student feedback → instant poll & results. Photo and remaining AI features can be demonstrated as **clearly labeled** offline experiments/design if not integrated.

## New user stories v2 — QR/GPS / capacity / corrections

- **UC-09 Lecturer approves headcount:** YOLO count 35, lecturer adjusts to 38 and saves it with geofence and reason. Database cap becomes 38, surviving page refresh. If the cap falls below existing registrations, nothing is erased and the lecturer sees an over-cap warning.
- **UC-10 Student scans QR:** A short-lived link opens an authenticated HTTPS mobile page; the student authorizes location and the server verifies token, location accuracy, radius, open session, capacity, and nonduplicate identity in one transaction. Failure responses are explicit; lecturer correction is the accessible fallback.
- **UC-11 Corrections:** Student can cancel own open-session registration or submit a reasoned request. Only lecturer can approve, reject or manually add/remove a registered student with audit history; cap is never silently exceeded.
- **UC-12 Attendance spreadsheet:** Lecturer exports a named roster with timestamps and method; raw YOLO count, confirmed cap and authenticated registrations are separately identified.
- **UC-13 Create class session:** Lecturer creates a session in UI, opens it, confirms gate, rotates QR and closes class. Student cannot change session status.

See [SCREEN_FLOWS.md](SCREEN_FLOWS.md) for responsive screen-by-screen detail and [IDEAL_SYSTEM_DESIGN.md](IDEAL_SYSTEM_DESIGN.md) for the exact service contract and exceptional flows.
