# ClassFlow — Gemini lecture-summary proof of concept

**Status:** proposed local-only demo; automated API tests mock Gemini. **Do not label a live Gemini integration as PASS until you run it with a key and permitted sample recording.**

## Purpose and requirements
- Addresses Ex2 requested ML lecture-video summary; the **design-first** assignment does not require production hosting.
- Lecturer uploads an **approved MP4** (maximum 25 MB in this prototype); Python uploads via Google Gemini Files API, waits until ACTIVE, asks for a Hebrew/English structured summary and approximate timestamp anchors, returns a clearly marked **unverified draft**.
- No automatic publishing to students, no local persistent copy, no raw transcript or private video committed to Git. Files API uploads are explicitly deleted in `finally`; Google provider policies and retention still apply.
- No face recognition, no claim to identify attendees, no proof of transcription completeness.
- The API is **not authenticated**, so this service may ONLY run bound to `127.0.0.1` with a trusted local browser/Vite proxy. Do not deploy public-facing without verifying server-side Supabase JWT/lecturer ownership, rate limiting, privacy, and file controls.

## Setup on Windows (PowerShell 5.1)
1. From `C:\Users\Guy\Projects\ClassFlow`, run `git fetch origin`. Your existing worktree `ClassFlow-ex2` is a separate local branch `ex2-demo`. **Do not reset or overwrite local changes**; compare and integrate the new remote commit safely before checking out the modified files.
2. In the worktree root `C:\Users\Guy\Projects\ClassFlow-ex2` open PowerShell. Use the existing virtual environment:
   ```powershell
   $py = 'C:\Users\Guy\Projects\ClassFlow\experiments\.venv\Scripts\python.exe'
   & $py -m pip install -r .\server\requirements.txt
   & $py -m pytest -q .\server\test_headcount_api.py .\server\test_gemini_summary_api.py
   ```
3. Generate your own API key at https://aistudio.google.com/apikey and check whether `gemini-3.1-flash-lite` has an active **Free** quota for your project at https://aistudio.google.com/rate-limit . **Do not paste your key into ChatGPT, client source, screenshots or GitHub**. The free tier is rate-limited and may use submitted content to improve Google products.
4. In the *same server terminal*, set the key using your own local method, for example:
   ```powershell
   $env:GEMINI_API_KEY = Read-Host 'Enter your Gemini API key (keep terminal private)'
   $env:CLASSFLOW_HEAD_MODEL_PATH = 'C:\Users\Guy\Projects\ClassFlow\experiments\v8s-head.pt'
   & $py -m uvicorn server.headcount_api:app --host 127.0.0.1 --port 8000
   ```
   This terminal must remain running; don't use `--host 0.0.0.0`.
5. In a second PowerShell window run:
   ```powershell
   cd C:\Users\Guy\Projects\ClassFlow-ex2\client
   npm.cmd ci
   npm.cmd run build
   npm.cmd run dev
   ```
6. Open the displayed Vite localhost URL, sign in as the demo **lecturer**, select the session, scroll to `AI lecture summary — Gemini`, choose an approved short MP4 and select Hebrew/English. Confirm permission, click Summarize, and review the draft. The first real request may take several minutes.

## Acceptance evidence to capture
- `GET http://127.0.0.1:8000/api/gemini/health` returns configured=true (no key leak).
- Mocked `pytest` tests pass; `npm.cmd run build` and `npm.cmd run lint` pass.
- A **consented/synthetic** clip with known content produces a draft; independently verify at least five statements and any timestamps against the actual video, documenting incorrect/unsupported claims.
- Invalid type, missing permission, missing key, corrupt MP4, >25MB and provider failure are rejected with clear responses; local temp files removed after failures.
- Before the class presentation: test the actual student/lecturer accounts, offline fallback, and video on a second browser if necessary.
- Explicitly label video summarization as prototype, not automatic authoritative lecture notes.

## Architecture / design decisions
`Lecturer React` → `POST /api/gemini/lecture-summary` (Vite localhost proxy) → `FastAPI` → `Gemini Files API` (upload + status polling) → `gemini-3.1-flash-lite` summarization → draft returned → lecturer checks/downloads.

The browser **never gets `GEMINI_API_KEY`**. Model selected by server environment `CLASSFLOW_GEMINI_MODEL`, default `gemini-3.1-flash-lite`. The implementation does not persist files or results in Supabase.

## Limitations and future work
Long lecture videos exceed the demo cap; production requires resumable uploads, progress, background jobs, durable storage (consent), per-user access control, retention policy, upload scanning, rate limiting, queueing, cost monitoring, validation of timestamps against transcripts, and publish/review workflow. Video has no access to classroom identity.

**Do not claim a free quota is universally available:** Google limits differ by region and active project; confirm on AI Studio.

## Model compatibility note (2026-11-28)
A new project key returned HTTP 404 for `gemini-2.5-flash`; `gemini-3.1-flash-lite` answered a real text test and produced a user-shared CS50 lecture summary through ClassFlow. The default was changed to the tested model, but providers may retire models or vary quota by account. Override using `CLASSFLOW_GEMINI_MODEL` and record the model in each experiment.
