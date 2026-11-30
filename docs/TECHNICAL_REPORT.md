# Technical tools report
## Criteria
Functional suitability, integration complexity, privacy, cost, reliability and maintainability. Experiments are bounded observations.

| Tool | Practical evidence | Decision |
|---|---|---|
| React, TypeScript, Vite | Local production build and hosted frontend succeeded | Responsive reusable components |
| Supabase Auth/Postgres/RLS | Login, role-restricted writes, earlier 18/18 RLS scenarios; 15/15 isolated PostgreSQL v2 cases | Identity and database consistency |
| Supabase Realtime | Session open-to-closed change observed in browser | Subscription plus refresh fallback |
| COCO-SSD | 8 detections regular; 17 tiled on p1 | Rejected for dense classroom image |
| MediaPipe Lite0/Lite2 | 2 / 4 detections on p1 | Rejected for this sample |
| YOLOv8s head (PyTorch) | 36 predictions on p1 | Retain task-specific detector |
| ONNX Runtime Web | Same raw count 36, visually similar detections reported; approximately 15 seconds | Browser inference, no dedicated server |
| Gemini 3.1 Flash Lite | CS50 Linear Search summary; two synthetic Java registries; both hosted operations HTTP 200 | Advisory drafts |
| Vercel | Protected preview READY with embedded ONNX | Single HTTPS site for mobile access |

## Headcount methodology
Manual reference: 35 definite annotations; earlier rough estimate around 38. These are different counting protocols. Geometric comparison found 33 provisional matches, 3 unmatched predictions and 2 unmatched annotations; not human-reviewed TP/FP/FN. No precision/recall rate is claimed. Threshold 0.25, IoU 0.7, image size 1280, FP32 ONNX export. Additional images and controlled timing are needed for generalization.

## Video summary
A previous CS50 Linear Search transcript comparison matched six core facts (definition, traversal, successful 9, absent 50, worst O(n), best Omega(1)). The hosted run on 30 November returned a Hebrew summary and HTTP 200. Exact timestamps and statements about the original recording still require source review.

## Homework comparison
Synthetic AttendanceRegistryA/B and independent Java harness: A 5/5, B 2/5. The hosted draft identified null dereference, duplicate registration return value and representation exposure. The draft does not execute code; a defensive copy is preferable to merely an unmodifiable view when snapshot semantics require independence. This fixture does not establish reliability on other assignments.

## Selection and limits
Browser inference avoids moving photos to a server; Gemini uses a server-side secret and authorized files. Free quota is not guaranteed. Python/FastAPI remains an earlier experiment. Model provenance, AGPL obligations and runtime notices require review before release. See EXPERIMENTS_UPDATE.md for earlier trials and TRACEABILITY.md for acceptance status.
