# ClassFlow — Component Design and ADRs

## Layered structure
```mermaid
flowchart LR
  U[Student mobile UI] --> A[React application services]
  L[Lecturer dashboard] --> A
  A --> S[Session / Attendance / Poll / Feedback repositories]
  S --> DB[(Supabase Postgres + RLS)]
  A --> AUTH[Supabase Auth]
  A --> CSV[Pure CSV exporter]
  A --> AI[Replaceable AI adapters]
  AI --> H[Head detection offline experiment]
  AI --> V[Video ASR + summary design]
  AI --> W[Homework LLM review design]
```

## Components
| Component | Responsibility | Main contract |
|---|---|---|
| AuthGateway | Identity and role | getUser(), role() |
| SessionService | Lifecycle, availability | open/close/getSession |
| AttendanceService | Check-in and reporting | checkIn, listAttendance |
| AttendanceRepository | Atomic write, unique identity | insertOnce, listBySession |
| FeedbackService | Session-scoped messages | submit, listForLecturer |
| PollService | Poll lifecycle, vote and tally | create, vote, close, results |
| CsvExporter | Safe report | exportAttendance(rows) |
| HeadcountAdapter | Anonymous estimate | estimate(image) |
| TranscriptAdapter | Authorized speech extraction | transcribe(video) |
| SummaryAdapter | Source-backed summary draft | summarize(transcript) |
| HomeworkReviewAdapter | Rubric-based advisory report | review(rubric,work) |

## ADR-01: React + TypeScript + Vite
Already prototyped; responsive and quick to compose. Risk: online deployment/network dependency.

## ADR-02: Supabase Auth/PostgreSQL/RLS/Realtime
Already prototyped login, role rules and status updates. Database constraints/RLS are the authority; client validation is UX only.

## ADR-03: Keep identity separate from photo count
Authenticated check-in produces individual attendance; photo head detection produces only a possibly inaccurate aggregate.

## ADR-04: Specialized model evaluation before integration
COCO-SSD/MediaPipe person detection performed poorly on distant, occluded bodies. Dedicated YOLO head detector produced 36 candidates on one photo; further human-reviewed precision and multi-photo trials are essential.

## ADR-05: Honest AI and privacy boundaries
Model is a replaceable adapter; summaries/reviews are advisory. No raw student roster/recordings/weights committed. YOLO model AGPL-3.0 compatibility must be reviewed before integrated distribution.

## Proposed classes
Profile, ClassSession, AttendanceRecord, Feedback, Poll, PollOption, PollVote; interfaces SessionRepository, AttendanceRepository, PollRepository, HeadcountAdapter, TranscriptAdapter, HomeworkReviewAdapter. Prefer composition and dependency inversion rather than inheritance.