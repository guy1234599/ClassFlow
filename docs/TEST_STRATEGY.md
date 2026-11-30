# ClassFlow — Testing Strategy
**All rows are planned tests unless a separate dated execution log says PASS.**

## Layers
1. **Unit:** attendance/poll validation with fake repositories; CSV, model adapter parsing.
2. **DB integration:** Supabase RLS, uniqueness, closed session, option ownership, student identity.
3. **UI integration:** lecturer laptop + student phone, concurrent actions, refresh and Realtime.
4. **E2E classroom:** deployed or LAN-reachable browser app, 10-minute actual demo rehearsal.
5. **AI evaluation:** annotated images plus audited matches, not just total predicted heads.

| ID | Test | Expected |
|---|---|---|
| AUTH-01 | Lecturer vs student permissions | Lecturer-only actions fail for student at DB |
| SES-01 | Create/open/close | Valid transitions persist |
| ATT-01 | New student check-in | 1 attendance row |
| ATT-02 | Duplicate check-in | Remains 1 row; idempotent message |
| ATT-03 | Closed session | Insert rejected even with client bypass |
| ATT-04 | Forge other student's UUID | Rejected by RLS |
| ATT-05 | Simultaneous check-ins | Exactly one committed row |
| ATT-06 | Student reads peer attendance | Denied |
| ATT-07 | Lecturer reads report | Correct session & count |
| ATT-08 | Export synthetic 3-student CSV | Correct count/header/UTF-8 |
| ATT-09 | Name starting with =,+,-,@ | Neutralized CSV injection |
| FDB-01 | Valid/blank/oversize feedback | Only valid stored |
| FDB-02 | After-class feedback | Closed accepted; scheduled rejected |
| POL-01 | 2–6-choice poll | Created by lecturer, no partial open poll |
| POL-02 | First/duplicate vote | First accepted, second rejected |
| POL-03 | Closed poll | Vote rejected |
| POL-04 | Option belongs to different poll | Rejected by composite FK |
| POL-05 | Three known votes | Correct tally |
| UX-01 | Phone 360px | Labels, controls, no overflow |
| RT-01 | Two isolated browser sessions | Session status changes without manual refresh |
| AI-01 | Same image 35 GT vs 36 YOLO boxes | Audit TP/FP/FN, difficult recall |
| AI-02 | New classroom photo | Count and error documented |
| VID-01 | Authorized MP4 | Summary draft grounded in source |
| HWK-01 | Two synthetic Java solutions + rubric | Evidence-grounded, human-reviewed feedback |
| SEC-01 | Secrets and sensitive media absent from Git | Scan passes |

**Execution log fields:** date, environment, tested SHA, fixture, expected, actual, pass/fail, evidence. Do not mark PASS based on planned code. Pilot measurements are documented in EXPERIMENTS_UPDATE.md.

## Executed SQL acceptance batch — 2026-11-28

The student executed `db/classflow_rls_acceptance.sql` in Supabase SQL Editor and supplied the complete result table: **18 PASS, 0 FAIL, 0 INCONCLUSIVE**. Detailed scenario mapping and limits are recorded in [`RLS_ACCEPTANCE.md`](RLS_ACCEPTANCE.md). These results cover RLS and database constraints under a simulated authenticated student; do not infer completion of the remaining UI, concurrency and production-authorization tests.


## V2 acceptance gates (PLANNED until real run log exists)

| Test | Expected behavior |
|---|---|
| QR-01 | Correct QR + good GPS + room left: 1 check-in |
| QR-02 | Expired/revoked QR rejected |
| QR-03 | Denied or inaccurate GPS rejected with lecturer fallback |
| QR-04 | Outside geofence rejected |
| QR-05 | 2 simultaneous check-ins for 1 seat: <=1 accepted |
| QR-06 | Repeated check-in idempotent |
| QR-07 | Legacy direct authenticated INSERT rejected |
| QR-08 | Cap shrunk below registered count retains rows and reports over-cap |
| QR-09 | Increased cap permits next student |
| QR-10 | Student own cancellation succeeds; cannot cancel peer |
| QR-11 | Lecturer manual correction checks cap, requires reason and audits |
| QR-12 | Student correction request / lecturer approval recorded |
| QR-13 | Confirmed YOLO result, not raw prediction, sets cap |
| QR-14 | Real Android HTTPS GPS grant/deny and QR scan tested |
| QR-15 | Named CSV includes rows and neutralizes formula prefixes |
| QR-16 | Public site does not expose unauthenticated local AI services |

**Important:** Previous 18/18 RLS test verified the **legacy** direct-insert model. New SQL explicitly removes that permission; re-running the old suite unchanged will produce an intentionally different result. New DB tests must be logged separately. React CI success is not evidence of Supabase migrations or Android GPS success.

## Final regression additions
| Test | Expected |
|---|---|
| FDB-03 | Student sends feedback after closure; lecturer sees it; forged identity denied |
| HWK-02 | Student can compare own and authorized reference files; no lecturer-only tools |
| HWK-03 | Student lecture-summary request rejected server-side; anonymous requests rejected |
| AI-03 | Versioned model auto-load; missing/HTML/wrong-size assets rejected |
| AI-04 | Hosted image inference and repeat use; no local server |

The earlier 18-case RLS suite is historical: its closed-feedback rejection and direct attendance insertion expectations precede the current policy. The new browser scenarios use mocks; the deployed policy was inspected after applying db/feedback_after_class.sql. Hosted lecturer Gemini summary and review both returned HTTP 200. Student live acceptance has since been reported successful; see the execution record below. The subsequent candidate CI and isolated browser E2E both passed for c4f7563. See the final verification log below.


## Hosted acceptance — 2026-11-30

Environment: protected automatic-model Vercel branch and Supabase prototype. Tests were reported by the operator; database/HTTP evidence is distinguished from browser observations. The exact deployment SHA for each manual action was not recorded. Commit bce1f25 includes the session-card fix and feedback/poll Realtime migration.

| Scenario | Observed result | Evidence |
|---|---|---|
| AI-04 automatic hosted ONNX inference | PASS | Operator confirmed automatic model and inference |
| HWK-02 student homework comparison | PASS | Operator confirmed student workflow |
| FDB-02 after-class feedback | PASS | POST 201 and row joined to closed session; operator confirmed lecturer visibility after selecting matching session |
| RT-01 session status | PASS | Operator confirmed student sees status update without refresh |
| POL-01 / vote workflow | PASS (basic) | Operator reported poll and vote worked; exact duplicate/close/no-refresh subchecks not separately recorded |
| QR-15 named attendance CSV | PASS (fixture) | Exported CSV: UTF-8 BOM, 4 columns, 1 row; matched one DB record; Excel desktop not launched |

## Responsibility-to-test matrix

| UML responsibility | Test approach / IDs |
|---|---|
| App and session lifecycle | AUTH-01, SES-01, RT-01; browser create/open/close scenario |
| AttendanceRpc, AttendanceGate, AttendanceRecord | ATT-01–07, QR-01–12; DB constraints and simulated clients |
| AttendanceControlPanel, StudentAttendancePanel, CorrectionRequest, AuditEvent | QR-01–15; browser gate/check-in/cancel/correction scenarios; real GPS checks |
| CsvExporter | ATT-08–09, QR-15; formula-prefix fixture and real CSV comparison |
| ClassroomWorkflows, FeedbackMessage | FDB-01–03; simulated student and live closed-session test |
| Poll, PollOption, PollVote | POL-01–05; constraints and browser poll scenario |
| HeadcountAdapter, BrowserOnnxWorker, HeadcountPanel | AI-01–04; versioned asset validation and live inference |
| AiGateway, GeminiLecturePanel, GeminiHomeworkPanel | VID-01, HWK-01–03; input/role checks and real provider calls |
| Profile and PostgresRLS | AUTH-01, ATT-04/06, SEC-01; authorization checks |

No claim of full automated coverage, complete security audit, exhaustive concurrency test, or Excel desktop execution. The user-reported poll vote is not proof of all poll edge cases. The later SQL suite independently tests duplicate and closed-poll rejection.


## Final database verification — 2026-11-30

Deployed Supabase project; simulated authenticated identities, synthetic sessions and polls; all fixture writes rolled back. No existing attendance data modified.

| Executed suite | PASS | FAIL | INCONCLUSIVE |
|---|---:|---:|---:|
| db/classflow_rls_v2_acceptance.sql | 21 | 0 | 0 |
| db/classflow_qr_acceptance.sql | 16 | 0 | 0 |

RLS: direct insert bypass, foreign identity, private row visibility, feedback length and closed-session acceptance, unauthorized poll creation, valid and duplicate vote, closed poll/class, cross-poll choice, student session update, forged vote/feedback and role escalation.

QR: gate/rotation, unauthorized gate configuration, invalid/expired token, missing/poor/outside GPS, first and second student at capacity, duplicate, own/other cancellation, reallocation, cap reduction and closed-session rejection.

These are actual DB results, not claims of simultaneous execution. The additional isolated PostgreSQL race test (tests/db/check_last_seat.py) uses two independent connections, observes lock contention, and verifies exactly one final attendance row. Its CI result must be checked separately.

Earlier completed candidate CI: [46518503884](https://github.com/guy1234599/ClassFlow/actions/runs/46518503884).
Earlier completed browser E2E: [46518503685](https://github.com/guy1234599/ClassFlow/actions/runs/46518503685).
Both passed for c4f7563; new error-formatting tests and concurrency tests are additional regression gates.
