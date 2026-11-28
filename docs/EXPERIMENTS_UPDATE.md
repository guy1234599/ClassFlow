# ClassFlow — Updated Technical Tool Evidence (2026-11-23)

Read this with the previously committed `docs/TECHNICAL_REPORT.md`, which documents React/Vite, Supabase Auth/RLS and a single-browser Realtime trial. The present update is **not** a claim that new features have been deployed.

## Actual reported/inspected experiments
| Method | Predictions on classroom photo p1 | Interpretation |
|---|---:|---|
| COCO-SSD regular @0.50 | 8 | Body detector misses distant/occluded students |
| COCO-SSD 3×3 tiled @0.50 | 17 | Better count; duplicates/false positives possible |
| MediaPipe EfficientDet Lite0 | 2 | Poor coverage in dense class |
| MediaPipe Lite2 | 4 | Poor coverage in dense class |
| YOLOv8s head @0.25, imgsz 1280 | 36 | Best descriptive coverage; no validated accuracy claim |

**Reference:** user manually annotated 35 *definite* people (7 difficult); earlier rough total was around 38. Those are different reference protocols and the discrepancy is unresolved. The annotation rectangles often represent body regions, not tightly bounded heads.

**Geometric comparison:** head centers inside GT body rectangles, maximum one-to-one assignment → 33 candidate matches, 3 unmatched predictions, 2 unmatched GT. **This is not a human-reviewed TP/FP/FN count.** The tempting 91.7% precision and 94.3% recall are hypothetical only. Overlapping boxes create ambiguous correspondence. Next: verify every assignment visually and test additional photos. Anonymous headcount cannot identify enrolled students.

**Why YOLO earlier?** A lesson from this iteration: test a task-specialized pretrained detector on representative data before integrating a generic browser SDK.

## Other technical trials
- **React + TypeScript + Vite:** build reported PASS.
- **Supabase Auth/RLS:** role-insertion restrictions tested; student insertion rejected with PostgreSQL 42501.
- **Supabase Realtime:** session status `open→closed` updated live after SQL Editor change; not a multi-device stress test.
- **Video:** local FFprobe inspection of permitted provided ~5.678 s MP4: H.264 848×478 video plus AAC audio. **No transcription or summary quality run verified.**
- **Homework:** two synthetic Java submissions for a Set-based registry rubric. A: Java compile and tests 0 failed; B: compile and tests 3 failed. GPT-6 generated rubric-grounded draft comments manually checked against those synthetic solutions. **Not deployed in the ClassFlow app or validated on real coursework.**

## Practical choice and license
YOLOv8s Head Detection checkpoint `v8s-head.pt` is a promising offline experiment. Before embedding/distributing it, check AGPL-3.0 obligations for both checkpoint and Ultralytics runtime. Never commit unapproved classroom media, attendance lists, video, or private homework.

## Integration candidate follow-up
The browser-to-local-Python headcount integration and API mock tests were added on 2026-11-24. They do not change the model accuracy evidence above. The previous 36 raw detections belong to the earlier offline CLI experiment, **not** to a live end-to-end run of the new API. Threshold/IoU are configured to correspond to that CLI run; exact reproduction must be checked on the user's local weight/image.


## 2026-11-28 Gemini lecture-summary candidate
A Gemini Files API + `gemini-2.5-flash` lecture-summary adapter and lecturer UI were implemented in the draft branch, using a strict local-only Python service, explicit media permission checkbox, temp-file cleanup and no persisted recording. **Offline mocked API contract tests: 9 passed** in the author's isolated environment. A live Google API call using a real authorized clip, quota validation, build/CI and human evaluation are **not yet verified**. This is an experiment candidate, not a claim of completed ML lecture summary.


## 2026-11-28 Gemini homework candidate
A two-file rubric-based comparison UI/API with text validation and sanitized provider errors has been added. **10 offline contract tests passed with a mocked Gemini model**. No real model comparison has yet been verified; a real, consented or synthetic two-submission trial remains required. Gemini outputs should never be treated as verified grades or evidence of code execution.
