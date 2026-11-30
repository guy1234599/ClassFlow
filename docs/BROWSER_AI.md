# Browser inference and Gemini integration
YOLOv8s head detection runs in ONNX Runtime Web 1.22.0 WASM, in a browser worker. The exact export is 44,572,809 bytes at /models/v8s-head-v1.onnx. Loading is automatic and validates byte length; versioned HTTP caching supports repeat use. Rectangular letterboxing, RGB normalization, confidence 0.25 and IoU 0.7 NMS produce original-image coordinates. No photo is uploaded.

The original PyTorch and hosted manually selected ONNX runs returned 36 detections on one image; browser time was reported at approximately 15 seconds, not a controlled benchmark. Automatic loading passed local acceptance. The embedded model was committed in 2de8340; protected preview deployment reached READY at 061ce41. Hosted automatic inference and repeat-cache behavior need a final user check.

Gemini runs via classflow-ai. Authentication is checked against Supabase Auth and profile role; lecture summary is lecturer-only; homework review permits both roles. Upload limits: MP4 25 MiB, two UTF-8 files at most 80 KB each, rubric 1–4000 characters. Consent is required; video provider file deletion is attempted in finally. Limits are per isolate, not global quotas. HTTP 200 observed for both lecturer operations on 30 November; student access was added subsequently and needs live acceptance.

Python export and original local experiments are retained for reproducibility. No running Python process is required. License and third-party notices must be resolved before redistribution.
