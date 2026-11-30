# Primary use cases
| ID | Actor and goal | Normal flow | Exceptions / postcondition |
|---|---|---|---|
| UC-01 | Lecturer manages session | Create, select, open/close | Student cannot edit; closed session stops check-in/voting |
| UC-02 | Lecturer estimates attendance | Select approved photo, detect heads, inspect boxes, adjust | Model failure → manual capacity; no named identification |
| UC-03 | Lecturer configures invitation | Save approved count and venue, rotate QR | Invalid values rejected; shrinking cap retains records |
| UC-04 | Student registers | Scan QR, sign in, consent to GPS, check in | Expired, duplicate, outside, inaccurate, full or closed → no extra row |
| UC-05 | Student corrects attendance | Cancel own open-session record or request correction with reason | No peer mutation; lecturer decision audited |
| UC-06 | Lecturer reconciles/exports | Review names, status, correction history, export CSV | Empty roster valid; formula prefixes escaped |
| UC-07 | Student sends feedback | Select open or closed session, submit nonblank message | Scheduled class, unauthorized or invalid content rejected; connectivity required |
| UC-08 | Lecturer runs poll | Create 2–6 options, publish, inspect tally, close | Partial creation remains draft |
| UC-09 | Student votes | Select valid option, submit once | Closed poll/session, duplicate, unrelated option rejected |
| UC-10 | Lecturer summarizes lecture | Upload authorized MP4, consent, generate, inspect/download | Invalid file, quota/timeouts; timestamps need verification |
| UC-11 | Student or lecturer reviews homework | Select two authorized/synthetic files, rubric, consent, generate/download | No automatic peer-work access or execution; verify findings |
| UC-12 | Student edits name | Update own display name | Cannot change role or another user |
