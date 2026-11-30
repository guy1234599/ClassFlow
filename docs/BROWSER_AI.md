# Unified browser AI — implementation and acceptance
## Decision
One Vercel website, Supabase Auth/DB/Edge Functions, original YOLOv8s head model via ONNX Runtime Web 1.22.0 (CPU WASM). No dedicated server or running local Python after export. The lecturer selects the original ONNX file in the site until authorized redistribution is approved. The model and photo are not uploaded. The browser result is advisory; existing lecturer approval and server-enforced quota remain unchanged.
## Reproduce
From repository root, with the previous Python environment and original checkpoint:
```powershell
$py = 'C:\Users\Guy\Projects\ClassFlow\experiments\.venv\Scripts\python.exe'
& $py -m pip install onnx
& $py .\server\export_headcount_onnx.py 'C:\Users\Guy\Projects\ClassFlow\experiments\v8s-head.pt'
```
Select generated .onnx in Attendance & QR. Do not publish it until checkpoint/license obligations are reviewed; optional same-origin deployment uses VITE_CLASSFLOW_ONNX_PATH. For Gemini, set GEMINI_API_KEY in Supabase Edge Function secrets (never VITE or Git), optional CLASSFLOW_GEMINI_MODEL. Only approved/synthetic content.
## Short regression / acceptance
- CI: build/lint, existing Python API contracts, Java fixtures, SQL and browser regression, browser detector math fixtures (not live inference).
- Original photo + at least one additional approved image: compare original PyTorch to ONNX with exact weights, threshold 0.25, IoU .7. Record raw counts, reviewed TP/FP/FN, time including model load and repeat. Browser resampling and rectangular export may differ; no parity claim until measured.
- One live lecturer/student scenario: model boxes, manual correction, save capacity, QR/GPS check-in, capacity/duplicate/expiry, CSV, poll/feedback/correction.
- Gemini: same CS50 clip and Java fixture, compare reference checks and 3 intentional defects; verify missing consent, invalid files, missing/expired token, student forbidden, missing key and timeout. Free Edge request duration is limited; a long video may time out even if within 25 MiB; report honestly and use short authorized clips.
- Browser local file selection currently must be repeated after the panel remounts. A preconfigured model asset requires license approval. Real inference, live Gemini and deployment are pending until actual tests pass.

## CI diagnosis
Initial browser build failed before tests because the npm 1.22.0 tarball does not include a top-level LICENSE file. The vendoring script now copies a checked-in upstream MIT notice instead. Java, isolated PostgreSQL and Python API mock jobs passed on the preceding revision; browser tests had not executed. The full release-specific third-party notices and checkpoint redistribution terms still require verification.


### Hosted browser acceptance observation (lecturer, 2026-11-30)
The original one-class checkpoint was exported to ONNX (44,572,809 bytes). The lecturer reports that on the hosted Vercel site the representative classroom image yielded 36 detections, visually the same people as the original 36-detection Python trial, with approximately 15 seconds elapsed. The lecturer also confirmed that updating the attendance count worked. This supports practical feasibility on one image and one device; the timing is approximate and not a controlled benchmark. No independently annotated box-level precision/recall, second-image parity, or separate cold/warm timings have been established. Automatic model loading is still pending checkpoint redistribution/license review. Gemini live acceptance remains pending.

## Automatic model asset candidate
The lecturer no longer selects a model file. The browser requests `/models/v8s-head-v1.onnx` from the same site, verifies the exact expected byte length (44,572,809), and uses the HTTP cache with a versioned path. The model file must be supplied by the project owner; the connector does not have access to the local checkpoint. Copy the tested export into `client/public/models/v8s-head-v1.onnx` for a private local test. The existing public candidate remains unchanged. The Vercel project's deployment protection is disabled; do not push the checkpoint to an auto-deployed branch until private preview access or distribution compliance is arranged. No new hosting service or model selection is needed. Live automatic loading and repeat-cache behavior are pending verification.

### Automatic loading local acceptance
The project owner reports that the local Vite acceptance test with the exact exported model at the versioned asset path completed successfully, with no manual model selection. The owner reported all checks working; no new measured timing or individual box annotation was provided. Hosted automatic loading remains unverified and the binary is not yet in GitHub.

### Private preview deployment
The exact 44,572,809-byte model was committed by the owner in `2de8340`. Vercel preview authentication is enabled. The initial deployment was BLOCKED before build and referred to account configuration; a follow-up repository-owner-authored documentation commit retains the identical model and code. Hosted acceptance is pending.
