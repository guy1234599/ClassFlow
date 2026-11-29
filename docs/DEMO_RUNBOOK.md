# ClassFlow — 10-Minute In-Class Demo (Rehearsal Script)
**V2 10-minute rehearsal:** 0:00–0:45 project goal; 0:45–1:20 role and architecture; 1:20–3:20 lecturer YOLO count, corrected capacity and QR; 3:20–4:40 physical student Android HTTPS/GPS check-in; 4:40–5:45 quota, duplicate, correction and named CSV; 5:45–6:55 polls and feedback; 6:55–8:20 clearly labelled verified Gemini results (or short live review if quota permits); 8:20–9:20 SRS/UML/SQL evidence; 9:20–10:00 limitations and conclusion.

## Must verify before classroom
- Existing app builds with `npm.cmd run build`.
- Lecturer laptop and student Android browser reachable on real network; `localhost` on phone points to phone, not laptop.
- Different authorized test accounts, no private credentials on projector.
- Attendance unique/closed-session/foreign-user RLS tests.
- CSV opens in Excel/Sheets, Unicode and formula-injection safety.
- Poll option belongs to poll; closed/duplicate votes rejected.
- Realtime is optional; explicit Refresh works as fallback.
- No private photos, video or participant sheets pushed to repository.

**No fake live functionality:** if core flow remains unverified, describe as design and use previously saved demonstration evidence only if clearly labeled as a recording/screenshot. Instructor expects an actual runnable demo; do not substitute slides for it.

**Failure plan:** prepared synthetic fixtures; local browser backup; network reconnect + refresh; offline CV trial slides only with permission.

## V2 preflight — not yet signed off
Apply v2 SQL to test Supabase and execute the new 15-case batch; confirm direct attendance INSERT is blocked. On real Android, scan a time-limited QR, load HTTPS website, sign in, grant GPS, check in and observe a shared confirmed count. Show documented cap, audit/correction, proper names in CSV and failure of expired QR. Slow Gemini responses may use *clearly labelled previously generated output*; do not present recording as live model inference. The local Python AI service must remain loopback-only, and the public static client must hide unavailable local AI controls. See `HOSTED_WEB_DEMO.md`.
