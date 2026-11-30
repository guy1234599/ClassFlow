# ClassFlow — Database/RLS Acceptance Test Run

**Run date:** 2026-11-28 (user-provided Supabase SQL Editor execution output)

**Target:** existing one-class ClassFlow Supabase test project. **Test script:** [`db/classflow_rls_acceptance.sql`](../db/classflow_rls_acceptance.sql). The executing database and test user identities are not disclosed in this repository. The result was reported from the user's actual Supabase SQL Editor; it was not independently executed by the assistant against the user's database.

**Result: 18 PASS / 0 FAIL / 0 INCONCLUSIVE.** The script generates synthetic session/poll/record fixtures, temporarily impersonates an authenticated student role, verifies RLS and PostgreSQL constraints, then rolls back application-table writes within a PL/pgSQL exception subtransaction. Results remain in a temporary report table; application data is not intended to be permanently modified.

| Test | Scenario | Result | Observed behavior |
|---|---|---|---|
| 01 | Attendance — open-session own check-in | PASS | Accepted |
| 02 | Attendance — duplicate check-in | PASS | Unique constraint rejection |
| 03 | Attendance — forged student identity | PASS | RLS/privilege denied (42501) |
| 04 | Attendance — closed-session check-in | PASS | RLS/privilege denied (42501) |
| 05 | Attendance — foreign-user row | PASS | Not visible |
| 06 | Feedback — valid submission | PASS | Accepted |
| 07 | Feedback — blank message | PASS | Check constraint rejection |
| 08 | Feedback — closed session | PASS | RLS/privilege denied (42501) |
| 09 | Feedback — foreign-user row | PASS | Not visible |
| 10 | Poll — student creates poll | PASS | RLS/privilege denied (42501) |
| 11 | Poll option — student creates option | PASS | RLS/privilege denied (42501) |
| 12 | Vote — valid open poll | PASS | Accepted |
| 13 | Vote — duplicate vote | PASS | Unique constraint rejection |
| 14 | Vote — closed poll | PASS | RLS/privilege denied (42501) |
| 15 | Vote — closed class session | PASS | RLS/privilege denied (42501) |
| 16 | Vote — wrong poll option | PASS | Composite foreign-key rejection |
| 17 | Vote — foreign-user row | PASS | Not visible |
| 18 | Session — student closes class | PASS | UPDATE affected 0 rows |

## What this validates

The reported execution verified ordinary authenticated student inserts when permitted; denials of forged/closed-session/lecturer-only writes; filtering of foreign-user attendance/feedback/votes; and database constraints for duplicate attendance/votes, invalid feedback, and mismatched poll options.

## Remaining scope and risks

- SQL Editor `SET LOCAL ROLE authenticated` + `auth.uid()` impersonation is a **database-level simulation**, not proof of end-to-end correctness using independently signed Supabase sessions, real browser requests or production routing.
- The script selects one student and lecturer profile as fixtures for testing only, and uses the lecturer record as a stand-in for a second user when testing row isolation. The project still needs a real student-to-student isolation test.
- This batch does **not** test concurrency races (simultaneous check-ins/votes), service-role behavior, public/private API endpoint authentication, multi-class lecturer ownership, UI consistency, RLS performance, or sensitive-data handling under real workloads.
- The local Gemini FastAPI endpoints are unauthenticated and are intentionally **localhost-only**, not safe for a public deployment without server-side authorization.
- One-class demo policies grant the lecturer broad visibility of all sessions; scope by course/enrollment before treating this as a production multi-course design.
- The original `docs/TEST_STRATEGY.md` enumerates additional tests (phone UX, CSV accuracy/injection, multiple votes count, AI quality, real student isolation) that are **not covered** by this 18-test batch.

**Interpretation:** PASS for these **18 bounded SQL/RLS acceptance scenarios**, not blanket certification that the entire ClassFlow application is secure or feature complete.
