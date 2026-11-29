# Career Test backend integration

The contracts below are provisional and subject to frontend and backend agreement. Phase 02 uses a development-only question adapter, browser-local drafts and completed snapshots, and a local Results adapter that reports `unavailable`. The assessment has no established psychometric validation.

## Assessment generation and session contract

The frontend calls asynchronous `requestAssessment()` to obtain a session ID, then `getAssessment(id)` to retrieve its question set. The service checks that the returned ID matches and that the payload meets the session contract. The preview uses `preview-1` for `schemaVersion`, `frameworkVersion`, and `questionSetVersion`. A production build deliberately excludes the development adapter and reports generation as unavailable until an authenticated backend adapter is connected.

A session includes `id`, the three versions, an ISO 8601 `createdAt`, `totalQuestionCount: 20`, and the original ordered `questions` array. The five dimensions are `career-personality`, `career-interests`, `skills-strengths`, `work-values`, and `work-preferences`, with four questions each. Every question includes a unique stable `id`, `dimension`, `constructId`, `type`, `statement`, and boolean `required`. `instructions` is optional. Choice options have stable IDs unique within their question and nonempty labels.

| Question type | Options and answer value |
| --- | --- |
| `likert-5` | Exactly five ordered options. The answer contains one selected option ID. |
| `single-choice` | At least two options. The answer contains one selected option ID. |
| `multiple-choice` | At least two options. The answer contains distinct selected option IDs. |
| `situational` | At least two predefined options. The answer contains one selected option ID. |
| `open_ended` | No options. The answer is a plain string with original line breaks. The default limit is 2,000 UTF-16 code units. A question can supply a positive integer `maxResponseLength`. |

The frontend validates answers against the original question IDs, option IDs, selection cardinality, and written length. An empty selection or whitespace-only response counts as unanswered. Optional unanswered questions do not block submission, while malformed supplied answers and unknown question IDs do. Progress is the proportion of questions with valid answers. Submission checks readiness independently and revalidates the answers before completion.

## Draft persistence and recovery

Save & Exit writes a `draftVersion: 1` record with `status: in_progress`, `workspaceId`, the original session, answer pairs, `currentQuestionId`, zero-based `questionIndex`, and `updatedAt`. Saves update the same workspace/session key. Resume checks compatibility and restores the original question order, answers, and position. If several drafts exist, the frontend selects the latest valid one, breaking ties by session ID. An all-invalid set surfaces recovery. Start New validates the replacement session before removing the selected draft and checks that the draft has not changed in the meantime.

Generation or storage failures surface a recovery message. Retry repeats the failed operation. Failed saves or submissions preserve the stored draft and the current answers. Unsuccessful generation during Start New preserves the selected draft. Pending operations guard against duplicate confirmations, and obsolete requests cannot replace the active workspace's UI.

Drafts and completed snapshots live in IndexedDB for the current browser origin and profile. Access also depends on the active workspace identifier and its revocation state. There is no autosave or cross-device sync. Clearing site data can remove saved drafts and completed records. Sign-out revokes workspace access, while the local records can remain in storage.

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

## Phase 03 Results presentation boundary

The Results service reads one verified completed snapshot per request and builds a presentation model from that snapshot and optional validated analysis. The model contains the original session ID, completion date, question and answered counts, response distribution, optional profile and insight text, ordered recommendations, analysis status and methodology, assessment versions, and action availability. Raw answers, workspace IDs, and internal analysis record IDs are excluded. Missing profile, insight, or recommendation sections remain unavailable. An explicitly empty recommendations list remains empty.

The response distribution is a factual summary of the snapshot, separate from backend scoring. It counts only answered `likert-5` questions whose stable question and option IDs match a supported scale registry for the saved question-set version. For `preview-1`, the registry recognizes the five `preview-<dimension>-1` question IDs with matching construct IDs. It maps `option-1` through `option-5` to Strongly Disagree, Disagree, Neutral, Agree, and Strongly Agree respectively. A production question set needs its own agreed stable mapping. The five categories remain distinct in this order: Agree, Neutral, Disagree, Strongly Agree, Strongly Disagree. The denominator is the number of valid answered Likert items with a supported scale. The model keeps raw counts and unrounded percentages alongside independently rounded whole-number display values, which may sum to 99% or 101%. A zero denominator produces an unavailable distribution. The full assessment count remains separate.

The frontend validator recognizes these **optional provisional additions** to Results schema `"1"`:

| Field | Meaning |
| --- | --- |
| `careerPersonality.summary` | Concise professional profile supplied as plain text by the backend. Existing personality fields retain their original meaning. |
| `aiInsights.summary` | Concise plain-text insight. Older results may use the first validated `interpretations` entry. |
| Recommendation `shortDescription` and `relevantSkills` | Optional plain-text description of the profession and an optional list of relevant skills. Use `explanations` for why a career was recommended and `developmentAreas` for development areas. |
| Recommendation `compatibility.unit` and `compatibility.scale` | Optional unit `percent` or `score` and an optional finite ordered `{ min, max }` scale. Existing `value` and `interpretation` retain their meanings. Scores without these additions remain valid. |

The model exposes a match percentage only for a recognized methodology and a finite percentage on the 0–100 scale. An explicit scale must agree with that range. No production methodology has been agreed, so real payloads currently expose no match percentage. The isolated synthetic preview uses its own development-only methodology. These schema additions are implemented in the frontend validator. Backend adoption, methodology recognition, and any other conversion require agreement.

Send recommendations in display order with stable `careerId` values unique within the collection. Results displays the entire collection in that order. Omit unavailable optional fields. An empty list indicates that the analysis returned no careers, while omission indicates that the recommendation section is unavailable. A valid career can be displayed with optional description and percentage fields absent. A supported 0% score is displayed when available. Each recommendation can include an ordered list of personalized plain-text `explanations`, a list of profession-specific `relevantSkills`, and a separate list of suggested `developmentAreas`. Relevant skills do not attest to the person’s proficiency. The details dialog reads these fields from the validated Results payload for the selected `careerId`. Omitted and empty optional lists show unavailable messages.

The architecture retains distinct internal outcomes for missing records, incompatible snapshots, storage failures, invalid analysis, and revoked workspace access. The missing outcome is identical for records outside the active workspace. Results distinguishes missing and inaccessible assessments without revealing whether a record exists in another workspace. Unsupported stored versions are preserved without migration. Storage failures can be retried without clearing storage or replacing records. Invalid analysis is rejected and kept out of the dashboard and exports.

The client initially displays Loading, then presents the validated backend lifecycle: Pending, Processing, Ready, Unavailable, or Failed. Ready analysis with omitted profile, recommendation, or insight content displays a Partial Results notice and any validated sections. An explicitly empty recommendation collection is available but empty. Unavailable analysis exposes the independently verified completion date and response summary. Download and Retake remain available when the service has returned a verified model and the request and workspace are current, including verified unavailable analysis. Failed completion or workspace verification enables neither action. An invalid-analysis response rejects the payload and blocks export. Retake remains available through an independent service authorization check for the verified completed assessment, scoped to the original session, workspace, and request signal.

Check Status, Check Again, and Try Again rerun verification for the current workspace and requested session. Retrieval reads analysis only when status reports Ready. The client deduplicates a request during Strict Mode effect replay, blocks repeated activation while loading, aborts obsolete requests, and ignores late responses. The previous view is cleared while rechecking. There is no Results cache, polling, automatic regeneration, or resubmission. Authenticated backend status and analysis retrieval and a migration strategy for legacy completed records remain future integration work.

The development-only route `/career-test/assessment/results-preview/:scenario?` lazily loads labeled synthetic scenarios. Its adapter validates an in-memory snapshot and analysis through the same Results boundary. It never reads or writes genuine IndexedDB records, and the route and fixtures are excluded from production. The authoritative Results route continues to use the local unavailable adapter until backend integration.

The print report uses the verified completion date and progress, response distribution, and available validated analysis from the Results view model. Verified assessments with unavailable analysis can export a partial report. The report omits raw responses and record IDs. Development fixtures and assessments using the synthetic question set are labeled as synthetic. Retake uses the existing generation and draft recovery boundaries. It requires explicit confirmation to replace an active draft and atomically saves the new unanswered session only if the confirmed draft revision is current. The development Results preview uses in-memory draft storage. Production Retake depends on authenticated assessment generation and durable draft storage with a conditional replacement operation that preserves completed assessments and their analysis. Career Match integration is awaiting a registered details route and a shared catalog identity contract.

### Career Match handoff

- **Verified in the separate `feature/career-match` worktree.** The router registers `/career-match` and `/career-match/my-matches`. Neither route is registered in this worktree. My Matches loads the demonstration catalog via `careerMatchService.listMatches({ profile })`. View Details selects an exact catalog `id` in local component state and displays a dismissible placeholder. There is no details route, parameter, deep-link lookup, dedicated return action, or missing-record route contract. Both routes are registered without a router-level authentication guard. My Matches reads UserContext and scopes saved records by profile email, username, or guest.
- **Identity to agree.** Catalog `id` values such as `ai-engineer` are development data. Results `careerId` is a stable recommendation identifier with no agreed catalog namespace. Agree whether production `careerId` is the canonical catalog ID or whether the backend will supply a separate validated shared identifier. Publish the namespace and valid route parameter format. Resolve exact IDs through the destination catalog.
- **Career Match agent handoff.** Register a real details route in the integrated router and provide its route builder, exact record lookup, missing-record behavior, and authorization requirements. Wire those through the Results integration adapter. A dedicated return action may use a typed, validated assessment Results reference; use browser history until that contract is agreed. Reject arbitrary return URLs and recheck workspace access when opening Results.
- **Transfer boundary.** Send only the shared career ID and an agreed internal origin reference if needed. Assessment compatibility and Career Match scores are separate contracts. Raw responses, summaries, insights, score values and private metadata stay in Results. The existing development preview exercises synthetic identity resolution and browser history without using either module's persistent storage.

## Service and ownership

The frontend calls `retrieve(workspaceId, sessionId, signal)`. The service verifies the completed snapshot and workspace before calling the adapter. An authenticated adapter will implement asynchronous `getStatus(sessionId, versions, signal)` and `getResults(sessionId, versions, signal)`. The frontend reads results only after a ready status and checks that the result ID and methodology version match. The signal allows an adapter to abandon obsolete reads. Retry rereads status and results without creating an assessment or analysis. Transport errors and invalid payloads map to a generic recovery message. Missing and incomplete records cannot reach the adapter.

The backend must independently validate authenticated identity, assessment ownership and completed status, question-set identity, framework and schema compatibility, analysis permissions, and results ownership. Local workspace isolation only controls access to browser data. The backend owns authoritative submission validation, validated scoring, analysis methodology, and the lifecycle of an analysis. Interpretations and recommendations must use actual assessment data. The application should render analysis text as text and avoid logging credentials or assessment content.

Confirm the API and authentication scheme, error mapping, how analysis starts, idempotency keys for analysis creation and retries, result retention, version negotiation, and the presentation of scores and methodology before integration. A network retry or repeated route visit must never create duplicate analysis records.

## Phase 02 verification and limitations

The approved functional baseline recorded 247 passing checks, including isolated Chrome workflows, the eleven-width responsive matrix, and an Apple WebKit smoke test. The owner separately approved manual acceptance. The final checkpoint reran the 44 contract tests, production build, lint, and fixture exclusion. Direct Safari automation, Firefox, screen readers, physical devices, and mobile software keyboards were outside the verified coverage. Live authenticated generation, scoring, and results remain future integration work.

The production build retains the existing Vite large-chunk warning. Lint succeeds with nine baseline warnings in the auth service, AI Assistant, and UserContext.

### STEP 03.14 functional verification

Retake eligibility now follows independent completed-snapshot verification and current workspace access. Invalid analysis remains excluded from Results and exports. Retry and Retake do not use data from the rejected payload. Retake uses the existing transactional draft workflow, which rechecks the completed record before replacing a draft.

The functional audit passed 66 Results architecture tests, 44 assessment unit and validation tests, and the existing 93 Chrome functional checks. Chrome also verified the 18 responsive configurations and 200% page zoom. The WebKit check used WKWebView. The PDF audit checked A4 margins, pagination, selectable text, and report privacy, including a two-page report with 12 recommendations and the independent CV Builder format.

Current lifecycle and recovery behavior can be exercised with isolated fixtures. The local workspace and multi-tab checks are client-side tests. Live status retrieval, analysis validation against real payloads, and server-side authorization depend on the authenticated adapter. Legacy records still require an agreed migration strategy. Career Match remains Status B. Chrome native save dialogs and assistive-technology behavior require manual verification.
