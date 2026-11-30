# ClassFlow v2 — HTTPS smartphone demonstration deployment

> Historical rollout reference. Current implementation and acceptance status: [ARCHITECTURE.md](ARCHITECTURE.md), [DEPLOYMENT_ADR.md](DEPLOYMENT_ADR.md), [TRACEABILITY.md](TRACEABILITY.md). Older local-server or pending-migration descriptions are not current deployment instructions.


**Date:** 2026-11-29 · **Status:** deployment instructions, not a claim that Vercel is already connected or the site is live.

## Purpose

The professor explicitly asks for a working KISS smartphone **web application** demonstrated in class, not a mandatory public production deployment. However, the new GPS requirement is available in modern browser Geolocation APIs only in secure contexts, so a real phone needs **HTTPS** (a Vite `http://10.*` LAN link is not a dependable GPS implementation). Static HTTPS hosting lets a student use an ordinary phone camera to open the QR link and safely call authenticated Supabase RPCs. The existing Python YOLO/Gemini local model endpoints remain **lecturer-only localhost experiments**, and are intentionally hidden from the public static build.

## Before hosting

1. Apply `db/attendance_v2.sql` to the **test** Supabase project after reviewing its permission and schema changes. Capture results. This breaks the legacy direct attendance INSERT on purpose.
2. Re-run `db/attendance_v2_acceptance.sql` in the same test project, capture count and errors, and test a real authenticated student and lecturer. The CI suite runs this against a minimal isolated Postgres baseline, **not your Supabase project**.
3. Ensure `client` production build passes, and that demonstration data contains **no real student roster or unauthorized lecture/media**. A new public URL is not consent to expose course data.
4. Ensure Supabase **Auth > URL Configuration** is set for the verified hosted origin if its email confirmation/password-reset/redirect flows use redirects (email/password sign-in in the current demo doesn't need OAuth redirect configuration).

## Deploy static frontend with Vercel (one option)

- Import the existing GitHub project `ClassFlow` into Vercel (connecting GitHub requires the user's authorization).
- **Root directory:** `client`. **Framework:** Vite. **Build command:** `npm run build`. **Output directory:** `dist`. No Python server build is required.
- Build environment variables (the values beginning with `VITE_` are public and visible in the browser; do not put secrets in them):

  - `VITE_SUPABASE_URL` = the **test** Supabase project URL.
  - `VITE_SUPABASE_PUBLISHABLE_KEY` = the project's **publishable/anon** client key, never service role.
  - `VITE_CLASSFLOW_PUBLIC_ORIGIN` = full HTTPS URL of the Vercel deployment, with no trailing slash (optional when rendering QR from the hosted site; required when generating a public QR from the localhost lecturer UI).
  - `VITE_CLASSFLOW_ENABLE_LOCAL_AI` = `false` for the hosted build.

- Deploy the feature branch in a preview environment for testing. Use only a non-sensitive test dataset. Confirm you can open `https://<your-domain>/` on a phone on cellular data, not just the laptop Wi-Fi.

## Lecturer desktop + student phone together

The lecturer may demonstrate the YOLO/Gemini UI locally at `http://localhost:5173` with Python running at loopback `127.0.0.1:8000`. Set `VITE_CLASSFLOW_PUBLIC_ORIGIN` in the lecturer laptop `client/.env.local` to the **verified HTTPS URL** created above; restart Vite. The **QR rendered by the local lecturer screen opens the hosted HTTPS student site** carrying the short-lived token. Both browsers use the **same Supabase project and test session**, so when the lecturer approves YOLO's corrected count, it is persisted in Postgres; student QR/GPS check-in consumes that quota atomically. Only the lecturer's localhost screen has local AI buttons, and neither public browser nor QR exposes the Python port.

## Live demo evidence (10 minutes)

1. Lecturer opens session on localhost/hosted site, shows one test course and authenticated sign-in.
2. Lecturer uploads a synthetic approved classroom photo to local YOLO, corrects the detected count, and saves the approved cap and classroom location.
3. Lecturer rotates QR, displays the code, and shows approved cap/registered/remaining.
4. Student scans from actual Android camera; HTTPS opens, student signs in if necessary, explicitly grants GPS; one accepted check-in changes the shared count.
5. Repeat check-in and expired QR prove double registration/invalid token are blocked. Demonstrate full cap, manual correction and named CSV.
6. Show a poll and feedback via student/lecturer accounts; continue with local Gemini summary and homework review using synthetic/approved samples.
7. Show RLS SQL acceptance report, UML, privacy/limitations, and known non-production boundaries.

## Security warnings / failure plan

- `localhost` is a trust boundary, not an online deployment. Never expose `uvicorn --host 0.0.0.0` or the Vite development proxy on a campus public Wi-Fi; the AI API has no server-side JWT validation.
- GPS can be spoofed; current radius and accuracy are heuristics; indoor GPS may fail. Always permit an **audited manual lecturer correction**, not silent bypass.
- A web-hosted frontend and RLS do not turn the one-class demonstration's unrestricted lecturer visibility into proper multi-course authorization; use test identities, not actual student data.
- If Vercel free-tier quotas or platform policies conflict with your intended use, choose another compliant HTTPS hosting service. Check terms and current quotas before use.
- If an actual mobile session cannot be completed in time, record the blocker honestly and use a verified lecturer-only test plus the original local demo; never claim an untested phone GPS PASS.