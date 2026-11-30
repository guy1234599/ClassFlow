# ClassFlow — Web-Based Teaching Tool

Introduction to Software Engineering (OOP/OOD) · Ex2: Vibe Coding & Deep Designing

## Problem and scope
Classroom participation is spread across several tools. ClassFlow combines attendance, feedback, polls, lecture summaries and homework review in one responsive web application. Attendance is the main feature: a lecturer estimates the number of students from a photo, confirms the capacity, opens a QR invitation and exports named attendance records. Students use a phone browser without installing an application.

## Features
- Lecturer: create/open/close sessions, review feedback, create polls, inspect votes, count heads, confirm capacity, generate expiring QR codes, handle corrections and export named CSV.
- Student: sign in, scan QR, grant location permission, register once, cancel or request a correction, vote, send feedback during or after class and compare permitted source files against a rubric.
- Lecture summaries and homework comparisons use Gemini through an authenticated Edge Function. Results are drafts, not verified grades or transcripts.

## Architecture
React/TypeScript/Vite on Vercel; Supabase Auth, PostgreSQL, RLS, Realtime and database RPCs; YOLOv8s head detection exported to ONNX and executed in a browser worker; Gemini through Supabase Edge Functions. No permanent Python server is required. Python code in server/ documents earlier experiments.

[Private preview](https://classflow-v2-git-feat-ex2-automatic-model-guygg197-8335.vercel.app) requires authorized Vercel access and a separate ClassFlow account. Public distribution and instructor access are separate release decisions.

## Run locally
Requires Node.js, npm and an authorized Supabase project. In client/, copy .env.example to .env.local and configure the project URL and publishable key. For a fresh database use the schema and role prerequisites in [attendance rollout](docs/ATTENDANCE_V2_ROLLOUT.md), then db/proposed_features.sql, db/attendance_v2.sql and db/feedback_after_class.sql, then db/classroom_realtime.sql. Do not run the mock schema on Supabase.

```sh
cd client
npm ci
npm run build
npm run dev
```

The versioned ONNX asset loads automatically. Configure GEMINI_API_KEY only in Supabase Edge Function secrets; deploy supabase/functions/classflow-ai/index.ts and allow the exact frontend origin. Never commit keys. QR location checks require HTTPS on a phone.

## Design and verification
| Artifact | File |
|---|---|
| Scope | [SoW](docs/SOW.md) |
| Requirements | [SRS](docs/SRS.md) |
| Use cases | [Use cases](docs/USE_CASES.md) |
| Components | [Architecture](docs/ARCHITECTURE.md) |
| Low-level diagrams | [UML](docs/UML.md) |
| Tool trials | [Technical report](docs/TECHNICAL_REPORT.md) |
| Test design and evidence | [Testing strategy](docs/TEST_STRATEGY.md) |
| Requirement coverage | [Traceability](docs/TRACEABILITY.md) |
| Deployment | [ADR](docs/DEPLOYMENT_ADR.md) |
| Security | [Security](docs/SECURITY.md) |
| Demo | [Runbook](docs/DEMO_RUNBOOK.md) |
| Results | [Conclusion](docs/CONCLUSION.md) |

## Limitations
One-class prototype: no institutional integration, course enrollment isolation, facial identification, tamper-proof GPS or automatic grading. After-class feedback requires connectivity. Model accuracy and summary timestamps require human verification. Google provider quotas and video size/time limits apply. Model redistribution and third-party notices require review before broader release. No private class materials or credentials should be published.

## Status
Both hosted lecturer Gemini operations returned HTTP 200 on 30 November. The original photo produced 36 detections in browser inference. Automatic model loading passed local acceptance and is deployed in a protected preview. The operator confirmed automatic hosted inference, student homework review, closed-session feedback, a basic poll/vote and named CSV export. The CSV was matched to its database record. See traceability and testing strategy for remaining automated checks, unrecorded edge cases and submission gates.

## AI-Assisted Development Disclosure

In accordance with the assignment's Vibe Coding and Deep Designing approach, ChatGPT was used extensively throughout the development of ClassFlow, including software design, code generation, component integration, debugging, documentation, and automated testing.

The development process included evaluation of technical alternatives, practical experiments, iterative refinement, and manual validation of the application's functionality.

The author directed the development process, defined requirements, made and approved design decisions, performed practical acceptance tests, and assumes responsibility for the final submitted system.

AI-generated outputs were subject to review and testing rather than being accepted solely on the basis of generated responses.
