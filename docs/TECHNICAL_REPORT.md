# ClassFlow – Technical Tools Evaluation Report

**Project:** ClassFlow – Web-Based Teaching Tool  
**Status:** Representative tool trials complete; QR/GPS device validation pending (2026-11-29)  
**Purpose:** Evaluate and validate technologies for the ClassFlow prototype.

## 1. Evaluation Objectives

The objective of this report is to evaluate existing technologies for developing a web-based classroom management system.

The evaluation focuses on feasibility, implementation complexity, maintainability, cost, security, and suitability for live classroom demonstrations.

## 2. Evaluation Criteria

The technologies are evaluated according to:

- Functional suitability
- Ease of development and integration
- Security and access control
- Performance and reliability
- Cost and availability
- Maintainability and extensibility

## 3. Frontend Evaluation

**Selected candidate:** React + TypeScript + Vite

**Alternatives considered:** Vanilla JavaScript and Next.js.

### Practical Experiment

A React application was created using Vite and TypeScript.

The development server started successfully, and the production build completed without errors.

**Observed result:**

- Vite version: 8.3.8
- Modules transformed: 20
- Production build time: 341 ms
- Build result: PASS

**Conclusion:** React, TypeScript, and Vite are technically feasible for the ClassFlow frontend.

## 4. Database and Authentication Evaluation

**Selected candidate:** Supabase

**Alternative considered:** Firebase

### Practical Experiment

A Supabase project was created with two database tables:

- `class_sessions`
- `profiles`

A sample classroom session was inserted and retrieved successfully.

Authentication was tested using an email/password account.

### Security Experiment

Row Level Security was enabled.

The following authorization scenarios were tested:

- Lecturer role verification: PASS
- Lecturer session insertion: PASS
- Student session insertion rejection: PASS

The student insertion attempt returned PostgreSQL error `42501`, indicating that the RLS policy rejected the operation.

These tests were performed using simulated authenticated database roles in the SQL Editor.

### Frontend Integration Experiment

The React application was connected to Supabase using the official JavaScript client.

The application successfully:

- Authenticated a lecturer.
- Retrieved the lecturer's role.
- Retrieved classroom session data.
- Displayed the results in the browser.

**Conclusion:** Supabase is a feasible candidate for authentication, persistent storage, and role-based authorization.

## 5. Limitations

The following capabilities have not yet been verified:

- Realtime updates across multiple devices.
- Classroom-scale concurrent usage.
- People counting from classroom images.
- AI-based lecture summarization.
- LLM-based homework evaluation.
- Full security and privacy testing.

## 6. Preliminary Technology Decisions

| Component | Candidate | Status |
|---|---|---|
| Frontend | React + TypeScript | Validated |
| Build tooling | Vite | Validated |
| Database | Supabase PostgreSQL | Basic validation passed |
| Authentication | Supabase Auth | Basic validation passed |
| Authorization | PostgreSQL RLS | Basic validation passed |
| Realtime communication | Supabase Realtime | Pending |
| People counting | Existing computer vision model | Pending |
| Lecture summarization | Transcription + LLM | Pending |
| Homework review | Existing LLM service | Pending |

## 7. Next Experiments

1. Verify database updates between two active clients.
2. Evaluate people-counting tools using provided classroom images.
3. Evaluate transcription and lecture summarization.
4. Evaluate LLM-based homework review.
5. Record comparisons, measurements, limitations, and final technology decisions.

## 8. Preliminary Conclusion

The initial experiments demonstrate that React, Vite, and Supabase can support the basic technical requirements of the ClassFlow prototype.

Further testing is required before making final decisions regarding realtime functionality, computer vision, and AI integration.
## Realtime Communication Experiment

**Technology:** Supabase Realtime – Postgres Changes

**Objective:** Verify that changes to classroom session data can be reflected in the React interface without refreshing the page.

**Procedure:**

1. Enabled Realtime publication for the `class_sessions` table.
2. Subscribed to database changes using the Supabase JavaScript client.
3. Confirmed that the subscription reached `SUBSCRIBED` status.
4. Updated a sample session's status through the Supabase SQL Editor.
5. Observed the updated status in the React application.

**Observed result:** PASS

The session status changed from `open` to `closed` automatically, without a browser refresh.

**Limitations:** The experiment used a single authenticated browser client and a database update performed through the SQL Editor. Multi-user concurrency, high-frequency updates, and classroom-scale performance have not yet been evaluated.

**Conclusion:** Supabase Realtime is suitable for further evaluation as the mechanism for live attendance, feedback, and polling updates in ClassFlow.

## 2026-11-29 — Final tool evidence index
The early 'Pending' entries above are historical. See `EXPERIMENTS_UPDATE.md` for the independently reviewed CS50 video summary (6/6 checked key facts), synthetic Java homework review (3/3 planted defects identified), and YOLO classroom sample. See `RLS_ACCEPTANCE.md` for **18/18** prior Supabase simulated RLS tests; those apply to the old direct attendance insert scheme. GitHub Actions verified frontend build/lint, mocked Python AI and YOLO APIs, Java fixture tests, and **15/15** QR/GPS acceptance scenarios on **isolated PostgreSQL 16**. This CI test proves SQL migration and simulated behavior on a mock schema, not the actual Supabase target or phone GPS. Real Supabase v2 migration and Android HTTPS E2E remain pending.


## Architecture revision — 2026-11-30: one website, no dedicated AI server

Initial generic browser detectors (COCO-SSD and MediaPipe) undercounted the representative classroom photo; task-specialized YOLOv8s head detection gave 36 raw detections against 35 definite / roughly 38 manually estimated people. Python/FastAPI provided the initial CPU proof of concept. Gemini Files and homework adapters proved bounded feasibility locally. The subsequent hosted Python candidate added authorization but required separate compute, deployment, and moving classroom photos to a server. We chose to retain the original model and move its inference to ONNX Runtime Web (WASM), in an isolated worker, with rectangular letterboxing, RGB normalization, confidence filtering, IoU 0.7 NMS and original-image coordinates. The original PyTorch implementation remains the comparison baseline. Gemini lecture summary and rubric-based homework review move to the existing Supabase Edge Functions infrastructure; Google still runs the model. This avoids a permanent Python service and keeps photos on the lecturer device. No model replacement or accuracy claim is made. The exact ONNX checkpoint, license and human-reviewed parity/timing measurements are still required; the browser may select the locally exported file without distributing it. See `BROWSER_AI.md` for evidence and verification. The previous hosted Python proposal is superseded, not deleted from history.


### Hosted browser acceptance observation (lecturer, 2026-11-30)
The original one-class checkpoint was exported to ONNX (44,572,809 bytes). The lecturer reports that on the hosted Vercel site the representative classroom image yielded 36 detections, visually the same people as the original 36-detection Python trial, with approximately 15 seconds elapsed. The lecturer also confirmed that updating the attendance count worked. This supports practical feasibility on one image and one device; the timing is approximate and not a controlled benchmark. No independently annotated box-level precision/recall, second-image parity, or separate cold/warm timings have been established. Automatic model loading is still pending checkpoint redistribution/license review. Gemini live acceptance remains pending.
