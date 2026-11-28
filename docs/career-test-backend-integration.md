# Career Test backend integration

The contracts below are provisional and subject to frontend and backend agreement. The current frontend stores completed assessments in browser IndexedDB and returns an unavailable analysis status. The assessment has no established psychometric validation.

## Completed assessment

A completed snapshot uses `completionVersion: 1` and `status: completed`. Its `session` contains the original ID, creation time, schema version, framework version, question-set version, question count, and ordered questions with stable question and option IDs. Submitted answers are pairs of question IDs and option ID arrays or written strings, including original line breaks. The snapshot stores `completedAt`. Answer count and progress are derived from validated questions and answers.

The local repository uses the workspace ID and original session ID as the key. Completion atomically replaces the matching draft or inserts a new snapshot. Repeated completion attempts return the first completed record. The Results route only reads the verified snapshot.

## Analysis status and results

Each adapter response identifies the original `sessionId`, result `schemaVersion` (currently the string `"1"`), `frameworkVersion`, and `questionSetVersion`. The frontend checks these against the completed session. It does not substitute versions or rewrite payloads.

| Status | Meaning |
| --- | --- |
| `unavailable` | No analysis is available. The response contains session and version metadata. |
| `pending` | The analysis exists and is queued. |
| `processing` | The service is analyzing the completed assessment. |
| `ready` | A validated results payload is available. |
| `failed` | Analysis or retrieval failed. An optional `retryable: true` allows a user-initiated reread. |

Analysis records include a stable `resultId`, an analysis `methodologyVersion`, and `createdAt`. Supply `completedAt` when available. Ready records require it. Both timestamps use ISO 8601 UTC with optional fractional seconds up to millisecond precision. The completion time must be at or after the creation time.

A ready payload can include any of these optional `sections`. Text fields are plain text. Omitted sections and scores have no implied value.

| Section | Optional fields |
| --- | --- |
| `careerPersonality` | Lists of `characteristics`, `behavioralTendencies`, and `explanations`. |
| `riasecProfile` | `scores` keyed by `realistic`, `investigative`, `artistic`, `social`, `enterprising`, and `conventional`. Also accepts `methodology` and `interpretation` text. |
| `interestsAndStrengths` | Lists of `interests`, `strengths`, and `explanations`. |
| `workPreferences` | Lists of `environments`, `values`, `collaboration`, and `motivations`. |
| `aiInsights` | Lists of `interpretations`, `developmentSuggestions`, and `limitations`. |
| `careerRecommendations` | List of recommendations with unique stable `careerId` and `title`. Optional fields include `explanations`, `developmentAreas`, and `compatibility` with `value` and `interpretation`. |

The frontend accepts finite numeric values for supplied scores and compatibility values. Scales, ranges, and interpretation rules depend on the backend methodology and require agreement before presentation.

## Service and ownership

The frontend calls `retrieve(workspaceId, sessionId, signal)`. The service verifies the completed snapshot and workspace before calling the adapter. An authenticated adapter will implement asynchronous `getStatus(sessionId, versions, signal)` and `getResults(sessionId, versions, signal)`. The frontend reads results only after a ready status and checks that the result ID and methodology version match. The signal allows an adapter to abandon obsolete reads. Retry rereads status and results without creating an assessment or analysis. Transport errors and invalid payloads map to a generic recovery message. Missing and incomplete records cannot reach the adapter.

The backend must independently validate authenticated identity, assessment ownership and completed status, question-set identity, framework and schema compatibility, analysis permissions, and results ownership. Local workspace isolation only controls access to browser data. The backend owns authoritative submission validation, validated scoring, analysis methodology, and the lifecycle of an analysis. Interpretations and recommendations must use actual assessment data. The application should render analysis text as text and avoid logging credentials or assessment content.

Confirm the API and authentication scheme, error mapping, how analysis starts, idempotency keys for analysis creation and retries, result retention, version negotiation, and the presentation of scores and methodology before integration. A network retry or repeated route visit must never create duplicate analysis records.
