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
