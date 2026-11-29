# ClassFlow — Privacy and Security Notes
- No real student roster, photos, video, assignment submissions, tokens or secrets in repository.
- Use separate synthetic lecturer/student Auth identities for demo.
- User IDs come from Auth session; student cannot forge another person's attendance or vote.
- RLS and DB uniqueness enforce rights and concurrency; UI button disabling is not security.
- One-class prototype policies are not sufficient for multi-course rollout; add ownership and enrollment.
- QR link is navigation convenience, **not proof of physical presence**.
- CSV must quote values and neutralize spreadsheet formula prefixes.
- Headcount image predicts total heads; no face recognition or identity mapping.
- Homework feedback may only compare permitted, anonymized patterns; external LLM must not see raw private peers' work without authorization.
- Recording/transcription requires permission; summaries reviewed against source.
- YOLOv8s/Ultralytics AGPL-3.0 compatibility requires review before integration/distribution.
- Ensure `.env.local`, model checkpoints and instructor media excluded from Git.

## V2 security decision (2026-11-29)
QR carries a short-lived random token, not a student identity. Student GPS is requested only with explicit browser permission, verified only as an approximate proximity signal and **not stored**. Indoor uncertainty and spoofing remain risks; manual lecturer correction with reason is the fallback. An atomic DB function locks the attendance gate before checking capacity and writing rows, and direct authenticated INSERT/UPDATE/DELETE of attendance is explicitly revoked. Previous RLS test results belong to the earlier schema; re-run revised acceptance tests after migration. Public student GPS needs HTTPS. The local Python AI API still lacks server-side user authentication and must not be exposed on a public network. Course-scoped roles/enrollments remain for target production, not one-class demo.
