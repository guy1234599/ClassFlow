# Deployment decision — a single HTTPS application
## Decision
Vercel serves the React/Vite client and versioned ONNX asset. Supabase provides authentication, PostgreSQL with RLS, Realtime, locked attendance RPCs and classflow-ai. YOLO inference runs in a browser worker; Gemini runs at Google through authenticated server-side requests. No Python process is required for normal usage.

## Alternatives
Local Vite/FastAPI was useful for experiments but unsuitable for convenient phone access. A separate hosted Python service adds compute cost, deployment complexity and photo transfers. Browser ONNX retains the tested model while keeping photos on the device.

## Consequences
The initial asset is about 44.6 MB; versioned HTTP caching reduces repeated downloads. CPU performance varies. Gemini requires connectivity, a secret key and quota; video requests are bounded. Vercel Authentication protects the preview; ClassFlow authenticates application users separately. Instructor access and licensing must be resolved before broader distribution. The one-class schema is not production multi-course authorization.

## Configuration
VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY are public client settings. GEMINI_API_KEY is a server secret; CLASSFLOW_ALLOWED_ORIGINS contains exact approved origins. VITE_CLASSFLOW_PUBLIC_ORIGIN is optional when a specific HTTPS QR destination is needed. The default QR origin is the current site.
