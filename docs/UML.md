# ClassFlow — Class and Sequence Diagrams
**Design-level UML:** methods reflect target domain, not a claim that all classes are already implemented.

## Low-level class model
```mermaid
classDiagram
class Profile {+UUID id;+Role role}
class ClassSession {+UUID id;+SessionStatus status;+string title;+isOpen() bool}
class AttendanceRecord {+UUID sessionId;+UUID studentId;+Date checkedInAt}
class Feedback {+UUID sessionId;+UUID studentId;+string content}
class Poll {+UUID sessionId;+PollStatus status;+string question}
class PollOption {+UUID pollId;+string label;+int position}
class PollVote {+UUID pollId;+UUID optionId;+UUID studentId}
class SessionRepository {<<interface>>;+find(id) ClassSession}
class AttendanceRepository {<<interface>>;+insertOnce(session,student) AttendanceRecord;+list(session) AttendanceRecord[]}
class PollRepository {<<interface>>;+insertVote(poll,option,student) PollVote}
class AttendanceService {+checkIn(session,student) CheckInResult;+getReport(session) AttendanceRecord[]}
class PollService {+vote(poll,option,student) void}
class HeadcountAdapter {<<interface>>;+estimate(image) HeadcountEstimate}
class SummaryAdapter {<<interface>>;+summarize(transcript) SummaryResult}
class HomeworkReviewAdapter {<<interface>>;+review(rubric,work) ReviewResult}
ClassSession "1" o-- "*" AttendanceRecord
Profile "1" o-- "*" AttendanceRecord
ClassSession "1" o-- "*" Feedback
ClassSession "1" o-- "*" Poll
Poll "1" o-- "2..*" PollOption
Poll "1" o-- "*" PollVote
AttendanceService --> SessionRepository
AttendanceService --> AttendanceRepository
PollService --> PollRepository
```

## Sequence — check-in with duplicate protection
```mermaid
sequenceDiagram
actor Student
participant UI as Phone UI
participant S as AttendanceService
participant DB as Postgres/RLS
Student->>UI: Check in
UI->>S: checkIn(sessionId, auth.uid)
S->>DB: Check session open + insert unique (session,student)
alt Open and new
 DB-->>S: 1 record inserted
 S-->>UI: Confirm
else Duplicate
 DB-->>S: unique_violation
 S-->>UI: Already checked in
else Closed/missing/unauthorized
 DB-->>S: Reject
 S-->>UI: Safe error and retry guidance
end
UI-->>Student: Status
```

## Sequence — poll
```mermaid
sequenceDiagram
actor Lecturer
actor Student
participant UI as Browser
participant S as PollService
participant DB as Postgres/RLS
Lecturer->>UI: Create question and choices
UI->>S: create()
S->>DB: Draft poll and options, then open
Student->>UI: Vote
UI->>S: vote(pollId, optionId)
S->>DB: Verify open status/option ownership, insert unique vote
DB-->>UI: Accepted or rejected
Lecturer->>UI: View results, close
UI->>DB: Read tally, update status
```

## Sequence — photo estimate
```mermaid
sequenceDiagram
actor Lecturer
participant UI as Lecturer UI
participant A as HeadcountAdapter
Lecturer->>UI: Authorized photo
UI->>A: estimate(image)
A-->>UI: boxes, confidences, count, model version
UI-->>Lecturer: Anonymous estimate + limitations
Lecturer->>UI: Confirm/correct count
```

## Sequence — video summary
```mermaid
sequenceDiagram
actor Lecturer
participant M as MediaService
participant A as TranscriptAdapter
participant L as SummaryAdapter
Lecturer->>M: Approved recording
M->>A: transcribe
A-->>M: timestamped transcript
M->>L: summarize
L-->>Lecturer: Evidence-linked draft
Lecturer->>Lecturer: Verify and approve
```

## Sequence — homework LLM review
```mermaid
sequenceDiagram
actor Student
actor Lecturer
participant R as ReviewService
participant A as HomeworkReviewAdapter
Student->>R: Approved submission
Lecturer->>R: Rubric
R->>A: review(rubric,work)
A-->>R: Claims and evidence references
R-->>Lecturer: Advisory draft
Lecturer-->>Student: Verified feedback only
```

**Testability:** isolate domain rules behind repository interfaces, test with fakes and separately test database RLS/unique constraints.

## V2 attendance UML extensions — design-level, including mapped implementation

```mermaid
classDiagram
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
  class CorrectionRequest {
    +UUID studentId
    +UUID sessionId
    +bool desiredPresent
    +string status
    +string reason
  }
  class AuditEvent {
    +UUID actorId
    +UUID studentId
    +string action
    +string reason
    +Date at
  }
  class AttendanceGateService {
    +setGate()
    +rotateQr()
    +checkInQr()
    +cancelMyCheckIn()
    +lecturerCorrect()
    +resolveCorrection()
  }
  ClassSession "1" -- "0..1" AttendanceGate
  ClassSession "1" -- "*" CorrectionRequest
  ClassSession "1" -- "*" AuditEvent
  AttendanceGateService --> AttendanceGate
  AttendanceGateService --> AttendanceRecord
  AttendanceGateService --> AuditEvent
```

```mermaid
sequenceDiagram
 actor Lecturer
 actor Student
 participant Web as React mobile/desktop HTTPS
 participant DB as Postgres Supabase RPC
 participant ML as YOLO worker/local demo
 Lecturer->>Web: Upload class photo
 Web->>ML: Estimate heads
 ML-->>Web: Raw count + boxes
 Lecturer->>Web: Approve count and venue with reason
 Web->>DB: setAttendanceGate(session, approved, GPS, reason)
 DB-->>Web: Persist cap
 Lecturer->>DB: rotateQr(session)
 DB-->>Web: Token + expiry
 Lecturer->>Student: Display QR
 Student->>Web: Scan QR (camera opens URL)
 Web->>DB: resolveJoinSession(token)
 DB-->>Web: Session ID
 Web->>Student: Request GPS permission
 Student->>Web: Consent, lat/lng/accuracy
 Web->>DB: checkInQr(token,lat,lng,accuracy)
 Note over DB: Lock session then gate, verify Auth, TTL, GPS, capacity, unique
 alt Valid and below cap
   DB-->>Web: registered and remaining
 else Invalid, full or duplicate
   DB-->>Web: typed failure; no new row
 end
 Student->>DB: Cancel or submit correction request
 Lecturer->>DB: Approve/deny with reason; append audit
```

**Mapping:** The class diagram represents logical responsibility; the consistency-critical service is implemented in SQL RPCs in the demo, not by a Java or TypeScript class. The full multi-course production deployment is described in the ideal design, whereas the Ex2 implementation deliberately reuses one-class policy roles.
