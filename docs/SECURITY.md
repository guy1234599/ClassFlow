# Security and privacy
- Supabase Auth supplies identity; RLS and narrowly granted RPCs enforce permissions. One-class roles are not course-level isolation.
- QR tokens expire; GPS is consent-based and approximate, not proof of physical presence. Raw student coordinates are not persisted by the check-in function. Corrections are audited.
- Attendance capacity is validated in a database transaction; a unique constraint prevents duplicates. CSV escapes formulas.
- YOLO estimates anonymous heads in a browser worker. No image is uploaded.
- Gemini requires a valid token and role. Lecture summary is lecturer-only; homework review permits both roles with permitted files. No peer file repository or automatic sharing. Consent, upload bounds, rate limiting per isolate and sanitized errors are implemented.
- GEMINI_API_KEY remains a Supabase secret. Frontend uses a publishable key only. Exact CORS origins are allowed. CORS does not replace authentication.
- No private class materials, credentials or raw student submissions should be committed or displayed. Verify history before public release; rotate accidentally exposed keys.
- The embedded ONNX checkpoint is in a protected preview. Verify provenance, AGPL obligations and third-party notices before redistribution.
