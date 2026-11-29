# ADR-009 — Target cloud architecture vs demonstration environment

**Date:** 2026-11-29 · **Status:** Accepted as *design*, environment rollout pending.

## Context
The lecturer asks for a KISS web application usable by students on smartphones and a real ten-minute in-class demonstration. The existing React/Vite website, Supabase cloud backend and localhost-only FastAPI/YOLO/Gemini prototype already demonstrate technical feasibility. A phone on the university Wi-Fi could not reach the laptop's plain HTTP Vite server, and Windows Firewall was on a Public network profile. Critically, browser Geolocation is a secure-context capability; a LAN IP over HTTP must not be treated as a reliable GPS demo route.

## Decision
1. **Production design:** HTTPS-hosted React client; Supabase Postgres/Auth/RLS and locked database RPC for identity+QR+GPS+capacity; separate authenticated Python ML backend/worker when required; cloud file jobs with approved retention and token protection. The host of the static frontend is replaceable.
2. **Actual Ex2 demonstration:** HTTPS-hosted static student UI + Supabase for login and QR/GPS/attendance/polls/feedback, while the lecturer can demonstrate YOLO/Gemini from the existing local machine and save the approved aggregate count in the cloud database. This is an explicitly disclosed hybrid demo, **not** a public Python API.
3. **Reason:** core live attendance can function on every HTTPS-capable smartphone without keeping YOLO running, while ML inference remains a separately reusable and tested service; avoids unnecessary production deployment complexity for a design-first assignment.
4. **Security gates before broader deployment:** verify Supabase access tokens server-side on ML API, lecturer course ownership, rate limits, quota handling, file scanning, signed uploads, private retention, CORS, ingress TLS, secrets and provider licensing; constrain data to enrolled courses, not demo-wide lecturer powers.
5. **Failure fallback:** explicit manual lecturer attendance adjustment with audit for GPS/QR failures; no silent geofence bypass. Prepared evidence may accompany a live demo but must not be misrepresented as live execution.

## Consequences
- No rewriting current React/Supabase core; new QR/GPS/capacity business rules belong in database RPCs rather than the local Python process.
- Public static Vite build must not assume its dev proxy `/api/gemini` or `/api/headcount` exists. Lecturer's localhost web retains AI panels for experiments. Distinct environment flags and API URLs document this.
- The QR code URL needs a configured HTTPS public origin for real phone GPS; geolocation and the QR must be tested with a physical device.
- Existing AI API cannot safely be exposed via `--host 0.0.0.0`; local-only is an operational choice for experiments, not ideal end-state architecture.
- Additional cost, provider quotas and latency arise only if a later production deployment hosts ML inference and media processing.

## Rejected alternatives
- **Permanent localhost-only architecture:** does not meet convenient multi-user classroom access.
- **Expose Vite and unauthenticated Python on the university Public Wi-Fi:** unsafe, unreliable, and incompatible with reliable GPS HTTPS preconditions.
- **Deploy YOLO and full media backend immediately solely for Ex2:** costly and risky relative to explicit deliverables; design first and validate bounded experiments.