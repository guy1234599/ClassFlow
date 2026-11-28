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
| FDB-02 | Closed session feedback | Rejected |
| POL-01 | 2–6-choice poll | Created by lecturer, no partial open poll |
| POL-02 | First/duplicate vote | First accepted, second rejected |
| POL-03 | Closed poll | Vote rejected |
| POL-04 | Option belongs to different poll | Rejected by composite FK |
| POL-05 | Three known votes | Correct tally |
| UX-01 | Phone 360px | Labels, controls, no overflow |
| RT-01 | Two browsers status update | Event or refresh shows current state |
| AI-01 | Same image 35 GT vs 36 YOLO boxes | Audit TP/FP/FN, difficult recall |
| AI-02 | New classroom photo | Count and error documented |
| VID-01 | Authorized video and transcript | Summary grounded in source |
| HWK-01 | Two synthetic Java solutions + rubric | Evidence-grounded, human-reviewed feedback |
| SEC-01 | Secrets and sensitive media absent from Git | Scan passes |

**Execution log fields:** date, environment, tested SHA, fixture, expected, actual, pass/fail, evidence. Do not mark PASS based on planned code. Pilot measurements are documented in EXPERIMENTS_UPDATE.md.

## Executed SQL acceptance batch — 2026-11-28

The student executed `db/classflow_rls_acceptance.sql` in Supabase SQL Editor and supplied the complete result table: **18 PASS, 0 FAIL, 0 INCONCLUSIVE**. Detailed scenario mapping and limits are recorded in [`RLS_ACCEPTANCE.md`](RLS_ACCEPTANCE.md). These results cover RLS and database constraints under a simulated authenticated student; do not infer completion of the remaining UI, concurrency and production-authorization tests.
