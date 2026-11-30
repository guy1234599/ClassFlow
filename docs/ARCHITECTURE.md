# ClassFlow — Components and design
```mermaid
flowchart LR
 Student[Student phone] --> Web[React HTTPS application]
 Lecturer[Lecturer browser] --> Web
 Web --> Auth[Supabase Auth]
 Web --> DB[(PostgreSQL / RLS / RPC)]
 DB --> RT[Realtime updates]
 RT --> Web
 Web --> CSV[CSV exporter]
 Web --> Worker[Browser headcount worker]
 Worker --> ONNX[ONNX Runtime / YOLOv8s]
 Web --> Edge[Authenticated Edge Function]
 Edge --> Auth
 Edge --> DB
 Edge --> Gemini[Google Gemini]
```

| Component | Responsibility | Implementation |
|---|---|---|
| AuthGateway / SessionService | Identity, role, session lifecycle | App.tsx, lib/supabase.ts, Supabase Auth/RLS |
| AttendanceGateService | Token, expiry, proximity, atomic quota, corrections | db/attendance_v2.sql RPCs |
| Attendance UI | Student check-in and lecturer reconciliation | StudentAttendancePanel, AttendanceControlPanel |
| FeedbackService / PollService | Comments, poll lifecycle, votes, tally | ClassroomWorkflows, PostgreSQL policies and constraints |
| CsvExporter | Escape CSV and neutralize spreadsheet formulas | client/src/utils/csv.ts |
| HeadcountAdapter | Image preprocessing, inference, NMS, estimate | browserHeadcount.ts, public/headcount/worker.mjs, math.mjs, model.mjs |
| SummaryAdapter / HomeworkReviewAdapter | Authorized request, bounded upload, provider response | aiApi.ts, Gemini panels, supabase/functions/classflow-ai/index.ts |
| Realtime | Update browser state; refresh fallback | Supabase subscriptions |

Named services are logical design responsibilities, not claims that TypeScript classes with those names exist. React composes components, while database functions enforce transactional invariants. Separation of responsibilities keeps the model replaceable and prevents client-side decisions from becoming authorization. Photo counts and named attendance are different concepts. Production multi-course ownership and durable provider jobs are possible extensions, not implemented features.
