# ClassFlow — Traceability to 12 Ex2 To-Do Items
| Assignment item | Delivered design artifact | Actual completion |
|---|---|---|
| 1. Repository + README | Existing README, repo | Present; update status after tests |
| 2. Instructor form | Link in original assignment | Requires user submission |
| 3. Technical tools report + tested tools | docs/TECHNICAL_REPORT.md + docs/EXPERIMENTS_UPDATE.md | Multiple real trials; video/homework still limited |
| 4. Scope of Work | docs/SOW.md | Existing draft |
| 5. SRS | docs/SRS.md | Prepared |
| 6. User stories / use cases | docs/USE_CASES.md | Prepared |
| 7. Main software components | docs/ARCHITECTURE.md | Prepared |
| 8. Low-level class and sequence UML | docs/UML.md | Prepared |
| 9. Testing strategy for classes | docs/TEST_STRATEGY.md | Prepared, live tests pending |
| 10. KISS web application | Existing React/Supabase prototype + proposed UI/DB code | Not fully verified |
| 11. Real 10-minute class demo | docs/DEMO_RUNBOOK.md | Not yet performed |
| 12. Short conclusions | docs/CONCLUSION.md | Provisional; update after tests |

**Requirement mapping:** FR-01..02 → AuthGateway/SessionService → AUTH/SES → demo 1–2; FR-03..07 → AttendanceService/CSV exporter → ATT → demo 3–4; FR-08..09 → FeedbackService → FDB → demo 5; FR-10..12 → PollService → POL → demo 6; FR-13..14 → HeadcountAdapter → AI → demo 7; FR-15 → Transcript/SummaryAdapters → VID → demo 8; FR-16 → HomeworkReviewAdapter → HWK → demo 8; FR-17..18 → Browser/Realtime → UX/RT → throughout.

### Gemini summary implementation note (2026-11-28)
Feature #4 now has candidate files `server/gemini_summary_api.py` and `client/src/components/GeminiLecturePanel.tsx`. The design and mocked API tests exist, but no real recording and API key were tested. Do not label feature #4 complete until the live acceptance test in `docs/GEMINI_LECTURE_DEMO.md` passes.


### Gemini homework review candidate (2026-11-28)
Feature #5 now has `server/gemini_homework_api.py`, `client/src/components/GeminiHomeworkPanel.tsx`, and a test plan in `docs/GEMINI_HOMEWORK_DEMO.md`. Mocked tests pass, but a live Gemini API evaluation against synthetic code fixtures and human checks is still pending.


### Feature #5 live test update (2026-11-28)
The student exercised the homework-comparison UI with two synthetic Java source files and a rubric. Human comparison found three known defects correctly identified in the returned draft; a separate Java acceptance suite independently confirmed A 5/5 pass and B 2/5 pass. Reproducible fixtures are in `tests/fixtures/gemini_homework/`. The larger security, grading reliability, and privacy acceptance requirements remain open; do not misstate this as production completion.


### Database acceptance evidence (2026-11-28)
Item 9 (testing strategy) now has a reproducible, executed RLS/constraints SQL suite: `db/classflow_rls_acceptance.sql`; the student's result log in `docs/RLS_ACCEPTANCE.md` reports 18/18 PASS. Class-specific signed-identity, phone and concurrency scenarios are still not verified.


## V2 mapping of newly requested QR/GPS requirements

| Requirement group | Full target spec | Demo implementation spec | Pending tests |
|---|---|---|---|
| FR-19..24: QR+GPS+capacity | [Ideal §§3–5](IDEAL_SYSTEM_DESIGN.md) | [Prototype §§2–5](PROTOTYPE_IMPLEMENTATION_DESIGN.md) | QR-01..09 |
| FR-25..26: manual correction and roster | [Ideal §§3–4](IDEAL_SYSTEM_DESIGN.md) | [Screen design](SCREEN_FLOWS.md) | QR-10..15 |
| FR-27..32: session creation, hosting, trust | [Deployment ADR](DEPLOYMENT_ADR.md) | [Rollout notes](ATTENDANCE_V2_ROLLOUT.md) | QR-14,QR-16 |

The change from browser direct INSERT to database locked RPC requires **new SQL and signed-user acceptance evidence**, not just the previously successful RLS batch.


### v2 SQL CI evidence — 2026-11-29
The GitHub Actions job `attendance-db` on commit `7c0906e` passed: isolated PostgreSQL 16 schema, v2 migration, and 15 simulated attendance-gate acceptance cases. Signed-user Supabase, actual Android GPS, concurrency, and full class demo remain pending, regardless of CI success.
