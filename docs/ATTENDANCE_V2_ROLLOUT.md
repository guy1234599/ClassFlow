# ClassFlow v2 — Database migration and safe rollout

> Historical rollout reference. Current implementation and acceptance status: [ARCHITECTURE.md](ARCHITECTURE.md), [DEPLOYMENT_ADR.md](DEPLOYMENT_ADR.md), [TRACEABILITY.md](TRACEABILITY.md). Older local-server or pending-migration descriptions are not current deployment instructions.


**Status:** migration code committed to feature branch; **not applied automatically**. Requires the operator to run on the existing ClassFlow Supabase *test* project. Do not represent as a completed migration until user supplies the result.

## Before running SQL

1. Commit/pull client changes from `feat/ex2-design-and-demo-candidate` into the working copy. Confirm no uncommitted local changes with `git status -sb`; never reset or overwrite local edits.
2. Back up the test project's `profiles`, `class_sessions`, `attendance_records`, `poll*` and `feedback_messages` as needed; use known test accounts, not production student data.
3. Stop active student tests: after migration, **direct inserts into `attendance_records` are intentionally denied**. The new frontend must call the QR/GPS RPC; the previous 18/18 SQL role test includes a scenario expecting direct insert success and will no longer apply unchanged.
4. Inspect the migration `db/attendance_v2.sql`. It adds new tables, indexed correction requests, safe profile display names, audit events and locked authenticated database functions, and revokes direct attendance INSERT/UPDATE/DELETE from `authenticated`. It doesn't intentionally delete existing attendance rows.
5. Apply the full SQL in Supabase Dashboard → SQL Editor → **New query** (once, on the test project). Check for transaction errors. Existing direct permissions may be different from the assumed baseline; investigate rather than blindly repeating on production.

## After running SQL

- Check that `attendance_gates`, `attendance_audit_events`, and `attendance_correction_requests` exist and have RLS enabled.
- The security-definer `classflow_is_lecturer()` avoids a recursive RLS policy on `profiles`. Test lecturer name SELECT and student own-name UPDATE, and confirm student cannot update `role`.
- Use lecturer test account to open a session, save venue/cap with a reason, then rotate QR. QR code contains only an expiring token, not student IDs.
- Use an **HTTPS** web origin for a real phone GPS test. Supabase URL and publishable key are browser-safe; **do not** put the Gemini API key or Supabase service-role key in Vite environment.
- Confirm that a student can scan QR, consent GPS and check in, and that repeated requests do not create duplicates. A manual correction by the lecturer must appear in audit and CSV.
- Confirm `INSERT INTO public.attendance_records` as an authenticated student is denied, even when the class is open; this prevents bypass of quota and GPS.
- Verify zero new attendance records exist when the QR is expired, GPS inaccurate/outside, session closed or cap reached.
- CI proves React types/build, Python mock behavior and Java acceptance; it does **not** prove SQL behavior on your Supabase instance. Record separate SQL tests and phone screenshots.

## Local development and hosted phone demonstration

**Laptop:** Run `cd client; npm.cmd run dev` and the existing Python uvicorn bound only to `127.0.0.1` to demonstrate YOLO/Gemini. Never use `--host 0.0.0.0` on university Public Wi-Fi to expose unauthenticated AI proxy routes.

**Phone:** Publish the static `client` Vite build on an HTTPS host (the chosen provider can be Vercel or similar). Set public frontend variables `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`. For QR links generated on the lecturer's **localhost** UI, set `VITE_CLASSFLOW_PUBLIC_ORIGIN` to the actual verified HTTPS student frontend origin. The token and attendance RPC work against the same Supabase test project. The public build should not enable `VITE_CLASSFLOW_ENABLE_LOCAL_AI`, because it has no local Python API.

## Rollback caveat

The migration is additive except that it **removes the old direct attendance INSERT/UPDATE/DELETE grant and policy**. Do not simply reverse the grant while leaving QR/GPS capacity advertised, because that would silently reintroduce a bypass. If deployment fails, disable QR check-in and use a deliberately documented lecturer-only manual demo; restore the old grant only in a disposable isolated test database while explicitly labelling it insecure for the new feature.

## Evidence to record

- Applied migration timestamp and SQL editor result (without secrets).
- `client` commit SHA, browser and device, HTTPS origin, RLS verification.
- Valid/expired QR, allowed/denied GPS, capacity 1 with two distinct users, cancellation, correction, audit and export.
- Remaining limitations: GPS spoofing, indoor accuracy, one-class lecturer visibility, AI endpoint authentication, multimedia licensing/cost and public deployment scope.

## CI verification (2026-11-29)
The GitHub Actions `attendance-db` job bootstraps an isolated PostgreSQL 16 instance, creates a **minimal mock Supabase** schema, applies `db/attendance_v2.sql` and executes `db/attendance_v2_acceptance.sql`. The commit's workflow completed successfully (15 SQL/RLS scenarios; overall React, Python and Java CI also succeeded). **This is not evidence the migration has been run against the user's actual Supabase project.** The database features must still be verified using real authenticated Supabase accounts and a physical HTTPS phone.

For the HTTPS hosted student interface, see [HOSTED_WEB_DEMO.md](HOSTED_WEB_DEMO.md). The public build intentionally hides AI widgets that rely on localhost Python and therefore cannot function from another device.
