# ClassFlow — Web-Based Teaching Tool

**Course:** Introduction to Software Engineering (OOP / OOD)  
**Assignment:** Ex2 — Vibe Coding & Deep Designing  
**Project status:** Full v2 target design and demo interface specified; local YOLO/Gemini and attendance proofs completed. QR/GPS feature branch code and PostgreSQL CI passed; actual Supabase migration and Android HTTPS acceptance pending.

## 1. Problem Statement

Classroom activities are often spread across separate tools, making it harder for lecturers to track attendance, collect timely feedback, run quick polls, and review learning materials. Students also need a straightforward way to participate from their phones without installing a dedicated mobile application.

ClassFlow is a proposed, lightweight, web-based teaching tool that brings these activities into a single interface. The assignment emphasizes **software design and demonstrable feasibility** over writing code from scratch.

## 2. Project Goals

1. Make student attendance registration simple and provide lecturers with usable attendance reports.
2. Support in-class and asynchronous student feedback.
3. Allow lecturers to create quick polls and view results.
4. Investigate machine-learning-assisted summaries of recorded lessons.
5. Investigate LLM-assisted review of homework, including comparisons where appropriate and permitted.
6. Demonstrate an end-to-end, smartphone-friendly web prototype in class.

**Highest-priority capability:** attendance management, including investigating photo-based counting and spreadsheet export.

## 3. Intended Users

- **Student:** accesses the teaching activities through a smartphone browser, registers attendance, submits feedback, and responds to polls.
- **Lecturer:** manages classroom sessions, reviews attendance and feedback, creates polls, and accesses AI-assisted outputs.

## 4. Proposed Scope

The following table is the team's **initial implementation plan**, not an assertion that functionality is already complete.

| Capability | Planned prototype / evidence |
| --- | --- |
| Attendance registration | Open a class session; allow a student to register once; display the attendance list; export CSV. A QR code may provide the entry link. |
| Photo-based attendance estimation | Evaluate an existing people-counting tool against the supplied classroom photos; document accuracy and limitations. Photo counts are not identity verification. |
| Student feedback | Submit comments or suggestions tied to a session; display them to the lecturer. |
| Live polls | Create a simple multiple-choice poll, submit one response per participant, and display results. |
| Lecture video summaries | Design the processing flow and carry out a bounded experiment with an existing tool, if feasible. |
| LLM homework review | Define an input/output contract and evaluate an existing model using example submissions, if feasible. |

All five requested feature areas will be addressed in the design. The **actual demo coverage** will be documented based on verified working functionality, not assumptions.

### Out of scope for the prototype

- Native Android or iOS applications.
- Full Moodle, Zoom, or institutional identity-system integration.
- Facial recognition or biometric identification of students.
- A production-grade university-wide learning management system.
- Automatic grading presented as an authoritative replacement for lecturer assessment.

## 5. Representative User Journey

1. A lecturer opens a class session.
2. A student visits a mobile-friendly session link (potentially via QR code).
3. The student registers attendance; the system handles duplicate attempts.
4. The lecturer views attendance and exports a spreadsheet-compatible CSV.
5. The lecturer opens a poll; students respond from their phones.
6. Students submit feedback; the lecturer reviews it.

This is a **target workflow** to validate during prototype development.

## 6. Initial Design Principles

- **KISS:** few steps for the student and a clear lecturer dashboard.
- **Separation of concerns:** UI, application logic, domain rules, and storage/external services are kept distinct.
- **Modularity:** AI and image analysis are replaceable components, rather than tightly coupled to the core application.
- **Traceability:** every important requirement maps to a design element and a verification test.
- **Reuse first:** evaluate and reuse suitable libraries or tools; record practical experiments in the technical report.
- **Privacy by design:** use synthetic data in public examples; avoid publishing actual student names or email addresses; limit access to class records.

## 7. Data and Sample Materials

The instructor supplied sample class photographs, a short video, and participant spreadsheets for exploration and testing. Such materials are **not automatically authorized for public redistribution**. Raw student lists and identifiable photos/videos must not be added to a public repository without appropriate permission. Synthetic fixtures should be used for publicly shared tests and demos.

## 8. Architecture (Proposed)

The intended architecture has four conceptual parts:

- **Presentation:** mobile student interface and lecturer dashboard.
- **Application services:** class-session workflows, attendance, polls, feedback, and authorization.
- **Domain model:** students, sessions, attendance records, polls, votes, and feedback.
- **Infrastructure:** data persistence, CSV export, image analysis, and optional AI adapters.

React/Vite, Supabase Auth/PostgreSQL/RLS, local FastAPI/YOLO and Gemini adapters have been selected and tested at prototype level. [DEPLOYMENT_ADR.md](docs/DEPLOYMENT_ADR.md) defines the intended HTTPS web deployment and explicitly separates it from the current local ML demo.

## 9. Verification Approach

The prototype will be evaluated with unit, integration, and end-to-end scenarios where applicable. Core acceptance checks include:

- One attendance record per student per session, including duplicate-attempt handling.
- Rejection of invalid/closed-session actions according to the selected access model.
- Correct attendance export for a known synthetic sample.
- Valid poll counting and rejection/handling of duplicate votes.
- Feedback appearing in the correct lecturer session.
- A complete demo using a smartphone browser and lecturer view.
- For AI and image experiments, comparison against manually checked examples with limitations documented.

Detailed test cases and results belong in the testing strategy/report.

## 10. Required Project Deliverables

The assignment calls for:

1. Repository and README defining the problem and scope.
2. Submission using the instructor's form.
3. Technical-related tools report supported by hands-on testing.
4. Scope of Work (SoW).
5. Software Requirements Specification (SRS).
6. Main use cases / user stories.
7. Main software components.
8. Low-level class diagrams and sequence diagrams.
9. Testing strategy addressing the designed components.
10. A composed/implemented KISS web demo.
11. An in-class demonstration (approximately 10 minutes).
12. A short conclusion describing results.

## 11. Running the Application

**Not available yet.** Setup, run, and demo instructions will be added only after the technology stack and a working prototype have been verified.

## 12. Current Status and Open Decisions

**Completed:** target architecture and full UI flows, React candidate, bounded real YOLO/Gemini experiments, 18/18 legacy RLS checks, isolated PostgreSQL 15/15 QR/GPS CI.  
**Next:** actual Supabase v2 migration, named-CSV and QR/GPS physical phone tests, ten-minute rehearsal, and instructor form.

**Updated v2:** key architectural decisions are documented in `docs/IDEAL_SYSTEM_DESIGN.md`, `docs/PROTOTYPE_IMPLEMENTATION_DESIGN.md` and `docs/DEPLOYMENT_ADR.md`. QR/GPS implementation acceptance, hosted HTTPS browser test, named roster and final presentation are still pending.

---

*This README is a living project document. Its status and claims should be updated to match the actual implementation and test evidence.*


## Local YOLO Headcount Demo (candidate branch)

A lecturer-only React panel can upload a JPEG/PNG/WebP to a **local FastAPI/YOLOv8s** service. The API returns bounding boxes and an anonymous count; the lecturer can correct the total and download a UTF-8 CSV. The model checkpoint is **not** in GitHub. See [YOLO local demo instructions](docs/YOLO_LOCAL_DEMO.md) for safe worktree setup, the existing Python virtualenv, separate Python and Vite terminals, and tests. **Not a production deployment or face recognition.**


## Gemini lecture-summary prototype (optional local demo)

A lecturer can upload a permitted MP4 (up to 25 MB) to request an **unverified** Hebrew/English summary from Gemini. The key stays in the Python server environment, never in React. The video passes through Google's Files API and is deleted when finished; the result remains local to the browser and isn't saved to Supabase. This is not a finished deployment. See [`docs/GEMINI_LECTURE_DEMO.md`](docs/GEMINI_LECTURE_DEMO.md) for setup, limitations, privacy and testing. No API key or real student recording is committed.


## Gemini homework review prototype

Two **authorized or synthetic** single-file source submissions can be compared against a lecturer-supplied rubric via a local-only Python endpoint and the Gemini API. The result is an **unverified draft**, not grading, plagiarism detection, code compilation or a comparison of real student work. See [`docs/GEMINI_HOMEWORK_DEMO.md`](docs/GEMINI_HOMEWORK_DEMO.md). No data is persisted or committed.


## Attendance v2: QR, location and lecturer-confirmed quota
The [full target architecture](docs/IDEAL_SYSTEM_DESIGN.md), [one-class implementation blueprint](docs/PROTOTYPE_IMPLEMENTATION_DESIGN.md), and [cloud/demo ADR](docs/DEPLOYMENT_ADR.md) define the system's design; the new code is a candidate until applied/tested in the actual Supabase project. New SQL migration: `db/attendance_v2.sql` (test project only). It revokes the old direct insert permissions and introduces authenticated locked RPCs for QR+GPS, approved cap, cancellation and audited corrections. **Do not deploy the unauthenticated local Python API publicly.** GPS needs a secure HTTPS student frontend; use `VITE_CLASSFLOW_PUBLIC_ORIGIN` for a real HTTPS join link. New QR renderer is vendored MIT-licensed qrcodejs, so the web build needs no additional npm dependencies.


## Finalized v2 architecture and rollout references

- [Ideal end-to-end system specification](docs/IDEAL_SYSTEM_DESIGN.md)
- [Concrete Ex2 implementation plan](docs/PROTOTYPE_IMPLEMENTATION_DESIGN.md)
- [All lecturer/student interface flows](docs/SCREEN_FLOWS.md)
- [Target versus demo deployment ADR](docs/DEPLOYMENT_ADR.md)
- [QR/GPS Supabase migration and safe rollout instructions](docs/ATTENDANCE_V2_ROLLOUT.md)

**Implementation status:** The React code now has lecturer session creation, tabs, photo-confirmed capacity, expiring QR rendering, GPS check-in, corrections, audit, named CSV and student name editing. Build/CI passed on candidate branch. **Migration SQL is not automatically applied and the new workflow is not certified live until Supabase and physical HTTPS phone acceptance tests pass**. The legacy direct attendance INSERT path must be disabled by the migration before trusting QR/GPS policy.


### HTTPS student web demo (QR + GPS)
Use [HOSTED_WEB_DEMO.md](docs/HOSTED_WEB_DEMO.md) for a tested-architecture static HTTPS frontend deployment procedure (Vite → Vercel or similar) and local lecturer YOLO/Gemini demo integration. `client/vercel.json` and `client/.env.example` provide safe configuration templates. They do not imply an actual deployed site or Supabase migration. The QR/GPS database migration and its 15 SQL test cases passed isolated PostgreSQL 16 CI; real Supabase and phone acceptance are still required.


## Current AI architecture candidate (2026-11-30)

See [BROWSER_AI.md](docs/BROWSER_AI.md). This supersedes the earlier localhost-only and dedicated-host AI designs: browser ONNX head detection and authenticated Supabase Edge Functions for both Gemini features. Live acceptance requires the exact exported model and configured Gemini secret. Earlier deployment/validation statuses are historical.
