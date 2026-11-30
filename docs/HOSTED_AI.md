# Unified website — authenticated remote AI candidate

> Historical rollout reference. Current implementation and acceptance status: [ARCHITECTURE.md](ARCHITECTURE.md), [DEPLOYMENT_ADR.md](DEPLOYMENT_ADR.md), [TRACEABILITY.md](TRACEABILITY.md). Older local-server or pending-migration descriptions are not current deployment instructions.


The existing frontend stays on Vercel. The same three Python endpoints run on an HTTPS container host, using `server.hosted_ai:app`, never the unauthenticated local entrypoint. Vite dev retains its existing localhost proxy. No database migration is required. The browser forwards a Supabase access token only to the configured HTTPS origin; the backend verifies it with Supabase Auth and reads the caller's profile under RLS. Requests fail closed, with explicit CORS, bounded uploads and demo-scale per-process rate/concurrency limits. All three original model adapters are retained.

## Deployment prerequisites
- Choose a container host with adequate CPU/RAM for PyTorch and the original checkpoint, with HTTPS and request sizes/timeouts sufficient for the 25 MiB video. No paid resource without owner approval.
- Provide the original authorized `v8s-head.pt` at a mounted path accessible to the container user; set `CLASSFLOW_HEAD_MODEL_PATH` if different. Do not commit the model, use a substitute, or distribute without reviewing the checkpoint/runtime license.
- Set server-side `CLASSFLOW_SUPABASE_URL`, `CLASSFLOW_SUPABASE_PUBLISHABLE_KEY`, `CLASSFLOW_ALLOWED_ORIGINS` (comma-separated exact frontend HTTPS origins), `GEMINI_API_KEY`, and optionally `CLASSFLOW_GEMINI_MODEL`. Never place the Gemini key in VITE variables or Git.
- Set Vercel `VITE_CLASSFLOW_AI_ORIGIN` to the verified HTTPS backend origin; redeploy the candidate. Until configured the public AI controls stay disabled.
- Cloud photo processing changes the privacy boundary: only synthetic/authorized fixtures for the demo. Do not use real identifiable student data without approval.
- Verify lecturer and student access against actual Supabase and verify the provider limits, model checksum, live inference and full integrated browser scenario before marking the deployment complete.

## Short acceptance sequence
1. Run existing build/lint, API mocks, Java, PostgreSQL and browser CI; new hosted guard tests cover missing tokens, denied role, Auth outage, payload limit, validation and rate limit.
2. Real hosted smoke: anonymous/student denied, lecturer authenticated, model present; YOLO image count and bounding boxes, approved count saved into attendance gate, phone QR check-in and quota rejection.
3. Gemini approved short MP4 and synthetic Java pair, review output against known reference and rubric; verify malformed inputs/provider failures.
4. Check named CSV, polls/feedback and correction flow using existing automated tests plus one actual lecturer/student session. Record live results separately from mocks.

Status: code candidate only; hosting, actual checkpoint, secrets, live provider calls and deployed acceptance not yet verified. The in-memory rate limit is per process, not a distributed production limiter.
