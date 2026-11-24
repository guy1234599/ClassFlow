# ClassFlow — 10-Minute In-Class Demo (Rehearsal Script)
**Time budget:** 0:00–0:40 problem/scope; 0:40–1:20 roles/architecture; 1:20–3:25 lecturer opens session, phone student check-in; 3:25–4:20 duplicate protection + CSV; 4:20–5:25 student feedback; 5:25–6:25 lecturer poll and live vote; 6:25–7:50 actual YOLO experiment (36 boxes vs 35 GT labels, no unsupported accuracy); 7:50–8:45 video/homework pipeline and synthetic trial; 8:45–9:30 UML/tests/security; 9:30–10:00 conclusions.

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