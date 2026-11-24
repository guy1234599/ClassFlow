# ClassFlow — Software Requirements Specification (SRS)
**Ex2 · Version 1.0 · 2026-11-23 · DESIGN, not proof of implementation**

## System
ClassFlow is a lightweight responsive classroom web app for lecturer and student. The assignment is design-first, but requires a runnable 10-minute classroom demonstration. Attendance is highest priority. It also requires student feedback, quick polls, recorded-lecture summaries and LLM-based homework reviews/comparisons.

**Actors:** lecturer, authenticated student, database/auth service, optional AI adapter.

**Boundaries:** no Moodle/Zoom/SSO integration, face recognition, automatic verified physical presence, authoritative automated grading or sharing raw peers' work.

## Functional requirements
| ID | Priority | Statement | Acceptance |
|---|---|---|---|
| FR-01 | P0 | Student/lecturer login and roles | Wrong credentials rejected; DB role enforced |
| FR-02 | P0 | Lecturer creates/opens/closes session | Persisted status, student denied writes |
| FR-03 | P0 | Student sees open session and checks in | Authenticated identity, confirmation |
| FR-04 | P0 | Prevent duplicate attendance | UNIQUE(session_id,student_id) even under concurrency |
| FR-05 | P0 | Reject closed/unknown session check-ins | Server/DB rejects stale or invalid writes |
| FR-06 | P0 | Lecturer views attendance | Correct IDs, times, count; students can't view peers |
| FR-07 | P0 | Download spreadsheet-compatible attendance CSV | Known rows correct, UTF-8, safe escaping |
| FR-08 | P1 | Student submits feedback | Nonempty, session-scoped, limited length |
| FR-09 | P1 | Lecturer reviews feedback | Correct class, no cross-student disclosure |
| FR-10 | P1 | Lecturer creates 2–6-choice quick poll | Only lecturer; question/options validated |
| FR-11 | P1 | Student votes once | Valid option and open poll/session; UNIQUE(poll,student) |
| FR-12 | P1 | Lecturer views poll totals and closes poll | Correct tally; closed poll rejects new votes |
| FR-13 | P2 | Anonymous photo-based headcount experiment | Boxes+count, quality limits and manual override |
| FR-14 | P2 | Evaluate photo counting vs ground truth | TP/FP/FN only after reviewed matching; count error separately |
| FR-15 | P2 | Lecture summary pipeline | Authorized video → transcript → sourced summary → human check |
| FR-16 | P2 | LLM homework review/comparison | Rubric evidence, privacy-safe patterns, human approval |
| FR-17 | P0 | Student can use mobile browser without app install | Responsive at 360px, touch-friendly |
| FR-18 | P0 | Correct updates after refresh/realtime | UI shows persisted state, retries clearly |

## Quality requirements (project targets, not instructor thresholds)
| ID | Requirement | Planned verification |
|---|---|---|
| NFR-01 | KISS | <=3 taps from signed-in page to check-in |
| NFR-02 | Authorization | RLS denies student for lecturer mutations |
| NFR-03 | Consistency | Unique constraints under concurrent attempts |
| NFR-04 | Privacy | No real roster, video, photos or credentials in public repo |
| NFR-05 | Reliability | Offline/error feedback, safe retry |
| NFR-06 | Compatibility | Chrome/Edge desktop plus Android phone |
| NFR-07 | Maintainability | UI, services, persistence and AI separated |
| NFR-08 | AI transparency | Headcount is estimate; summaries/reviews advisory |
| NFR-09 | Demo resilience | 10-minute walkthrough and offline fallback |
| NFR-10 | Accessibility | Labels, readable text, focus and keyboard checks |

## Domain invariants
1. One attendance row per (session, student); one vote per (poll, student).
2. Authentication ID is not a user-controlled request field.
3. Attendance requires open session; voting requires open poll *and* session; option belongs to poll.
4. Only lecturer controls sessions/polls and sees aggregate reports.
5. Photo headcount NEVER identifies who attended.
6. AI summary/homework feedback is a draft pending human review.

## Status
This is a **target specification**. In the GitHub main branch, only Supabase login, role/session read and Realtime session updates were directly inspected. Database migration and feature UI are proposed in this PR and require test-project deployment and actual acceptance tests before claiming implementation.