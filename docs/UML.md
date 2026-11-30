# ClassFlow — Low-level design and sequence diagrams

The diagrams model the current hosted prototype as logical objects and service responsibilities. React function components, TypeScript adapters and SQL RPCs implement these responsibilities; the UML does not imply an unimplemented object-oriented runtime. The production target is described separately in IDEAL_SYSTEM_DESIGN.md.

## Domain model

```mermaid
classDiagram
  class Profile {
    +UUID id
    +string displayName
    +Role role
  }
  class ClassSession {
    +UUID id
    +string courseName
    +string sessionTitle
    +SessionStatus status
  }
  class AttendanceGate {
    +UUID sessionId
    +int confirmedCount
    +int rawDetectedCount
    +double latitude
    +double longitude
    +int radiusM
    +int maxAccuracyM
    +UUID qrToken
    +Date qrExpiresAt
  }
  class AttendanceRecord {
    +UUID sessionId
    +UUID studentId
    +Date checkedInAt
    +string method
  }
  class CorrectionRequest {
    +UUID sessionId
    +UUID studentId
    +bool desiredPresent
    +string reason
    +string status
  }
  class AuditEvent {
    +UUID actorId
    +UUID targetStudentId
    +string action
    +string reason
    +Date createdAt
  }
  class FeedbackMessage {
    +UUID sessionId
    +UUID studentId
    +string content
    +Date createdAt
  }
  class Poll {
    +UUID id
    +UUID sessionId
    +string question
    +PollStatus status
  }
  class PollOption {
    +UUID id
    +UUID pollId
    +string label
    +int position
  }
  class PollVote {
    +UUID pollId
    +UUID optionId
    +UUID studentId
  }
  ClassSession "1" -- "0..1" AttendanceGate
  ClassSession "1" -- "0..*" AttendanceRecord
  ClassSession "1" -- "0..*" CorrectionRequest
  ClassSession "1" -- "0..*" AuditEvent
  ClassSession "1" -- "0..*" FeedbackMessage
  ClassSession "1" -- "0..*" Poll
  Profile "1" -- "0..*" AttendanceRecord
  Profile "1" -- "0..*" CorrectionRequest
  Profile "1" -- "0..*" FeedbackMessage
  Profile "1" -- "0..*" PollVote
  Poll "1" -- "0..6" PollOption
  Poll "1" -- "0..*" PollVote
  PollOption "1" -- "0..*" PollVote
```

Unique attendance per session/student and vote per poll/student are database invariants. A poll is opened only after creating 2–6 distinct options. A draft may temporarily have fewer. Roles and allowed mutations are checked server-side. The prototype is one-class, not multi-tenant.

## Components and service contracts

```mermaid
classDiagram
  class App {
    +loadData(userId)
    +handleLogin()
    +handleLogout()
    +createSession()
  }
  class ClassroomWorkflows {
    +refresh()
    +updateStatus(status)
    +sendFeedback()
  }
  class AttendanceControlPanel {
    +saveGate()
    +rotateQr()
    +manuallyCorrect()
    +resolve(requestId, approve)
  }
  class StudentAttendancePanel {
    +refresh()
    +checkIn()
    +cancel()
    +requestCorrection()
  }
  class HeadcountPanel {
    +analyze()
    +exportCsv()
  }
  class HeadcountAdapter {
    <<interface>>
    +estimate(image, threshold) HeadcountResult
  }
  class BrowserOnnxWorker {
    +loadVersionedModel()
    +infer(image, threshold)
  }
  class GeminiLecturePanel {
    +summarize()
    +download()
  }
  class GeminiHomeworkPanel {
    +run()
    +download()
  }
  class AiGateway {
    +request(operation, formData)
  }
  class AttendanceRpc {
    +setGate()
    +rotateQr()
    +checkInQr()
    +cancelMyCheckIn()
    +lecturerCorrect()
    +resolveCorrection()
  }
  class PostgresRLS {
    +authorize()
    +query()
    +mutate()
  }
  class CsvExporter {
    +escapeCell(value)
    +exportNamedRoster()
  }
  App --> ClassroomWorkflows
  App --> AttendanceControlPanel
  App --> HeadcountPanel
  App --> GeminiLecturePanel
  App --> GeminiHomeworkPanel
  ClassroomWorkflows --> StudentAttendancePanel
  ClassroomWorkflows --> PostgresRLS
  AttendanceControlPanel --> AttendanceRpc
  StudentAttendancePanel --> AttendanceRpc
  AttendanceRpc --> PostgresRLS
  AttendanceControlPanel --> CsvExporter
  HeadcountPanel --> HeadcountAdapter
  HeadcountAdapter <|.. BrowserOnnxWorker
  GeminiLecturePanel --> AiGateway
  GeminiHomeworkPanel --> AiGateway
  AiGateway --> PostgresRLS : verifies role
```

The adapter and CSV exporter are logical contracts, not separate runtime classes. The ONNX worker uses a fixed versioned asset; inference is local to the browser. Gemini is called by the authenticated Edge Function, not directly with a browser API key.

## Sequence — session lifecycle and live feedback

```mermaid
sequenceDiagram
  actor Lecturer
  actor Student
  participant L as Lecturer UI
  participant S as Student UI
  participant DB as Supabase Postgres and RLS
  participant RT as Realtime
  Lecturer->>L: Open or close selected session
  L->>DB: UPDATE status and return id/status
  DB-->>L: Confirm persisted row or error
  L->>L: Update session card immediately
  DB-->>RT: Session change
  RT-->>S: Refresh selected session and list
  Student->>S: Submit feedback during or after class
  S->>DB: INSERT feedback with authenticated student id
  alt Open or closed and valid message
    DB-->>S: Accepted
    DB-->>RT: Feedback inserted
    RT-->>L: Refresh feedback for selected session
  else Scheduled or unauthorized
    DB-->>S: Reject
  end
```

## Sequence — photo estimate, QR and correction

```mermaid
sequenceDiagram
  actor Lecturer
  actor Student
  participant L as Lecturer browser
  participant ML as ONNX worker
  participant S as Student browser
  participant DB as Supabase RPC and RLS
  Lecturer->>L: Select permitted classroom photo
  L->>ML: Load fixed ONNX asset and infer
  ML-->>L: Boxes, count, confidence
  Lecturer->>L: Confirm count and venue
  L->>DB: classflow_set_attendance_gate
  L->>DB: classflow_rotate_attendance_qr
  DB-->>L: Expiring QR token
  Lecturer->>Student: Display QR
  Student->>S: Scan and sign in
  S->>DB: classflow_get_join_session
  S->>Student: Request location consent
  S->>DB: classflow_check_in_qr with token and GPS
  Note over DB: Transaction locks, auth, status, expiry, geofence, cap and uniqueness
  alt Valid and room available
    DB-->>S: Registered
  else Invalid or duplicate
    DB-->>S: Typed result, no new row
  end
  opt Correction
    S->>DB: classflow_student_request_correction
    L->>DB: classflow_lecturer_resolve_correction
    DB-->>L: Result and audit
  end
  opt Cancellation
    S->>DB: classflow_cancel_my_checkin
  end
  L->>DB: Read permitted roster and names
  DB-->>L: Attendance records
  L-->>Lecturer: Named UTF-8 CSV
```

## Sequence — poll

```mermaid
sequenceDiagram
  actor Lecturer
  actor Student
  participant L as Lecturer UI
  participant S as Student UI
  participant DB as Supabase Postgres and RLS
  participant RT as Realtime
  Lecturer->>L: Enter question and answer lines
  L->>DB: Insert draft, insert options, open poll
  DB-->>RT: Poll change
  RT-->>S: Load poll and options
  Student->>S: Select option and vote
  S->>DB: Insert vote
  Note over DB: Open poll, option membership, identity, uniqueness
  DB-->>S: Accept or reject
  DB-->>RT: Vote change
  RT-->>L: Refresh tally
  Lecturer->>L: Close poll
  L->>DB: Update poll status
  DB-->>RT: Poll closed
  RT-->>S: Refresh voting controls
```

## Sequence — video summary and homework review

```mermaid
sequenceDiagram
  actor User as Lecturer or student
  participant UI as Authorized browser panel
  participant Edge as classflow-ai Edge Function
  participant Auth as Supabase Auth and profile
  participant G as Gemini
  User->>UI: Select permitted video or two source files and rubric
  UI->>Edge: Authenticated multipart request
  Edge->>Auth: Validate token and role
  alt Lecturer requests lecture summary
    Edge->>G: Upload permitted MP4 and request summary
    G-->>Edge: Draft summary
  else Lecturer or student requests homework comparison
    Edge->>G: Compare authorized source files against rubric
    G-->>Edge: Draft review
  else Unauthorized or invalid input
    Edge-->>UI: Reject
  end
  opt Success
    Edge-->>UI: Draft result and model
    UI-->>User: Display and optional text download
    Note over User: Human verifies claims; no automatic grade
  end
```

## Testability

Domain invariants are exercised by SQL acceptance tests; component and adapter contracts are exercised by mocked browser scenarios, parsing/asset tests and live acceptance. See TEST_STRATEGY.md for responsibility-to-test mapping, execution status and limitations.
