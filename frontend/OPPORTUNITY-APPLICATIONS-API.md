# Application Tracker — proposed backend contract

Frontend only. No transport enabled. Proposed endpoints, subject to backend approval:

- GET /api/v1/applications (owner-scoped, paginated)
- POST /api/v1/applications (create)
- PATCH /api/v1/applications/{id} (edit, revision precondition)
- DELETE /api/v1/applications/{id} (revision precondition)

Use authenticated ownership checks on every operation. Validate category, status, field lengths, HTTPS URLs, calendar dates and local interview time. Preserve optional sourceId only for an authorized saved opportunity. Server generates IDs, revisions and status history timestamps; do not trust client history. Return explicit validation, authorization, conflict and quota errors. Define retention and deletion policies before launch. Interview time currently has no timezone; agree on timezone semantics before synchronization.

Local schema version 1: id, status, category, title, organization, country, city, url, applicationDate, sourceId, deadline, interviewDate, interviewTime, interviewDetails, followUpDate, notes, history (status and at). Limits: 200 records, 100 history entries per record, 1,000,000 serialized characters. Local records are browser-wide and unencrypted; migration requires explicit consent and ownership validation. No automatic application submission or external notifications. Snapshot checks detect stale edits but localStorage is not a transactional cross-tab database. Legacy history is not fabricated. Browser unload warning does not cover all internal SPA navigation. Past dates are planning reminders, not proof of missed tasks.
