# ClassFlow — Preliminary Conclusion
ClassFlow is a design-first, mobile-oriented classroom companion combining attendance, feedback, polls, lecture summary and homework review. The instructor especially emphasizes attendance and an actual ten-minute demo.

**Supported outcomes:** React/Vite and Supabase Auth/RLS/Realtime prototypes were previously tested. General person detectors performed poorly on dense class imagery; a specialized head detector returned 36 predicted boxes vs 35 definite manually drawn person regions, with 33 *provisional geometric* matches. This motivates domain-specific tool selection and a strict separation of anonymous headcount from named attendance.

**New engineering artifacts:** requirements, user stories, layered components, UML, test strategy, threat/privacy assessment and a classroom demo plan. A synthetic Java homework-review trial and video-container metadata check support feasibility, not production quality.

**Limitations:** the current GitHub main branch is a login/session status prototype, not a finished multi-feature application. Proposed database migration and web UI require real deployment and testing. Additional model photos, AI review validity, licensing, privacy clearance, actual phone usage and live demo remain open.

**Final result fields:** full attendance + CSV [PENDING]; feedback/polls [PENDING]; phone demo [PENDING]; classroom presentation [PENDING]; submission form [PENDING]. Do not change these to PASS without evidence.

### New work on 2026-11-28
Gemini lecture-summary adapter/UI prepared and **9 mocked offline API tests passed**. This does not yet establish actual model output correctness. Attendance, feedback, polls and photo headcount were successfully exercised manually by the student after this document's initial draft; further RLS bypass and smartphone validation remain pending.


### Live Gemini content evaluation (2026-11-28)
The student supplied a Gemini-generated Hebrew draft of the public CS50 *Linear Search* short after switching to a working Gemini model. The draft agreed with all six independently checked main facts in the official transcript; generated timestamps were not independently checked and there are minor wording/inference qualifications. This establishes one successful video-summary feasibility trial, not production-ready accuracy or broad model reliability. The live homework comparison trial is still pending.


### Live Gemini homework evidence (2026-11-28)
A user-provided draft compared two synthetic Java attendance registries. Independent OpenJDK 21 tests passed 5/5 for A, 2/5 for B; Gemini recognized all three engineered B defects (null handling, duplicate result, representation exposure) without a confirmed false positive on this fixture. The review omitted some rubric-requested concrete examples, exact expected/actual outcomes, and independent method-by-method detail. This is a successful *bounded experiment*, not proof of general automated-grading reliability; human verification remains required. See `docs/EXPERIMENTS_UPDATE.md` and `tests/fixtures/gemini_homework/`.


### Database acceptance milestone (2026-11-28)
The student ran the consolidated Supabase RLS/constraint test suite and reported **18/18 PASS**. This supports prototype-level integrity and privacy for the covered SQL scenarios. It is not equivalent to external security certification or authenticated end-to-end testing. Full attendance CSV (named roster), phone UX and classroom demonstration remain pending.


### QR/GPS design and isolated CI (2026-11-29)
Final target and demo specifications now define short-lived QR, consented GPS, lecturer-confirmed YOLO/manual cap, transactional database quota, named reports and auditable corrections. Vite/React passed CI, and PostgreSQL 16 isolated CI successfully executed the v2 migration and all 15 simulated SQL acceptance scenarios. Live Supabase v2 deployment, 2-student concurrency, and Android HTTPS verification remain untested. The local Python ML API must not be publicly exposed before backend authentication; production architecture is separate from the local demo. The conclusion remains preliminary pending the final in-class demo and submission.
