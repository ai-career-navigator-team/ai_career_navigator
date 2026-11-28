# Backend handoff and integration gates

## Responsibility matrix

| Concern | Frontend | Backend | Shared agreement |
| --- | --- | --- | --- |
| Source selection and preview | Select one file or eligible local CV; display read-only preview | Authorize source access and validate server-resolved revisions | Ownership, source upload/snapshot model, stable identifiers |
| CV extraction and evaluation | Display status and recovery only | Safe extraction, contextual AI evaluation, deterministic scoring policy, evidence validation | Rubric, applicability, quality, privacy limits |
| Lifecycle | Correlate attempts, ignore stale callbacks, show progress/errors | Authoritative job state, retry and cancellation, terminal result | ID mapping, state transitions, timeouts, pacing and errors |
| Result rendering | Validate result versions/shapes; render scores, findings, sections and recommendations | Produce authoritative, versioned data with bounded fields and references | Schema evolution, fallback and malformed-result policy |
| Recommendations | Plain-text review and guided copying; validate and replay supported edits for a separate copy | Supply safe, fact-preserving content and verified references; enforce server copy safeguards when introduced | Editable fields, stable entry IDs and exact revisions |
| Saved analyses and suggestions | Explicit save, local history lists, deletion and read-only presentation | Account-backed storage, authorization, retention, replay and deletion | Migration, copy boundaries, revision access, consistent pagination |
| Security and privacy | Local gating, minimized persistence, no sensitive logs | Server-side enforcement and operational controls | Threat model, logging policy, deletion and incident handling |

## Completed frontend capabilities

The workspace includes PDF/DOCX selection and local checks, eligible saved-CV selection, a reduced visible-content snapshot, career/industry/market settings, a synthetic lifecycle, validated results and detailed recommendations. Review supports copy, temporary bookmarking and a narrow structured edit workflow. The local saved-report and saved-suggestion library supports explicit saves, read-only history, independent deletion and scope checks. Copy-first handoff enters an independent editor document and rechecks the source revision at saving.

Production **Analyze My CV** is disabled. The active lifecycle deliberately accepts development `demo` results only. The result validator and real local persistence can validate `live` contract data; that capability does not imply live jobs. The stage captions describe intended work, not current extraction or AI behavior.

## Dependencies and open decisions

1. **Identity.** Agree on authenticated session/token transport, workspace membership and role rules, and stable document and revision identity. The current IndexedDB workspace is browser-local and revocable. It does not prove account ownership.
2. **Document supply.** Decide between account-backed CV references, a minimized snapshot intake for local CVs, and direct vs staged PDF/DOCX upload. Define precisely which personal fields are necessary. A rendered snapshot currently lacks structured entry IDs. Agree on an identity mapping or restrict snapshot-only recommendations to manual handling.
3. **Scoring.** Approve criterion applicability, weight normalization, coverage thresholds, precision, evidence standards and version changes in the [scoring rubric](scoring-rubric.md). Assign authoritative computation to backend logic and contextual interpretation to AI.
4. **Transport.** Agree on [proposed endpoints](api-contract.md), correlation IDs, cancellation winner semantics, retry eligibility, idempotency, safe failures, pagination, quotas and timeouts. Agree on validation bounds and monitoring without retaining content.
5. **Persistence.** Implement account-backed ownership and separate CV, attempt, report and suggestion resources. Decide opt-in migration, duplicate handling and confidentiality for browser-local reports, how historical CV revisions can be accessed, and whether any cross-device behavior is offered. Keep saved reports immutable and suggestions independently deletable. Define retention and deletion with the backend owner.
6. **Deployment.** Establish test fixtures, environments, permissions, secret handling and a feature gate. No notification behavior is part of this handoff.

## Acceptance criteria for live integration

- An authenticated user can start an authorized PDF, DOCX or agreed saved-CV analysis, poll it and cancel or retry under the agreed rules. Foreign workspace, stale revision, expired upload and replay tests fail safely.
- Representative complete, partial, unavailable and malformed responses are tested against the actual client validator. The backend can reproduce a golden rubric result; the client displays it without recalculating it. Cancellation/completion races and out-of-order callbacks preserve the active attempt.
- Evidence is traceable to permitted data, and manual and structured recommendations preserve facts. Unsupported, hidden, conflicting and stale targets are blocked. Original CV and historical reports remain unchanged when a copy is edited.
- Account-backed reports and suggestions are independently saved and deleted, workspace isolation and retention are verified, and no raw files or full snapshots exist in stored report payloads.
- Security tests cover file bombs, parser isolation, prompt injection, unauthorized access, model output validation and sensitive logs. Development fixtures are absent from production artifacts. Accessibility and browser regression gates pass before enabling production analysis.

## Recommended handoff order

Agree on identity and source ownership first. Then sign off on rubric and schema fixtures, followed by authenticated lifecycle endpoints and safe extraction. Implement evaluated results and protected recommendations next, then account-backed save/history/deletion. Verify the complete flow against golden fixtures and the security gates before enabling real analysis.
