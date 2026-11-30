# Assignment traceability
| Item | Artifact | Status |
|---|---|---|
| 1 Repository/README | README.md | Current architecture documented |
| 2 Instructor form | Original assignment form | Submission not confirmed |
| 3 Tested tools report | TECHNICAL_REPORT.md, EXPERIMENTS_UPDATE.md | Real bounded trials recorded |
| 4 Scope of Work | SOW.md | Present |
| 5 SRS | SRS.md | Present |
| 6 Use cases | USE_CASES.md | Present |
| 7 Components | ARCHITECTURE.md | Present |
| 8 Low-level class/sequence diagrams | UML.md | Present |
| 9 Test strategy | TEST_STRATEGY.md | Present; five manual checks; candidate CI/E2E passed; 37 new live DB checks passed; new regression pending |
| 10 KISS web demo | client/, db/, supabase/ | Protected hosted prototype; five manual checks reported |
| 11 In-class demo | DEMO_RUNBOOK.md | Rehearsal and presentation pending |
| 12 Conclusions | CONCLUSION.md | Results and limitations documented |

## Functional mapping
| Feature | Requirements / design | Implementation | Evidence / remaining |
|---|---|---|---|
| Attendance + spreadsheet | FR-01–07,13–14,19–31 / UC-01–06,12 | Gate RPC, QR/GPS, CSV, ONNX | Prior SQL 15/15; manual checks reported; hosted automatic loading and named CSV verified; sequential last-seat test passed; separate concurrent CI check added |
| Real-time / after-class feedback | FR-08–09,18 / UC-07 | ClassroomWorkflows, RLS | Prior open feedback checks; closed feedback stored and lecturer visibility confirmed; no-refresh feedback not independently recorded |
| On-the-spot poll | FR-10–12 / UC-08–09 | ClassroomWorkflows, poll tables | Earlier isolated E2E and RLS; live poll and vote reported; duplicate and closed poll rejection verified in current SQL suite; no-refresh/tally not independently recorded |
| Video summary | FR-15 / UC-10 | GeminiLecturePanel, Edge Function | Hosted lecturer HTTP 200; timestamps unverified |
| Student and lecturer homework review | FR-16 / UC-11 | GeminiHomeworkPanel, operation-specific authorization | Hosted lecturer HTTP 200 and 3/3 known defects; student access live acceptance reported successful |
| KISS smartphone / real demo | FR-17,18,30 / all | HTTPS responsive UI | Physical phone and instructor access must be confirmed |

No claim of actual form submission, live class presentation, broad model accuracy or complete security audit is made.
