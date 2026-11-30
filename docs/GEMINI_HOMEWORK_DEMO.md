# ClassFlow — Gemini homework review and comparison proof of concept

## Status
Candidate local-only integration, **not** automated grading. The model is
**not** called during mocked tests. Real model inference and human verification
must occur before marking this feature complete. Compare only approved or
synthetic submissions.

## Operation
- Lecturer selects two single-file Java/Python/TypeScript/JS/text submissions
  (UTF-8, up to 80 KB each), provides a rubric (1–4000 chars), selects
  Hebrew/English and confirms permission.
- React POSTs to localhost FastAPI; the server calls `gemini-3.1-flash-lite` via
  `google-genai` using the key in the **server** environment only.
- Gemini receives a prompt to review each solution and compare them, cite
  methods/lines and flag unknowns. The output is explicitly a **draft**.
- The service does NOT compile Java or Python, enforce rubric correctness,
  detect plagiarism reliably, rank students for disciplinary use, or store
  submissions or results.
- This endpoint lacks server-side auth and is therefore **localhost-only**;
  deploy publicly only after validating signed Supabase JWTs and lecturer
  course ownership. Do not use sensitive real submissions under the free-tier
  terms without authorization.

## Setup
Follow [`GEMINI_LECTURE_DEMO.md`](GEMINI_LECTURE_DEMO.md) to fetch the updated
branch, install dependencies, set `GEMINI_API_KEY` **in the server PowerShell
terminal**, run local FastAPI and Vite. Use the **lecturer** account, select a
session, scroll to `AI homework review and comparison — Gemini`.

Suggested trial: make two *synthetic* Java files that implement a set-based
registry. Give an explicit rubric requiring duplicate rejection, handling
null values, edge cases, OOP encapsulation, and complexity. Have one version
pass tests and one fail three independently verified tests. Evaluate whether
Gemini correctly identifies those exact issues instead of trusting fluency.

## Acceptance criteria
1. Two valid files + rubric → nonempty comparative report.
2. Evidence from source, cautious language, no fake claim of running code.
3. One-file/empty/wrong-extension/oversized inputs and missing permission are rejected.
4. Missing key, quota failures, provider errors return actionable **sanitized** messages.
5. No key is placed in `client/.env.local` as a Vite `VITE_` variable, source control or UI.
6. At least two synthetic solutions tested with known ground-truth outcomes;
   manually record supported findings, omissions and hallucinations.
7. Do not mark feature complete without real Gemini model test and review.

## Long-term design
A real classroom implementation would require an approved submission repository
(e.g. authenticated course-scoped storage), multi-file repository parsing,
static analysis, sandboxed unit tests, evidence-linked rubric results, human
approval, secure sharing, retention policy and fine-grained authorization.
Admin and self-registration remain Future Work, not Ex2 demo scope.

## First reproducible live trial (2026-11-28)
The synthetic fixture is committed in `tests/fixtures/gemini_homework/`. Upload `AttendanceRegistryA.java` and `AttendanceRegistryB.java`, copy `rubric.txt`, but **never send `RegistryAcceptanceTests.java` to the model**. Run the independent Java tests separately with JDK 21. The user-provided Gemini draft detected all 3 deliberately injected defects; see `docs/EXPERIMENTS_UPDATE.md` for actual 5-test execution results and limitations. This is not evidence of autonomous grading or the safety of uploading private student submissions.
