# ClassFlow — Scope of Work (SoW)

**Course:** Introduction to Software Engineering (OOP / OOD)  
**Assignment:** Ex2 — Vibe Coding & Deep Designing: Web-based Teaching Tool  
**Document version:** 2.0 — finalized target scope and demo boundaries (2026-11-29)  
**Status:** Complete target design; v2 code and isolated CI passed. Live Supabase migration and Android HTTPS check remain pending.

## 1. Purpose and problem

ClassFlow is a proposed browser-based tool to streamline participation and teaching activities in a classroom. The assignment is primarily a **software design challenge**: the project must define a realistic, testable system and demonstrate a working, simple web application in class. Reusing or composing existing tools is encouraged.

The highest-priority problem is **attendance**: make it simple for students to register, allow lecturers to assess how many people are present (including exploring photo-based counting), and supply spreadsheet-compatible attendance details. Other requested areas are student feedback, ad-hoc polls, automated lecture-video summaries, and LLM-assisted homework reviews.

## 2. Objectives and success criteria

1. Define the complete system concept for all five instructor-requested feature areas.
2. Produce coherent requirements, user stories, architectural components, detailed class/sequence diagrams, and a test strategy.
3. Build or compose a smartphone-friendly, runnable web prototype for an approximately ten-minute in-class demonstration.
4. Prioritize an end-to-end attendance workflow and a usable spreadsheet export.
5. Investigate candidate tools through hands-on trials; report results and limitations rather than assuming tool capabilities.
6. Protect participant information in source control, public demos, and external tool experiments.

**Success is demonstrated by evidence:** a reproducible run, explicit acceptance tests, a documented tool trial, and design artifacts consistent with the prototype. Items still planned must be clearly marked as such.

## 3. Stakeholders and users

- **Student:** joins a class activity from a smartphone browser, registers attendance, submits feedback, and responds to polls.
- **Lecturer:** opens sessions, reviews attendance and feedback, creates polls, exports records, and reviews AI-assisted outputs.
- **Developer / evaluator:** inspects the repository, documents, tool comparisons, test evidence, and live demo.

## 4. Work packages and delivery scope

| ID | Capability / work package | Planned demonstrable scope | Verification evidence |
| --- | --- | --- | --- |
| WP-01 | Course/session and attendance | Open/close a session; session link or QR entry; identify a participant using a defined prototype flow; prevent duplicates; show lecturer attendance; export spreadsheet-compatible CSV | Register once; duplicate attempt; closed session; compare exported rows to known fixture |
| WP-02 | Photo-based headcount | Hands-on trial of a reusable people-counting tool on supplied sample images; document error cases; integration into the UI is conditional on feasibility | Manually counted subset vs tool counts; limitations recorded |
| WP-03 | Student feedback | Submit a comment/suggestion for a session; display it in lecturer view | Submit, retrieve, invalid/empty input tests |
| WP-04 | Live polls | Lecturer creates a single-choice poll; participant votes; lecturer sees totals; handle duplicate submissions | Known-vote fixture and duplicate/closed-poll tests |
| WP-05 | Lecture summaries | Design upload → speech-to-text/transcript → summary flow; conduct a bounded trial with a suitable tool if feasible | Trial input, output, human review, limitations; not assumed to be a complete service |
| WP-06 | Homework review | Define submission/rubric → LLM feedback flow and safeguards for comparisons; conduct a bounded trial on approved/synthetic examples if feasible | Review output checked against a reference evaluation; limitations documented |
| WP-07 | Cross-cutting UX, data, tests | Responsive student pages, lecturer view, persistence appropriate to prototype, and basic validation | Browser/phone smoke tests, unit/integration tests, setup instructions |
| WP-08 | Engineering documentation | README, tool report, this SoW, SRS, use cases, components, class and sequence diagrams, test strategy and conclusions | Documents exist, agree with requirements, and match demonstrated behavior |
| WP-09 | Demo and submission | Reproducible demonstration of working features and submission through instructor's form | Demo rehearsal, repository check, submission confirmation |

**Scope-control rule:** The instructor names all five feature areas, but does not explicitly specify a separate minimum implementation depth for each. Our baseline prioritizes WP-01, WP-03, and WP-04 as prototype workflows; WP-02, WP-05 and WP-06 as real experiments plus detailed design. If experiments prove easy to integrate, they may be added to the prototype. Any deviation and its evidence will be disclosed.

## 5. Explicit exclusions

The current prototype does **not** aim to deliver:

- Native Android/iOS apps or a complete learning-management system.
- Moodle/Zoom/Google Classroom integration or institutional single sign-on.
- Face recognition, biometric identity verification, or automatic identification of individuals from class photos.
- A production-ready security, scalability, monitoring, payment, or deployment platform.
- Authoritative automated grading or unauthorized disclosure of other students' submissions.
- Guaranteed accurate photo counts, transcripts, summaries, or AI-generated feedback.

These are project decisions, not claims that the instructor forbids them.

## 6. Constraints, assumptions, and dependencies

**Assignment constraints:** smartphone-accessible web experience; KISS; realizable design; a runnable/composable demo for approximately ten minutes; no requirement to integrate institutional systems; hands-on testing for proposed tools.

**Inputs available:** instructor-provided participant spreadsheets, classroom photographs, and a short video. Representative homework repositories/examples must be sourced or replaced with synthetic fixtures before WP-06 trials.

**Assumptions to validate:** availability of a permitted web hosting/demo approach; approach to participant identity; language support and pricing for AI tools; permission to process or display instructor data; reliability of connectivity in the classroom.

**Dependencies:**

1. Confirm scope and acceptance criteria before committing to technology choices.
2. Try candidate frameworks/tools before fixing implementation architecture.
3. Specify data fields and authorization rules before building attendance and polling persistence.
4. Implement a minimal lecturer–student workflow before optional AI integrations.
5. Write/update class and sequence diagrams to match chosen components and tested behavior.
6. Run a clean environment smoke test and complete documentation before final demo/submission.

## 7. Acceptance criteria and quality gates

- **AC-01 Attendance:** each `(session, participant)` pair has at most one attendance record; a duplicate request is handled deterministically.
- **AC-02 Session rules:** invalid or closed sessions do not accept new registrations according to the chosen model.
- **AC-03 Export:** downloaded CSV can be opened in a spreadsheet and agrees with known synthetic participant/attendance fixtures.
- **AC-04 Polls:** counts equal accepted votes; duplicate/invalid votes are handled as documented.
- **AC-05 Feedback:** a nonempty message is attached to the correct session and visible to the lecturer.
- **AC-06 UX:** the main student flow is executable on a smartphone browser and the lecturer view on a laptop browser.
- **AC-07 Photo experiment:** measurements on a manually reviewed subset are reported; a count is clearly distinguished from individual attendance.
- **AC-08 AI trials:** outputs are evaluated against source/reference material; factual errors, privacy and limitations are documented.
- **AC-09 Engineering:** documents and UML match actual boundaries, all high-priority tests are run, and the demo can be started using the README instructions.
- **AC-10 Presentation:** working functionality can be demonstrated in approximately ten minutes; incomplete features are labeled honestly.

Numeric performance/accuracy thresholds are **not invented** in this document; they will be set, where justified, in the SRS after initial tool measurements.

## 8. Privacy, security and data handling

- Use synthetic or de-identified sample records in repository tests and public demos.
- Do not commit the instructor's real participant lists, identifiable class imagery, video, API keys, or passwords to a public repository.
- Restrict lecturer-only actions and define an explicit prototype student identification approach.
- Do not upload identifiable recordings or submissions to third-party AI services without appropriate authorization.
- Comparison across students' work must use permitted materials and avoid revealing private content.

## 9. Risks and mitigation

| Risk | Impact | Response |
| --- | --- | --- |
| Too many features for a solo prototype | Incomplete core or documentation | Prioritize attendance end-to-end; keep bounded experiments isolated |
| QR link can be shared outside class | False attendance | Clearly state trust model, use session expiry/validation, do not claim proof of physical presence |
| Photo occlusion/angle/lighting | Incorrect headcount | Compare with manual counts and report uncertainty |
| AI hallucination or weak Hebrew transcription | Misleading outputs | Human reference evaluation; label AI results as advisory |
| Personal data exposure | Privacy breach | Local/synthetic fixtures, .gitignore, access controls, authorized processing only |
| Deployment/network failures | Demo breaks | Test target environment, maintain a reproducible local demo and prepared sample inputs |
| Docs diverge from code | Unverifiable design | Update documents/tests at each stable checkpoint |

## 10. Outputs required by the instructor

1. Repository + README defining the problem and scope.
2. Submission through the specified form.
3. Technical tools report with real-life trials.
4. SoW document (this file).
5. SRS document.
6. Main use cases / client stories.
7. Main software components.
8. Low-level class diagrams and sequence diagrams.
9. Testing strategy addressing the designed components.
10. Composed/implemented KISS web demo.
11. In-class demo (~10 min).
12. Short written conclusion/results.

## 11. Change control and definition of done

Any scope change should record: requirement affected; rationale; impact on design, tests and demo; and current status. Prefer small, testable commits. A work package is **done** only when its stated evidence exists, documentation reflects reality, and known limitations are recorded.

## 12. Open decisions in the initial baseline (resolved in v2 below)

- Technology stack, hosting/local demonstration method, and persistence solution.
- Participant identification and lecturer access model.
- Choice of people-counting approach and its feasible accuracy.
- External AI providers, cost, permissions and acceptable data handling.
- Final live-demo coverage and fallback behavior.

**Next activity:** technical-tool evaluation and a small runnable feasibility test, followed by a more precise SRS and UML design.


## V2 design baseline and closed deployment decision — 2026-11-29

The initial version 0.1 planning statements above describe the **first iteration**; they are superseded for QR/GPS/capacity by [IDEAL_SYSTEM_DESIGN.md](IDEAL_SYSTEM_DESIGN.md), [PROTOTYPE_IMPLEMENTATION_DESIGN.md](PROTOTYPE_IMPLEMENTATION_DESIGN.md), [SCREEN_FLOWS.md](SCREEN_FLOWS.md) and [DEPLOYMENT_ADR.md](DEPLOYMENT_ADR.md).

**Additional WP-10:** implement QR-based attendance with explicit GPS permission, lecturer-confirmed YOLO/manual cap, atomic final-seat enforcement, student cancellation/correction requests, lecturer manual corrections and history, readable attendance report. Target: HTTPS student web and protected service API; demo: one-class Supabase + laptop ML. A signed-in phone E2E check and new SQL acceptance tests are required; **the prepared SQL migration is not evidence that these behaviors have been deployed**.

Other scope decisions: no production-wide enrollment/SSO/face recognition, no automatic grading, no public unauthenticated AI service. The student-facing Web remains available without an installed native app; streaming/hosting can be selected independently of React.


### Resolved decisions (v2)
Selected React/Vite, Supabase Auth/Postgres/RLS, local YOLO and Gemini AI experiments. The ideal HTTPS frontend and protected ML backend are specified in `IDEAL_SYSTEM_DESIGN.md`; the prototype's specific API and user screens are in `PROTOTYPE_IMPLEMENTATION_DESIGN.md` and `SCREEN_FLOWS.md`. Short-lived QR/GPS check-in is subject to lecturer-confirmed photo/manual capacity, transactional quota, corrections and audit. The local server is a demo deployment choice rather than a permanent browser requirement. Remaining tasks are applying SQL to the actual test project, physical mobile acceptance, and the ten-minute presentation, not unresolved system design.
