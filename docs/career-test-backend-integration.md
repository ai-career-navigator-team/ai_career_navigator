# Career Test backend integration

The contracts below are provisional and subject to frontend and backend agreement. The current frontend uses a development-only question adapter, browser-local drafts and completed snapshots, and a local Results adapter that reports `unavailable`. The assessment has no established psychometric validation.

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

## Phase 03 Assessment Results

The owner personally approved STEP 03.15 — Manual Acceptance Testing. STEP 03.16 records that approval and closes Phase 03 at the local documentation checkpoint. Live backend verification and the Career Match dependencies below remain open.

### Results presentation and validation

The Results service reads one verified completed snapshot per request and builds a presentation model from that snapshot and optional validated analysis. The model contains the original session ID, completion date, question and answered counts, response distribution, optional profile and insight text, ordered recommendations, analysis status and methodology, assessment versions, and action availability. Raw answers, workspace IDs, and internal analysis record IDs are excluded. The approved dashboard presents Your Profile and Your Responses alongside AI Career Recommendations and AI Insight on wider screens, with the same reading order in a single column on mobile. It renders validated analysis as plain text, with support for long, multilingual, and right-to-left content. Missing profile, insight, or recommendation sections remain unavailable. An explicitly empty recommendations list remains empty.

The response distribution is a factual summary of the snapshot, separate from backend scoring. It counts only answered `likert-5` questions whose stable question and option IDs match a supported scale registry for the saved question-set version. For `preview-1`, the registry recognizes the five `preview-<dimension>-1` question IDs with matching construct IDs. It maps `option-1` through `option-5` to Strongly Disagree, Disagree, Neutral, Agree, and Strongly Agree respectively. A production question set needs its own agreed stable mapping. The five categories remain distinct in this order: Agree, Neutral, Disagree, Strongly Agree, Strongly Disagree. The denominator is the number of valid answered Likert items with a supported scale. The model keeps raw counts and unrounded percentages alongside independently rounded whole-number display values, which may sum to 99% or 101%. A zero denominator produces an unavailable distribution with zero counts and no percentage bars. The full assessment count remains separate.

The frontend validator recognizes these **optional provisional additions** to Results schema `"1"`:

| Field | Meaning |
| --- | --- |
| `careerPersonality.summary` | Concise professional profile supplied as plain text by the backend. Existing personality fields retain their original meaning. |
| `aiInsights.summary` | Concise plain-text insight. Older results may use the first validated `interpretations` entry. |
| Recommendation `shortDescription` and `relevantSkills` | Optional plain-text description of the profession and an optional list of relevant skills. Use `explanations` for why a career was recommended and `developmentAreas` for development areas. |
| Recommendation `compatibility.unit` and `compatibility.scale` | Optional unit `percent` or `score` and an optional finite ordered `{ min, max }` scale. Existing `value` and `interpretation` retain their meanings. Scores without these additions remain valid. |

The model exposes a match percentage only for a recognized methodology and a finite percentage on the 0–100 scale. An explicit scale must agree with that range. No production methodology has been agreed, so real payloads currently expose no match percentage. The isolated synthetic preview uses its own development-only methodology. These schema additions are implemented in the frontend validator. Backend adoption, methodology recognition, and any other conversion require agreement.

Send recommendations in display order with stable `careerId` values unique within the collection. Results displays the entire collection in that order. Omit unavailable optional fields. An empty list indicates that the analysis returned no careers, while omission indicates that the recommendation section is unavailable. A valid career can be displayed with optional description and percentage fields absent. A supported 0% score is displayed when available. Each recommendation can include an ordered list of personalized plain-text `explanations`, a list of profession-specific `relevantSkills`, and a separate list of suggested `developmentAreas`. Relevant skills do not attest to the person’s proficiency. The details dialog reads these fields from the validated Results payload for the selected `careerId`. Omitted and empty optional lists show unavailable messages.

### Results lifecycle and recovery

The architecture retains distinct internal outcomes for missing records, incompatible snapshots, storage failures, invalid analysis, and revoked workspace access. The missing outcome is identical for records outside the active workspace. Results distinguishes missing and inaccessible assessments without revealing whether a record exists in another workspace. Unsupported stored versions are preserved without migration. Storage failures can be retried without clearing storage or replacing records. Invalid analysis is rejected and kept out of the dashboard and exports.

The client initially displays Loading with actions unavailable, then presents the validated Pending, Processing, Ready, Unavailable, or Failed status. Ready analysis with omitted profile, recommendation, or insight content displays a Partial Results notice alongside any validated sections. An explicitly empty recommendation collection is available but empty. Unavailable analysis exposes the independently verified completion date and response summary. Pending and Processing offer Check Status, and Unavailable offers Check Again. Retryable failures offer Try Again and Back to Assessment. Missing and incompatible records offer Back to Assessment. Revocation clears the displayed Results and dismisses open dialogs while preserving stored records.

Check Status, Check Again, and Try Again rerun verification for the current workspace and requested session. Retrieval reads analysis only when status reports Ready. The client deduplicates a request during Strict Mode effect replay, blocks repeated activation while loading, aborts obsolete requests, and ignores late responses. The previous view is cleared while rechecking. There is no Results cache, polling, automatic regeneration, or resubmission. Authenticated backend status and analysis retrieval and a migration strategy for legacy completed records remain future integration work.

The development-only route `/career-test/assessment/results-preview/:scenario?` lazily loads labeled synthetic scenarios. Its adapter validates an in-memory snapshot and analysis through the same Results boundary. It never reads or writes genuine IndexedDB records, and the route and fixtures are excluded from production. The authoritative Results route continues to use the local unavailable adapter until backend integration.

### Download Results and Retake eligibility

Both actions require an independently verified completed assessment in the current authorized workspace and request context. Their eligibility differs when analysis fails validation.

| Results condition | Download Results | Retake Assessment |
| --- | --- | --- |
| Verified Ready, including partial validated analysis | Available | Available |
| Verified snapshot with a validated Pending, Processing, Unavailable, or Failed status | Available as a verified partial report | Available |
| Invalid analysis with an independently verified completed snapshot | Blocked | Available while the original assessment and workspace remain current |
| Missing, incompatible, or unreadable completion, or unauthorized, revoked, or stale context | Blocked | Blocked |
| Analysis service read failure after independently verifying the completion | Blocked | Available while the original assessment and workspace remain current |

Download Results opens a dedicated A4 portrait report through the browser’s native Print / Save as PDF flow. The report uses the same validated model as Results and includes verified completion and progress, the Likert distribution, the available profile and insight, and all validated recommendations with their available details. It excludes raw answers, record and workspace IDs, navigation, and interactive controls. Synthetic reports carry the label `DEMONSTRATION REPORT — SYNTHETIC DATA`. The PDF is saved only after the user confirms through the native dialog. The report uses its own print document and stylesheet, preserving CV Builder printing.

Retake uses the existing generation and draft recovery paths. When a draft exists, users can resume it, cancel, or explicitly confirm replacement. Generation and validation finish before the repository atomically replaces the unchanged draft and saves an independent session with unanswered questions and 0% progress. A concurrent draft change requires a fresh check. Cancellation or a failed write preserves the draft. Completed assessments and their Results remain intact. The development preview exercises Retake with in-memory drafts.

### Career Match handoff

**Status B — integration-ready frontend.** Explore Career is unavailable in genuine Results until the integrated app has an authorized Career Details route and a canonical career ID contract. The development preview includes a labeled navigation simulation.

- **Verified in the separate `feature/career-match` worktree.** The router registers `/career-match` and `/career-match/my-matches`. Neither route is registered in this worktree. My Matches loads the demonstration catalog via `careerMatchService.listMatches({ profile })`. View Details selects an exact catalog `id` in local component state and displays a dismissible placeholder. There is no details route, parameter, deep-link lookup, dedicated return action, or missing-record route contract. Both routes are registered without a router-level authentication guard. My Matches reads UserContext and scopes saved records by profile email, username, or guest.
- **Identity to agree.** Catalog `id` values such as `ai-engineer` are development data. Results `careerId` is a stable recommendation identifier with no agreed catalog namespace. Agree whether production `careerId` is the canonical catalog ID or whether the backend will supply a separate validated shared identifier. Publish the namespace and valid route parameter format. Resolve exact IDs through the destination catalog.
- **Career Match agent handoff.** Register a real details route in the integrated router and provide its route builder, exact record lookup, missing-record behavior, and authorization requirements. Wire those through the Results integration adapter. A dedicated return action may use a typed, validated assessment Results reference; use browser history until that contract is agreed. Reject arbitrary return URLs and recheck workspace access when opening Results.
- **Transfer boundary.** Send only the shared career ID and an agreed internal origin reference if needed. Assessment compatibility and Career Match scores are separate contracts. Raw responses, summaries, insights, score values and private metadata stay in Results. The existing development preview exercises synthetic identity resolution and browser history without using either module's persistent storage.

## Service and ownership

The frontend calls `retrieve(workspaceId, sessionId, signal)`. The service verifies the completed snapshot and workspace before calling the adapter. An authenticated adapter will implement asynchronous `getStatus(sessionId, versions, signal)` and `getResults(sessionId, versions, signal)`. The frontend reads results only after a ready status and checks that the result ID and methodology version match. The signal allows an adapter to abandon obsolete reads. Retry rereads status and results without creating an assessment or analysis. Transport errors and invalid payloads receive separate user-facing recovery messages without exposing raw responses. Missing and incomplete records cannot reach the adapter.

The backend must independently validate authenticated identity, assessment ownership and completed status, question-set identity, framework and schema compatibility, analysis permissions, and results ownership. Local workspace isolation only controls access to browser data. The backend owns authoritative submission validation, validated scoring, analysis methodology, and the lifecycle of an analysis. Interpretations and recommendations must use actual assessment data. The application should render analysis text as text and avoid logging credentials or assessment content.

Confirm the API and authentication scheme, error mapping, how analysis starts, idempotency keys for analysis creation and retries, result retention, version negotiation, and the presentation of scores and methodology before integration. A network retry or repeated route visit must never create duplicate analysis records.

## Phase 02 verification and limitations

The approved functional baseline recorded 247 passing checks, including isolated Chrome workflows, the eleven-width responsive matrix, and an Apple WebKit smoke test. The owner separately approved manual acceptance. The final checkpoint reran the 44 contract tests, production build, lint, and fixture exclusion. Direct Safari automation, Firefox, screen readers, physical devices, and mobile software keyboards were outside the verified coverage. Live authenticated generation, scoring, and results remain future integration work.

The production build retains the existing Vite large-chunk warning. Lint succeeds with nine baseline warnings in the auth service, AI Assistant, and UserContext.

## Phase 03 verification and limitations

The STEP 03.16 checkpoint reran 110 automated tests, 93 Chrome functional regression checks, and 46 Phase 03 browser check groups. The production build, lint, Git whitespace check, and production fixture exclusion check passed. The build retained the existing chunk-size warning, and lint retained nine existing warnings.

The functional audit passed 66 Results architecture tests, 44 assessment unit and validation tests, and the existing 93 Chrome functional checks. Chrome also verified the 18 responsive configurations and 200% page zoom. The WebKit check used WKWebView. The PDF audit checked A4 margins, pagination, selectable text, and report privacy, including a two-page report with 12 recommendations and the independent CV Builder format.

Current lifecycle and recovery behavior can be exercised with isolated fixtures. The local workspace and multi-tab checks are client-side tests. Live status retrieval, analysis validation against real payloads, and server-side authorization depend on the authenticated adapter. Legacy records still require an agreed migration strategy. Career Match remains Status B. Browser automation verified print-engine output. Native save dialogs are platform dependent. Direct Safari and Firefox browser testing, physical-device testing, and assistive-technology testing remain outside the recorded automated coverage.

## Phase 04 handoff — My Career Profile

My Career Profile at `/career-test/profile` displays the latest verified completion in the active workspace or the exact historical assessment selected by the user. It uses the existing Results service and validator for its five sections. Assessment History, Compare Results, and Profile Evolution build on the same verified records. View Results and Retake Assessment reuse the existing flows and keep the original assessment identity. Raw answers and private assessment metadata stay inside the assessment boundary.

Production still requires authenticated generation, submission, history and historical Results retrieval, validated AI analysis and career recommendations, server-side workspace authorization and deletion invalidation, durable storage with conditional draft replacement, and a legacy record migration strategy. Production scoring requires agreement on stable question and option mappings, score ranges and units, and compatible methodologies. A large history needs an ordered, paginated source. The Career Details route and canonical catalog ID agreement remain separate cross-module dependencies under Status B.

### STEP 04.02 Career Profile architecture

- The repository reads completed history within the active workspace, verifies each snapshot, and returns completion metadata and derived progress. Raw answers remain inside the repository. Incompatible records contribute a count and remain stored. The current local query scans the workspace store. Large histories still need an ordered, paginated source.
- The profile service sorts verified completions by date descending, with ascending stable session IDs for ties. The latest verified completion remains current when its analysis is pending, unavailable, or invalid. Historical analysis is fetched by an explicit session ID through the same Results service and validator. Profile projects the five validated sections without exposing private assessment records or analysis IDs. Initial loading reads analysis for the selected assessment only.
- Numeric comparison requires matching assessment, analysis, and methodology versions and an explicitly recognized RIASEC scale shared by both records. Only in-range supplied scores qualify. Evolution reads a caller-selected window and uses the latest compatible numeric methodology in that window as its reference. Missing or incompatible points leave gaps. Validated qualitative sections remain associated with their original completion dates. The real adapter has no recognized production numeric scale.
- The profile entry shares Results action boundaries. View Results uses the original encoded session ID. Retake reuses the approved eligibility and draft transaction. Invalid analysis can still allow Retake when the completion and workspace are independently verified. Verified history exposes session ID, completion date, and version metadata for future Delete Assessment selection. STEP 04.10 still owns explicit confirmation, authorization, deletion preconditions, atomic analysis removal, and stale-read invalidation.
- The development-only profile preview uses isolated in-memory completed snapshots, analysis, and draft fixtures. The real profile route reads browser-local verified history and still depends on authenticated analysis and history adapters for production data. The final profile layout and history controls are separate steps.

### STEP 04.03 shared My Career Profile layout

The genuine profile route and synthetic preview share the approved Career Test shell, breadcrumb, compact panel, current assessment date, and five independently expandable section cards. Sections start expanded and render available validated fields as plain text. RIASEC shows supplied values and explicit unavailable entries for missing dimensions. Detailed section treatments remain scheduled for STEPs 04.04–04.08. The original visual reference was unavailable, so the layout follows the written brief and existing tokens.

The History & Evolution entry switches to a reserved view with browser history support. Its layout and tools retain their scheduled steps. An explicit `assessment` query selects a verified assessment within the active workspace and labels its original date. Missing IDs enter recovery. The genuine footer uses the approved Results route and Retake eligibility. Preview Retake stays in memory. At this checkpoint, synthetic profile IDs had no Results entry. STEP 04.13 provides a separate demonstration route.

### STEP 04.04 Career Personality

Career Personality presents the selected assessment's validated `careerPersonality.summary`, `characteristics`, `behavioralTendencies`, and `explanations` as four labeled groups. Supplied text is rendered in its original order as plain text with automatic text direction. Missing groups show an unavailable message when other personality content exists. When the whole section is absent or empty, the card shows one unavailable state. The assessment interpretation notice is fixed explanatory copy. The frontend derives no personality classification, score, or interpretation from raw answers or other sections.

Historical selection uses the existing verified assessment ID and date, and the card displays personality content for that assessment only. Development previews cover complete, partial, missing-summary, unavailable, multilingual, and historical personality content using isolated in-memory fixtures.

### STEP 04.04.01 Delete In-Progress Assessment

The saved-draft card and active session header offer a separate Delete Assessment confirmation. Cancel and Escape before confirmation retain in-memory answers, position, and stored progress. Successful deletion returns to Assessment and refreshes the visible draft list. Transient failures can be retried, and a concurrent draft change requires rechecking saved progress and confirming again.

The local read/write transaction authorizes the current workspace and operates on the exact session key. Saved deletion allows only an in-progress record with the confirmed timestamp and revision. Unsaved deletion requires an absent record. Confirmed deletion replaces the record with a minimal identity marker containing no answers, progress, or question data. Save and completion reject that marker, and resume and history exclude it. Completed assessments, associated Results, and unrelated drafts are preserved. Duplicate committed deletion is idempotent.

Open views recheck storage after a workspace-scoped cross-tab notification or when the window regains focus. Tabs on the deleted session return to Assessment, and introduction cards refresh when their shown draft is deleted. Durable server-side deletion and authorization remain separate backend work. Completed Assessment History deletion remains scheduled for STEP 04.10.

The browser regression script is `frontend/tests/browser/assessment-deletion.mjs`. Run it against a local Vite development server and Chrome with remote debugging enabled. Set `ASSESSMENT_DEV_URL` and `ASSESSMENT_CHROME_DEBUG_URL` if they differ from localhost ports 5173 and 9222. The script creates and disposes its own Chrome browser context. `ASSESSMENT_SCREENSHOT_DIR` optionally saves captures outside the repository.

The confirmation uses the native modal with Cancel as initial focus, a close icon, keyboard focus containment, and background scroll locking. A failed acknowledgment triggers an authoritative status read. When that read also fails, the dialog offers Check Status and remains open without claiming success. A committed deletion marker resolves the uncertain outcome. Draft replacement or completion winning the transaction makes the previous deletion confirmation stale.

### STEP 04.05 — RIASEC Profile

The selected verified assessment supplies the RIASEC dimensions and interpretation through the existing Career Profile service. The section retains the canonical Realistic, Investigative, Artistic, Social, Enterprising, and Conventional order. Dimension disclosures provide general interest definitions. Assessment-specific interpretation comes from the validated analysis and renders as plain text. Historical selection uses the same authorization and completed-record checks, and each selection renders its own scores and interpretation.

Finite supplied scores can appear as raw values when the scoring scale is unknown. A recognized scale enables bars for in-range scores and a radar chart only when all six scores are in range. Missing and out-of-range values on a recognized scale remain unavailable. Dominant Interests requires all six scores and a recognized methodology that explicitly authorizes using the highest score. Tied highest interests are shown together when at least one score is lower. A uniform profile receives no dominance label.

Before enabling production charts and dominance, the backend partner must confirm the exact pairing of analysis `methodologyVersion` and RIASEC `methodology`, score bounds, units, and the rule for dominant interests, including ties. The production service currently has no approved scale or dominance mapping. The development-only profile previews exercise complete, partial, unknown-scale, missing, and historical cases through an isolated synthetic resolver and adapter.

### STEP 04.06 — Interests & Strengths

My Career Profile uses the validated optional `interestsAndStrengths.interests`, `strengths`, and `explanations` string arrays associated with the selected verified assessment. Professional Interests and Personal Strengths are display headings. Lists and explanation paragraphs retain their supplied order and render as direction-aware plain text. Each group distinguishes a missing field from an explicitly empty array. An absent or empty section shows an unavailable message.

Historical selection preserves the assessment date and reads each section through the same workspace and cancellation checks as the rest of the profile. Assessment-derived strengths reflect responses and AI interpretation. Verified skills and professional proficiency require independent evidence. The section adds no skill records, network requests, or writes. Development previews use the isolated profile adapter, including a workspace authorization change during analysis retrieval.

### STEP 04.07 — Work Preferences

My Career Profile displays the selected verified assessment's optional `workPreferences.environments`, `values`, `collaboration`, and `motivations` lists. The section preserves the supplied order and renders the entries as direction-aware plain text. Each group distinguishes an omitted field from an explicitly empty list. An absent or empty section shows an unavailable message.

Work Preferences Explanation provides general guidance for using the section. Results schema `"1"` currently supplies no personalized explanation for Work Preferences. A future personalized explanation requires an agreed optional backend field and frontend validation. The development previews use isolated synthetic fixtures for complete, partial, unavailable, and historical content.

### STEP 04.08 — AI Insights

Results schema `"1"` validates optional `aiInsights.summary` as nonblank plain text and `interpretations`, `developmentSuggestions`, and `limitations` as ordered arrays of nonblank plain-text strings. My Career Profile preserves summary paragraphs and renders each supplied list in its original order with automatic text direction. Missing fields display unavailable messages and explicitly empty arrays display a separate empty state. An absent or empty section displays a section-level unavailable message.

Historical selection displays insights and the original completion date from the selected verified assessment. The existing Results and Career Profile services retain workspace authorization, cancellation, and stale-response checks. General guidance is labeled separately from assessment-specific limitations. AI insights reflect assessment responses, and professional competencies require independent verification.

Production insights depend on authenticated Results retrieval and backend-supplied analysis tied to the original assessment and methodology. This step uses the existing schema and introduces no generation, network requests, or storage writes. Synthetic scenarios run through the isolated development adapter.

### STEP 04.09 — History & Evolution Layout

My Career Profile links to the dedicated History & Evolution view with `?view=history`. The link, breadcrumb, and browser navigation preserve an explicit `assessment` selection and its verified completion date. The layout provides Assessment History, Compare Results, and Profile Evolution cards. Cards stack on narrow screens and form a grid as space allows. The detailed assessment list, comparison, and evolution tools belong to STEPs 04.10–04.12.

### STEP 04.10 — Assessment History and completed deletion

`/career-test/profile?view=assessments` reads verified completed records from the workspace-scoped history service. The latest record and count come from the verified listing. Sorting is a presentation preference and uses ascending session IDs to break date ties in either direction. View Results uses the original encoded session ID. Compare opens Compare Results with that verified session preselected as Assessment A.

Completed deletion uses a dedicated IndexedDB read/write transaction on the exact workspace and session key. It verifies the expected completion date, assessment versions, and revision when present. Older immutable snapshots use their original completion metadata. A successful transaction replaces the snapshot with a marker containing only workspace and session identity, a deleted status, and a completed-record indicator. There is no local persisted analysis to remove. Drafts and other completions are preserved. Repeated completed deletion is idempotent and stale save, submit, or retake transactions cannot restore the source. When an acknowledgement cannot be trusted, the client checks the marker before treating deletion as confirmed.

Same-workspace views treat deletion notifications as a reason to recheck storage. Results blocks access through the old URL, aborts the affected request, clears dialogs and actions, and checks storage again before printing. Profile drops a confirmed deleted selection, reloads history, and uses the latest remaining verified completion even when its analysis is unavailable. Synthetic previews use an isolated in-memory deletion repository.

For production, agree an authenticated conditional `DELETE /assessments/{sessionId}` using `If-Match` with a backend-issued revision. The backend must authorize ownership and completed status, atomically invalidate the assessment and associated Results, and prevent in-flight analysis or stale writes from republishing deleted content. Return a committed acknowledgement for successful or idempotently repeated authorized requests and a conflict or precondition failure for a changed record. Define a scoped status read for uncertain acknowledgements, privacy-preserving missing/unauthorized responses, and a revocation or invalidation mechanism across clients. Backend retention, backups, and erasure policy require separate agreement. IndexedDB deletion removes local access only.

### STEP 04.11 — Compare Results

`/career-test/profile?view=compare` reads the verified completed assessment listing for the active workspace. Assessment History can preselect Assessment A through the existing `compare` session reference. Only an exact match in that listing can be selected. Assessment B is chosen explicitly, and comparison requires two distinct records. Clear Comparison resets both selections and aborts any active request.

The comparison service retrieves each selected assessment through the existing Results boundary. Personality, interests, strengths, work preferences, and AI insights display each side's validated text in supplied order. Available qualitative content remains visible when the other assessment's analysis is unavailable. RIASEC displays paired scores only when assessment and analysis versions, methodology, scale, and unit agree. A dimension needs a valid score for both assessments. No production scale has been agreed.

Workspace changes, confirmed deletion, and changed selections invalidate the affected requests and displayed results. History notifications and foreground checks refresh the verified listing. Comparison performs no writes and requires no new backend endpoint. Live analysis still depends on authenticated Results retrieval and agreed methodology metadata.

### STEP 04.12 — Profile Evolution

`/career-test/profile?view=evolution` uses the verified workspace history and the existing evolution service. The all-assessments option and the 3-, 6-, and 12-month periods end on the latest verified completion date in UTC. Changing the assessment window cancels the previous request. Verified deletion updates the window and clears the previous visualization.

The chart spaces assessments evenly in completion order and provides individual dimension controls and an accessible score table. The latest compatible scoring reference in the selected window determines the scale. Missing analysis, incompatible scoring, and unsupplied dimensions leave gaps, and lines connect adjacent verified scores only. The timeline and independent qualitative sections retain each assessment's verified date and supplied text. Timeline actions use the original Results route and preselect the assessment in Compare Results. Production chart data still depends on an approved scoring scale and authenticated Results retrieval.

### STEP 04.13 — View Results Integration

My Career Profile, Assessment History, Profile Evolution, and each selected side of Compare Results link to the approved `/career-test/assessment/results/:sessionId` page. They use the shared route builder with the original verified completion ID. Results decodes the path segment once so an ID containing a literal percent escape retains its identity. The Results service still verifies the exact completion in the active workspace before reading its analysis. Opening Results reads status and any ready analysis through the existing adapter. It does not regenerate or duplicate an assessment.

The Results link carries an allowlisted source and presentation preferences in React Router history state. Results accepts the context only for the matching assessment ID and constructs the return destination internally. History retains its selected historical profile and sort order. Evolution retains its period and hidden RIASEC dimensions. Compare restores verified selections and reruns a previously submitted comparison only when both selected records remain eligible. Browser Back and Forward use the original entries. The current browser can retain this state during refresh. Direct links and entries lacking valid return state use the existing Results navigation. No analysis, answers, or workspace keys are carried in return state or added to URLs.

Restored views load verified records again. Deleted records cannot be reopened or restored to a timeline or comparison. Existing completed deletion checks invalidate open Results and guard download and Retake. The approved Results dashboard, report, and Explore Career Status B policy remain in effect. Live operation still requires authenticated workspace-scoped completion and Results retrieval, backend deletion and invalidation, and agreed methodology metadata. There is no new API contract for return navigation.

Development previews use `/career-test/profile-preview/:scenario/results/:sessionId` and share the genuine Results request and presentation components with an isolated in-memory adapter. The preview routes and fixtures are excluded from the production build. Preview deletion and revocation do not persist beyond the demonstration instance. The `results-deleted` scenario seeds a deleted fixture for direct access, and `results-revoked` revokes access during Results retrieval.

Prior-step verification confirmed that STEP 04.12 displays the verified count and date range plus all five independently expandable qualitative sections. STEP 04.13.01 addresses the open differences and matching requirements from STEP 04.11.

### STEP 04.13.01 — Comparison Corrections

The RIASEC comparison shows both assessment scores, bars on their shared verified scale, and the signed difference **Newer assessment − Older assessment**, regardless of selection order. The A/B columns retain the selection order. Equal, missing, or invalid completion timestamps suppress differences while preserving valid individual scores. Scores use the canonical six dimension keys and must share assessment, analysis, and scoring versions, methodology, unit, and range. The calculation subtracts the decimal representations before rounding the difference to two decimal places. Nonzero differences that round to zero retain their sign with a magnitude below 0.01. Exact zero displays as 0.00. The sign only indicates direction. Missing or out-of-range values suppress the affected bar and difference. Incompatible scales retain the existing unavailable comparison state. No production scoring scale is registered. Profile Evolution continues to order assessments chronologically.

Professional Interests and Personal Strengths retain both original ordered lists. With two available lists, the shared and side-only groups compare the recorded labels exactly after trimming surrounding whitespace and applying Unicode NFC. The current validated schema supplies text lists without item identifiers. Matching is case-sensitive and preserves the first supplied label and order for each unique key, taking shared labels from Assessment A. Different wording may reflect the same underlying interest or strength. Missing or invalid lists skip matching. Valid empty lists participate. Assessment-derived strengths still require independent evidence before they can establish professional competencies, and this comparison does not write to My Skills.

The correction reuses verified Results data and requires no additional requests, storage writes, or backend endpoint. Isolated development scenarios cover signed and missing scores, incompatible scales, duplicate and multilingual labels, disjoint and identical lists, missing and empty lists, and invalid analysis.

### STEP 04.14 — Retake Assessment Integration

My Career Profile uses the selected verified completion, including explicit historical selections. Assessment History offers Retake on each verified completion. Profile Evolution offers one action based on the latest verified completion in the workspace, independent of the display filter. Assessment Results uses the same action. Eligibility follows current workspace authorization and a verified completed snapshot even when AI analysis is partial, unavailable, invalid, or temporarily unreadable. Download eligibility is unchanged.

The shared confirmation rereads the exact source and checks for the latest valid unfinished assessment. The draft prompt reports validated progress, answered and total questions, current position, and save time. Resume rereads the exact saved draft and verifies its revision, save time, and supported versions before routing to the canonical session URL. The session route checks it again on direct access and refresh. Resume does not request generation. Cancelling from Profile Evolution preserves period and dimension preferences on the current entry.

Starting new requires confirmation, with a separate replacement confirmation when a draft exists. The client verifies the source and draft before requesting generation. The local repository validates the new question set and, in one IndexedDB transaction, revalidates the source and latest draft, reserves the new session ID, and replaces only the confirmed draft. The new session opens at question one with zero answers. Successful submission makes it eligible for completed history, comparison, and evolution. Previous completions remain immutable. Confirmed deletion, revocation, abandoned requests, and revision conflicts invalidate pending actions. A failed result or stale draft does not recreate deleted records.

Production needs authenticated question generation and durable draft retrieval with exact session IDs and server-issued revisions. A proposed `POST /assessments/{sourceId}/retake` would accept the generated session ID and either the expected draft ID and revision or an explicit absence condition. The backend must authorize the source and draft, validate the generated session, and atomically create the new draft while conditionally replacing the expected draft or verifying its absence. Return the committed new draft identity, use an idempotency key for retries, and return a conflict when the draft has changed. A deleted or revoked source must fail the final write. The local implementation is browser-scoped, with development-only generation and isolated in-memory Retake scenarios. The previews simulate opening the verified session and never write demonstration data to genuine assessment storage.

### STEP 04.15 — Profile states and data recovery

Status checks and retries reread the requested assessment and its analysis through the existing services. Storage, transport, invalid analysis, incompatible snapshot, missing assessment, and revoked workspace outcomes have distinct recovery behavior. A failed read preserves the requested session identity. An unverified deletion status blocks sensitive actions until a successful recheck. A confirmed deletion invalidates the affected view and refreshes the verified history.

Workspace changes and new selections cancel obsolete reads. Focus, `pageshow`, and same-workspace notifications reverify storage. An unchanged background refresh preserves valid comparison selections, evolution preferences, open dialogs, and keyboard focus. View Results and Retake each check their own eligibility. These recovery reads create no assessments or analysis jobs and preserve existing drafts.

### STEP 04.16 — Responsive layout and appearance

Career Test follows the system color preference on its own routes, including its navigation, assessment dialogs, Results, and Profile. A color preference change updates the current view in place, keeping the open dialog and keyboard focus. Results exports continue using the dedicated print layout. The expandable RIASEC Evolution score table has a focusable scroll region for narrow screens. The six chart series use distinct colors and line patterns in both appearances.

### STEP 04.17 — Functional verification

The approved Block 04.A baseline at `928a6da` passed 155 automated frontend tests and 28 Chrome browser check groups across the Profile and assessment deletion suites. The browser coverage included both system appearances, the six viewports from 320 to 1920 pixels, assessment navigation and submission, recovery and stale-response protection, and cross-tab deletion and workspace isolation.

### STEP 04.18 — Personal acceptance

On December 7, 2026, the project owner confirmed personal acceptance testing and approved Block 04.A, then authorized Phase 04 closeout. Six focused Chrome checks passed during Block 04.B. They covered the genuine Homepage to Profile route, the five sections and historical Results return, mobile Retake focus through a theme change, the signed comparison and neutral zero, chronological Evolution with score gaps, and action safeguards during failed deletion verification, confirmed deletion, and unauthorized access.

### STEP 04.19 — Final local checkpoint

The final validation reran all 155 automated tests, the production build, lint, Git whitespace checks, and a production bundle scan for preview routes, adapters, and fixture markers. All passed. The build retains the existing Vite large-chunk warning and lint retains nine unrelated warnings. The full browser regression result comes from STEP 04.17. The final browser smoke checks used isolated Chrome and the development fixtures. Live authenticated services, physical devices, other browsers, and manual assistive-technology testing remain outside this verification.

To restart the local preview from the Career Test worktree:

```sh
cd frontend
npm run dev -- --host 127.0.0.1 --port 5234 --strictPort
```

The genuine entry points are `/career-test` and `/career-test/profile`. Development-only examples include `/career-test/profile-preview/riasec-complete`, `/career-test/profile-preview/results-integration?view=assessments`, `/career-test/profile-preview/comparison-corrections?view=compare&compare=profile-fixture-1`, `/career-test/profile-preview/evolution-gaps?view=evolution`, and `/career-test/profile-preview/deletion-check-failure`. The comparison example preselects Assessment A. Select the January 4, 2026 completion for Assessment B to check the signed differences.

## Phase 05 — Career Guidance

### Block 05.A — Architecture and page layout

`/career-test/guidance` uses the existing Career Test shell, homepage entry, breadcrumb pattern, and system light and dark palettes. The page has a Personalized Guidance overview, six cards for career paths, goals, skills, action plan, learning resources, and advisor, and a combined history and saved plans entry. A workspace with no verified completion links to Assessment. With a verified source and unavailable guidance, the page links to the profile for that exact assessment. Available preview entries can be reached through the overview's in-page link. Feature cards communicate availability and have no placeholder destinations.

The frontend service reuses verified workspace history and selects the latest verified completion by default. An optional `assessment` query selects an exact completion in that workspace. A missing or deleted explicit source produces an unavailable state. The service checks the completion deletion marker before exposing the source and after a provider response. The page aborts an obsolete read when the source, workspace, or route changes, and reverifies after deletion notifications and restored browser pages. The workspace key and assessment answers stay out of the URL.

The provider interface is `retrieve(workspaceId, identity, signal)`. The identity contains the original session ID, framework version, question-set version, and validated analysis methodology version. With a provider connected, the service obtains that metadata through the existing Profile and Results services and calls the provider only after validated ready analysis. Profile text, snapshots, and raw answers are not passed to the guidance provider. The current production service has no provider and returns unavailable for a verified assessment. It performs no generation, external requests, or guidance storage.

#### Provisional guidance contract

| Field | Validation and purpose |
| --- | --- |
| `schemaVersion` | Guidance contract version `"1"`. This version is independent of Results. |
| `sourceAssessmentId`, `analysisMethodologyVersion` | Must match the already verified source assessment and its validated analysis methodology. |
| `status` | `pending`, `processing`, `ready`, `unavailable`, or `failed`. The frontend also derives empty, loading, partial, and source-specific states. |
| `guidanceId`, `createdAt`, `updatedAt` | Stable guidance identity and assessment-format timestamps. Ready guidance requires an ID and creation time. An optional update time must be at or after creation. |
| `sections.summary` | Optional nonblank plain text. |
| `sections.careerPaths`, `goals`, `skills`, `actionPlan`, `learningResources`, `advisor`, `history`, `savedPlans` | Optional ordered lists of entries with a unique `id` within the section, a plain-text `title`, and an optional plain-text `description`. The advisor list can hold introductory suggestions. Conversation state has its own future contract. |

Only ready payloads can contain sections. An omitted list is unavailable and a supplied empty list is available with no entries. The view model exposes validated display content and derives partial status when the summary or a core section is unavailable. Guidance uses no score or compatibility percentage.

#### Development previews

The development-only route `/career-test/guidance-preview/:scenario` uses an isolated in-memory workspace and provider. The `empty`, `overview`, `partial`, and `unavailable` scenarios share the genuine view and service validation. The development build labels these pages as synthetic guidance, and the production build excludes the preview routes and fixtures. Start the local preview on port 5234 using the command in STEP 04.19.

#### Backend and later blocks

Before connecting a provider, agree how the authenticated backend binds guidance to the exact verified assessment and analysis revision, validates source compatibility, handles revocation and deletion, and reports ready, partial, unavailable, or failed results. Generation triggers and idempotency, durable storage and versioning, and the authorized history and saved plan contracts are pending. Server-side authorization must verify the caller and ownership on every operation.

Later blocks own personalized generation, goal, skill and action-plan management, learning resource retrieval, advisor conversations, cross-module destinations, durable persistence, and full recovery and accessibility regression work. Block 05.B begins Core Career Guidance after personal visual review and approval.

### Block 05.E — Guidance archive boundary
Archive snapshots are local, read-only projections tied to a verified completed assessment. Removing a saved flag preserves history. Deleting the source removes its archive and progress. Archive writes use expected revisions; conflicts require reload. Preview interactions do not persist. Production guidance provider, server ownership, cross-device sync and real archive transaction regression remain outstanding; do not interpret preview success as production readiness.

### Block 05.F — Frontend handoff
The archive repository regression covers real IndexedDB writes, concurrent revision conflicts, source/workspace isolation, cancellation, immutable assessment answers and source deletion. This is not a separate-tab UI synchronization test. Archive UI interactions are tested in isolated preview. Production guidance remains unavailable without a configured provider. Backend integration must enforce authenticated ownership, versioned source identity, deletion, revision conflicts and durable server persistence. Resource and advisor integration must not silently transmit assessment data. Cross-device synchronization and live AI generation remain unverified.
