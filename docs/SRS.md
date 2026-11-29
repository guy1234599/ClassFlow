# ClassFlow — Software Requirements Specification (SRS)
**Ex2 · Version 2.0 · 2026-11-29 · design complete, mobile rollout pending**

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
This is the **target specification**. The existing local React/Supabase prototype supports attendance, feedback, polls, YOLO, and two bounded real Gemini experiments. New QR/GPS-capacity code passed React CI and the database migration passed 15 isolated PostgreSQL 16 acceptance cases, but no one has yet applied the v2 migration to the user's actual Supabase instance or confirmed an HTTPS Android check-in. Production deployment also requires per-course ownership and authenticated public ML APIs.

## SRS v2 amendments — attendance policy and mobile KISS (2026-11-29)

| ID | Priority | Requirement |
|---|---|---|
| FR-19 | P0 | Lecturer confirms photo/manual count and saves authoritative session capacity |
| FR-20 | P0 | Lecturer changes capacity with reason; decreasing below active count never deletes rows |
| FR-21 | P0 | Lecturer can rotate expiring, unpredictable QR invitation |
| FR-22 | P0 | QR link retains intended session across authentication and rejects invalid/expired code |
| FR-23 | P0 | Explicit GPS consent, HTTPS phone context, server-side radius and reported-accuracy checks |
| FR-24 | P0 | Atomic single check-in per student/session cannot exceed confirmed cap under concurrency |
| FR-25 | P0 | Student cancels own open-session attendance or requests a correction; lecturer correction audited |
| FR-26 | P0 | Lecturer named CSV/report includes capacity, registered/remaining and manual method; student cannot read peers |
| FR-27 | P1 | Lecturer creates a class session from the interface without SQL Editor |
| FR-28 | P1 | Denied/inaccurate GPS provides visible lecturer fallback, not silent bypass |
| FR-29 | P0 | Public AI services verify backend authorization; local unauthenticated demo API is never published |
| FR-30 | P0 | HTTPS mobile student app and lecturer app see one shared authenticated Supabase state |
| FR-31 | P1 | Student profile name editable by self; role and others' names not editable |
| FR-32 | P1 | Public static UI hides ML controls when no protected AI backend exists |

**New acceptance targets:** approved count persists after refresh, token expires, last seat never oversubscribes, cancellation frees a seat, correction is audited, named CSV opens safely, phone GPS works on HTTPS, and public build has no broken local API buttons. Default 200m distance and 200m device accuracy are project decisions, not instructor-mandated thresholds. The new acceptance IDs and privacy implications are documented in [IDEAL_SYSTEM_DESIGN.md](IDEAL_SYSTEM_DESIGN.md) and [ATTENDANCE_V2_ROLLOUT.md](ATTENDANCE_V2_ROLLOUT.md).
