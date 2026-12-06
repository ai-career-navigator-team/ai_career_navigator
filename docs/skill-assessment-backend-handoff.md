# Skill Assessment backend handoff

STEP 03.15 ships a frontend service contract and test fixtures. The production service has no adapter and advertises no remote capabilities. The proposed operation names, URLs, and schemas below require frontend and backend agreement before use.

## Confirmed repository contracts

The backend audit used the read-only `origin/main` snapshot at `7ad34bfa1a7443116d02fa071fa430f24befb9c1`, including `backend/API_INTEGRATION.md`, `backend/src/routes/skills.js`, `backend/src/services/skill-workspaces.js`, migration `026_skill_workspaces.sql`, and the auth and OpenAPI sources. These are capabilities confirmed in that source snapshot. Deployment and runtime availability were outside this audit.

| Area | Confirmed behavior | Integration dependency |
| --- | --- | --- |
| Auth | Auth login returns an account bearer token. My Skills routes require a signed-in, non-guest account and use the authenticated user ID for reads and writes. | Agree on workspace authorization and connect the application session to the adapter. This feature branch currently has auth stubs and a local UserContext. The main branch API helper accepts a token and AbortSignal and can be reused when integrated. |
| Create | `POST /api/skills/:id/assessments` accepts type, difficulty, count of 3, 5, or 8, and language of en or zh-CN. Returns `{ attempt }` with question/practical prompts. | Frontend configuration accepts 5, 10, 15, 20, or 30 and five typed question formats. The existing response passes through stored question objects containing `criterion`. A dedicated public serializer must remove private scoring criteria server-side before browser use. |
| Read and history | `GET /api/skills/assessments/:attemptId` reads an owned attempt by UUID. `GET /api/skills/assessments` returns up to 100 recent attempt summaries, including drafts, with timestamps and a percentage when available. | The existing list omits question and answer data. Stable typed question IDs, normalized record envelopes, pagination, and explicit workspace scoping need agreement. |
| Save | `PATCH /api/skills/assessments/:attemptId` accepts ordered text answers and permits empty draft answers. | Revision preconditions, typed answers, current position, flags, skips and elapsed-time sync need compatible contracts. |
| Submit and evaluate | `POST /api/skills/assessments/:attemptId/submit` requires every answer as ordered text, evaluates using server rubrics and returns a saved completed attempt on repeat submission. The contract documents 429 for quota and 503 for unavailable or invalid provider output. | Agree on typed immutable snapshots with unanswered questions, receipt lookup, idempotency during concurrent and interrupted requests, lifecycle status and evaluation mappings. Existing rubric scores cannot be treated as comparable percentages. |
| Development | Authenticated read, generate, and update operations exist under `/api/skills/:id/development`. | Agree on trusted resource identifiers and linking before enabling recommendation actions from the result page. |
| Deletion | The server documentation describes removal of a skill's attempts and development progress. | Today the client removes the skill, preserves assessment receipts, and labels the skill unavailable in history. Agree on retention and deletion before migration. |

The Career Test routes under `/api/assessment` and `/api/quiz` implement a separate product and lifecycle. Capability discovery for the contract below has no confirmed endpoint.

## Frontend architecture

- Setup and Instructions use [configuration v1](../frontend/src/components/my-skills/assessment/assessmentConfiguration.js). The [question model](../frontend/src/components/my-skills/assessment/assessmentQuestionModel.js) validates each public question and answer. The fixed session initializer consumes a synchronous source with `id`, `version`, `getQuestionRefs(configuration, retakeContext?)` and `getQuestion(id)`.
- The [session model](../frontend/src/components/my-skills/assessment/assessmentSession.js) uses version 4 and stable IDs. The [repository](../frontend/src/services/assessmentSessionRepository.js) uses revision checks and active-attempt uniqueness inside IndexedDB transactions, with scoped cross-tab notifications and separate development storage.
- The [submission model](../frontend/src/components/my-skills/assessment/assessmentSubmission.js) journals an immutable snapshot before calling a provider. Accepted and definitively rejected receipts have different local transitions. A lost response leaves the snapshot available for recovery.
- The [evaluation model](../frontend/src/components/my-skills/assessment/assessmentEvaluation.js) validates the result against the accepted snapshot and provider identity. [History](../frontend/src/components/my-skills/assessment/assessmentHistoryQuery.js) derives views from persisted attempts. Retakes reference the previous attempt and keep it intact. [My Skill Profile](../frontend/src/components/my-skills/profile/skillAssessmentProfile.js) displays the latest valid result separately from the latest attempt status. The validated assessed level updates the existing [AI Insights input revision](../frontend/src/components/my-skills/profile/aiInsightsModel.js). The AI Insights provider is disconnected on this branch.
- [assessmentService.js](../frontend/src/services/assessmentService.js) validates capabilities, scopes operation results to the current frontend partition, coalesces identical in-flight requests, and handles deadlines, cancellation and stable failure codes. [assessmentServiceContracts.js](../frontend/src/services/assessmentServiceContracts.js) reuses the existing validators. The service performs no writes to local repositories or network calls of its own. Development adapters can only be used by a development-mode service.

## Proposed service surface and transport

Each service instance is bound to one frontend scope and one view lifetime. Construct it with an authenticated adapter of the matching mode. The adapter supplies `schemaVersion: 1`, a capability map, and `request(operation, input, { signal, idempotencyKey })`. Pass an AbortSignal when mounting the view and abort or dispose when the profile, workspace, or selected assessment changes. Do not put access tokens in the payload, scope string, logs, or persisted assessment data. A production base URL alone carries no capabilities.

The following paths are **proposals** relative to `/api/workspaces/{workspaceId}/skill-assessments`. The adapter maps them to the contract only after the server supports it. Request and response envelopes below show the frontend adapter shape. The `scope` field is the local partition label. The adapter derives it from authenticated subject and authorized workspace metadata after matching the response to the active request. The server must never authorize a request using that label.

| Operation | Proposed HTTP route | Shape and capability |
| --- | --- | --- |
| Provider availability | `GET /capabilities` | Versioned capability envelope. Missing or malformed capabilities fail closed. |
| Create | `POST /` | Generation request and stable request key. Returns a public question bundle. Requires `questionGeneration`. |
| Get questions | `GET /{id}/questions` | Scoped ID and configuration context. Returns a public question bundle. Requires `questionGeneration`. |
| Retake | `POST /{id}/retakes` | Generation request with previous assessment ID and stable request key. Returns a distinct assessment ID. Requires `retake` and `questionGeneration`. |
| Advance adaptive attempt | `POST /{id}/adaptive-steps` | Current cursor, question ID, position, typed answer or skip flag, and source version. Returns the next step or completion. Requires `adaptive`. |
| Get session | `GET /{id}` | Returns scoped session record with the requested assessment and skill IDs. Requires `remotePersistence`. |
| Synchronize progress | `PATCH /{id}/progress` | Typed progress and expected remote revision, translated to a revision precondition such as `If-Match`. Returns the canonical record with a newer revision. Requires `remotePersistence`. |
| Submit | `POST /{id}/submissions` | Immutable snapshot and stable idempotency key. Returns a receipt. Requires `submission`. |
| Get submission status | `GET /{id}/submissions/{submissionId}` | Returns a receipt. Requires `submission`. |
| Get evaluation status | `GET /{id}/submissions/{submissionId}/evaluation/status` | Receipt identity plus lifecycle status and update timestamp. Requires `evaluation`. |
| Get evaluation result | `GET /{id}/submissions/{submissionId}/evaluation` | Completed evaluation entry and validated result. Requires `evaluation`. |
| Get history | `GET /history?cursor=…&skillId=…` | Versioned page with scoped session records and an opaque next cursor or null. Requires `history`. |

Capability keys are strict Booleans and default to false. `adaptive`, `retake`, and `questionUniqueness` depend on `questionGeneration`. `answerReview` depends on `evaluation` and advertises authorized detailed review. The server must omit unavailable review data in its public projection. `questionUniqueness` is only a provider claim about distinct content and should remain false unless the provider can enforce its agreed scope. Stable question ID uniqueness within a bundle is always required. Local history and already-validated local answer review remain separate from remote capabilities.

## Generation and progression proposal

Example adapter input for creation. Use the same configuration snapshot for generation, session state, and submission.

```json
{
  "schemaVersion": 1,
  "scope": "[\"id\",\"account-1\",\"workspace-1\"]",
  "requestId": "create-37",
  "skill": { "id": "skill-sql", "name": "SQL", "category": "technical" },
  "configuration": {
    "version": 1, "skillId": "skill-sql", "type": "mixed", "difficulty": "Intermediate",
    "questionCount": 5, "estimatedMinutes": 8, "updatedAt": "2026-12-05T08:00:00Z"
  },
  "context": { "kind": "new" },
  "supportedQuestionFormats": ["single-choice", "multiple-choice", "written", "practical", "scenario"]
}
```

For retakes use `context: { kind: "retake", previousAssessmentId }`. Read the previous attempt and check ownership, workspace, skill identity and completed evaluation before creating a distinct attempt. Creation must accept a stable idempotency key and prevent two active attempts for the same authorized skill when required.

Example fixed response. This example shows all five required items for a count of five.

```json
{
  "schemaVersion": 1,
  "scope": "[\"id\",\"account-1\",\"workspace-1\"]",
  "assessmentId": "attempt-101", "skillId": "skill-sql", "sourceId": "sql-question-bank", "sourceVersion": 1,
  "delivery": "fixed",
  "questions": [
    { "version": 1, "id": "q1", "kind": "single-choice", "prompt": "Which clause filters rows?", "options": [{ "id": "a", "label": "WHERE" }, { "id": "b", "label": "ORDER BY" }] },
    { "version": 1, "id": "q2", "kind": "multiple-choice", "prompt": "Select SQL aggregate functions.", "options": [{ "id": "a", "label": "SUM" }, { "id": "b", "label": "COUNT" }] },
    { "version": 1, "id": "q3", "kind": "written", "prompt": "Explain how NULL affects comparisons.", "constraints": { "maxWords": 50 } },
    { "version": 1, "id": "q4", "kind": "practical", "prompt": "Write a query that finds duplicate emails.", "exercise": { "requirements": ["Group by email"], "deliverables": ["SQL query"], "preserveFormatting": true } },
    { "version": 1, "id": "q5", "kind": "scenario", "prompt": "Explain how you would validate the result.", "scenario": { "description": "An import reported duplicates.", "context": "The import joins two source tables." } }
  ]
}
```

Question v1 requires version, stable ID, compatible kind and text prompt. Instructions are optional text. Choices require at least two distinct option IDs with labels. A single choice submits `selectedOptionId`; multiple choice submits distinct `selectedOptionIds`. Written, practical and scenario answers use `response` with optional positive word and character limits. A practical exercise requires text arrays for requirements and deliverables, with optional examples and formatting preference. A scenario requires description and context. The backend must serialize only public fields and keep answer keys, scoring criteria, rubrics and evaluator instructions out of raw HTTP responses. Client allowlists are defense in depth.

Adaptive delivery begins with one validated question, `delivery: "adaptive"`, an opaque cursor and the actual difficulty. The client treats it as position one. Submit `assessmentId`, `sourceId`, `sourceVersion`, `cursor`, `position`, `questionId`, and `skipped` with `answer` only for an answered item. A step response echoes the source and `previousCursor`, increments `position`, and returns either `complete: true` or `complete: false` with a new cursor, difficulty and public question. The server controls progress, sequence, item choice and difficulty. Replay the same cursor and request identity without stepping twice. The current fixed-session IndexedDB flow continues to use full bundles. Adaptive session hydration, navigation rules, durable cursor recovery and their storage version require a later integration decision.

## Progress, submission and evaluation proposals

A session record has `schemaVersion: 1`, `id`, `scope`, `skillId`, positive `revision`, ISO `savedAt`, and the `session` object. Session v4 carries id, scope, skillId, optional retakeOf, sourceId, sourceVersion, configuration, ordered questionRefs and questions, currentQuestionIndex, typed answers, skippedQuestionIds, flaggedQuestionIds, active or paused status, elapsedMs, startedAt, and updatedAt. Use the same ID for the record and session. For fixed delivery, the question order and configuration remain stable for an attempt. Map existing local UUIDs to canonical server identities or agree to accept local UUIDs before enabling remote hydration.

Example progress fields for `expectedRevision: 7`:

```json
{
  "currentQuestionId": "q3",
  "answers": [{ "questionId": "q1", "kind": "single-choice", "selectedOptionId": "a", "updatedAt": "2026-12-05T08:03:00Z" }],
  "skippedQuestionIds": ["q2"], "flaggedQuestionIds": ["q2"], "elapsedMs": 180000,
  "status": "paused", "savedAt": "2026-12-05T08:03:00Z"
}
```

Synchronization uses the last acknowledged remote revision. The backend compares it atomically, reports 409 or 412 on a mismatch, and increments it when it commits. A response with a stale revision is a conflict. Reject edits to locked submissions. Keep server timestamps and remote revisions separate from the local write counter.

Submission v1 contains `schemaVersion`, `id` (currently identical to the session ID), `sessionId`, `scope`, `skillId`, `configuration`, `sourceId`, `sourceVersion`, `questionRefs`, `answers`, `unansweredQuestionRefs`, `elapsedMs` and ISO `submittedAt`. The example above illustrates the typed answer entry. Validate the snapshot against the frozen question set, supported answer formats, and scope. A submission is locally journaled as submitting, submitted, or failed. Backend receipt shape:

```json
{ "schemaVersion": 1, "scope": "[\"id\",\"account-1\",\"workspace-1\"]", "sessionId": "attempt-101", "submissionId": "attempt-101", "status": "accepted" }
```

Allowed receipt statuses are `accepted`, `rejected`, and `pending`. A rejection guarantees that the immutable payload was not accepted. A timeout, network interruption, or malformed success response leaves acceptance unknown. Query the receipt or explicitly replay the exact immutable snapshot with its original key. Persist a unique key by account, workspace, and submission. Return the same receipt for an identical payload, reject key reuse with a different payload, and schedule evaluation only once. Never infer acceptance from the HTTP request having been sent.

Evaluation status adds an ISO `updatedAt` and uses `awaiting-evaluation`, `evaluating`, `completed`, `failed`, `unavailable`, or `invalid`. A completed evaluation entry is:

```json
{
  "schemaVersion": 1, "status": "completed", "providerId": "sql-evaluator", "providerVersion": 1,
  "updatedAt": "2026-12-05T08:05:00Z",
  "result": {
    "schemaVersion": 1, "status": "completed", "id": "evaluation-101", "sessionId": "attempt-101",
    "submissionId": "attempt-101", "scope": "[\"id\",\"account-1\",\"workspace-1\"]", "skillId": "skill-sql",
    "providerId": "sql-evaluator", "providerVersion": 1, "questionSourceVersion": 1,
    "evaluatedAt": "2026-12-05T08:05:00Z", "overallScore": 78, "assessedProficiency": "Intermediate",
    "comparisonKey": "sql-mixed-intermediate-scale-v1",
    "metrics": { "total": 5, "answered": 1, "unanswered": 4, "elapsedMs": 180000,
      "classifications": [{ "questionId": "q1", "outcome": "correct" }] },
    "dimensions": [{ "id": "filtering", "label": "Filtering", "score": 85 }],
    "answerFeedback": [{ "questionId": "q1", "explanation": "The selected clause filters rows.", "mistakes": [] }],
    "strengths": ["Identified the filtering clause."], "improvements": ["Practice explaining NULL in comparisons."],
    "feedback": { "status": "available", "origin": "provider", "summary": "The submitted response demonstrated filtering knowledge.",
      "observations": ["Four questions were unanswered."], "suggestions": ["Try an exercise about NULL comparisons."] },
    "recommendations": [{ "kind": "exercise", "title": "Practice NULL comparisons", "description": "Compare the output of IS NULL and equality filters.", "destination": "skill-development" }]
  }
}
```

The result must match accepted identity, question source version and submission metrics. Scores are finite 0–100 or null. Assessed proficiency is one of Beginner, Elementary, Intermediate, Advanced, Expert, or null. Findings, dimensions and recommendations are optional validated public text. Classification outcomes are correct, partiallyCorrect or incorrect. Classify only answered choice questions unless `metrics.classifiesSubjective` explicitly enables subjective classification. Feedback can be unavailable or available with an origin of provider or ai. Recommendation kinds are learning-resource, skill-improvement, exercise, project, or competency for related skills. Destinations are optional enum values `skill-development` or `learning-hub`; agree on trusted catalog IDs in a later schema before enabling links. Render these fields as text and never render provider markup or arbitrary URLs. Use `comparisonKey` only when the provider establishes score comparability. The frontend also checks source, provider and configuration compatibility before calculating a difference.

## Errors, authentication and persistence

| Condition | Adapter behavior and recovery |
| --- | --- |
| Offline, network or timeout | Show a stable status. Keep local edits. For a dispatched submission, check the receipt or replay with the same key after reconnecting. |
| 401, 403, 404 | Prompt for reauthentication on 401. Keep forbidden and unavailable records scoped. Avoid disclosing whether another user owns a guessed ID. |
| 409, 412 | Reload the current authorized revision. Preserve unsaved input for review and retry only after reconciliation. |
| 422, malformed payload | Reject invalid data. Preserve the original draft and accepted receipts. Do not replace a valid saved evaluation with an invalid remote result. |
| 429, 503 or evaluation failure | Honor a future agreed retry schedule or Retry-After. Report failed and unavailable as distinct evaluation outcomes. Avoid automatic write retries and unbounded polling. |
| Cancellation | Abort stale requests on scope or assessment change. An aborted write may already have committed. Recover it through the same idempotency contract. |

The backend authenticates the caller, authorizes workspace membership, profile and skill ownership, checks assessment/submission ownership, and enforces evaluator write permissions. Use HTTPS and the application auth infrastructure. Keep provider API calls and secrets server-side. Apply CSRF protection if adopting cookie auth, explicitly authorize credentialed origins, and use privacy-safe error logs. Never hydrate preview records or copy user scopes between adapters.

When connected, the remote record and evaluation are authoritative. IndexedDB retains local drafts, unacknowledged submission journals and optionally validated per-workspace caches. Require explicit import/migration, maintain local IDs and remote revisions separately, preserve older validated receipts through read errors, and never overwrite local or historical data with unverified or simulated values. Do not blindly merge two edited answer sets. Compare current remote revision, resolve conflicting fields with user review, and retry against the new revision. On deletion, reconcile any retained history, pending journals, caches and authorization, and prevent removed skills from reappearing. Retention, cascade rules and user-visible deletion text require agreement. Cross-device synchronization remains disabled.

## Suggested implementation sequence and decisions

1. Agree on auth and workspace mappings, identity and schema versions, and a separate public question serializer. Verify that raw question responses contain no private criteria.
2. Publish explicit capabilities plus scoped read/history routes. Confirm pagination, retention, permission error semantics, and the production source identity.
3. Add fixed question generation and revision-aware draft writes. Resolve supported counts, locale, typed formats, local import, and ID mapping.
4. Add durable idempotent receipts and recovery, then the asynchronous evaluator status and result interfaces. Agree on eligibility with unanswered questions, scoring scale, review permissions, polling intervals and comparability.
5. Enable retakes against accepted evaluations. Define the uniqueness claim and use of question history before advertising it.
6. Design adaptive cursor persistence, replay, revision and UI rules, then allow adaptive capability. Link validated recommendations to real Skill Development or Learning Hub resource IDs once supported.

The existing [My Skill Profile backend handoff](my-skill-profile-backend-handoff.md) covers skill collection and AI Insights. The isolated service preview at `/my-skills/profile/assessment/session-preview?service=1` exercises deterministic failures and evaluation outcomes without making network calls or writing assessment records.

## Production enablement checks

Before enabling the adapter, run integration tests against the agreed API with two authenticated accounts and at least two workspaces. Verify that users cannot read, synchronize, submit, evaluate or retake an attempt across those boundaries, including via guessed IDs, pagination, and replayed idempotency keys. Verify server-side ownership checks in the write transaction and ensure an evaluator cannot publish a result for another user's submission.

Inspect raw create, read, history, adaptive and retake responses for private scoring content. Repeat a submission with the same key across concurrent clients and after a dropped response. Confirm one receipt and one evaluation job, and verify rejection of a different payload under the same key. Check that a stale revision cannot overwrite progress and that a missing or invalid evaluation cannot overwrite a validated assessment or its profile projection. These require backend verification. The [frontend validation report](skill-assessment-final-validation.md) records the local and simulated checks separately.
