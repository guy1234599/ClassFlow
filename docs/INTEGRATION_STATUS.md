# Proposed Ex2 feature integration — safety notes

> Historical rollout reference. Current implementation and acceptance status: [ARCHITECTURE.md](ARCHITECTURE.md), [DEPLOYMENT_ADR.md](DEPLOYMENT_ADR.md), [TRACEABILITY.md](TRACEABILITY.md). Older local-server or pending-migration descriptions are not current deployment instructions.


The original \`main\` branch was a React/Supabase **auth/session status test**, not the full application. This feature branch introduces a proposed attendance/feedback/poll UI and SQL schema. It does **not** deploy SQL, Supabase credentials, web hosting, or AI services.

1. In VS Code, compare this branch with your **local uncommitted** experiments before syncing or checking it out. The local YOLO and image files were not present in GitHub.
2. In Supabase **test project**, inspect \`profiles\`, \`class_sessions\`, existing RLS policies and SQL permissions; only then adapt and run \`db/proposed_features.sql\` through Chrome → Supabase SQL Editor.
3. Test lecturer/student Auth accounts separately. Verify one check-in per session, closed-session denial, foreign-user denial and vote option ownership **at DB level**.
4. From PowerShell in \`client\`, run \`npm.cmd install\`, \`npm.cmd run build\`, \`npm.cmd run lint\`, \`npm.cmd run dev\`.
5. For phone testing, use a reachable HTTPS deployment or LAN host, not \`localhost\` from the phone.
6. The lecturer CSV currently exports Auth UUIDs and timestamps; authorized name-to-user mapping is still a requirement for real rosters.
7. Realtime events on new tables require approved publication. The UI includes a Refresh button.
8. This app is intended for one course's **synthetic demo**; unrestricted lecturer visibility and student session access need enrollment/ownership checks for real multi-course use.

**Do not merge simply because documentation/code exists.** Record PASS/FAIL with test data and commit SHA. No model weights or private instructor images are included.

## YOLO candidate (2026-11-24)
- Added `server/headcount_api.py`: localhost-only FastAPI upload endpoint, lazy local Ultralytics checkpoint, bounded file/pixel input and head-box JSON.
- Added `client/src/components/HeadcountPanel.tsx`: lecturer-facing upload, overlay, threshold, manual correction and local CSV.
- Added a Vite development proxy to `127.0.0.1:8000`; Python and browser must run together.
- Mocked API tests executed separately: **7 passed**. Real YOLO inference through the new API, React build, Supabase and phone E2E: **NOT YET VERIFIED**.
- `docs/YOLO_LOCAL_DEMO.md` describes actual Windows startup commands. No checkpoint, raw photo or student roster was uploaded.
