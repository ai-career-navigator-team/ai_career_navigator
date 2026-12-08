# Opportunity analysis engine

The Analyzer builds a configuration in React state for the current visit. The setup UI calls readiness synchronously to explain whether the draft is valid and whether analysis is available. Consumers of the standalone engine can validate and build a request, invoke an explicitly supplied provider, and observe the lifecycle. The production Analyzer does not start the engine.

```mermaid
flowchart LR
  UI[Analyzer setup] --> C[Configuration validation]
  C --> R[Readiness]
  R --> UI
  P[Provider capabilities] --> R
  D[Engine consumer] --> E[Orchestrator]
  E --> Q[Request builder]
  Q --> C
  Q --> S[Section registry]
  E --> P
  E --> A[Provider analyze]
  A --> V[Response validation]
  V --> E
  E --> O[Isolated state snapshots]
```

## Modules and public exports

| Module | Exports and responsibility |
| --- | --- |
| `models.js` | `ANALYSIS_REQUEST_VERSION`, `ANALYSIS_RESULT_VERSION`, `ANALYSIS_STATUS`, `SECTION_STATUS`, `EVIDENCE_TYPE`, `EVIDENCE_CERTAINTY`, `ANALYSIS_ERROR` define the versions and shared identifiers. |
| `sections.js` | `ANALYSIS_SECTION_REGISTRY`, `getAnalysisSection`, `createSectionStates`, `getSectionDependencies` define dependency and personalization metadata, build independent initial states, and identify requested or missing dependencies. |
| `request.js` | `buildAnalysisRequest` revalidates the draft and returns a request envelope or an invalid-configuration error with field messages. |
| `provider.js` | `createProviderError`, `createProviderFailure`, `isAnalysisProvider`, `validateProviderCapabilities`, `unavailableAnalysisProvider`, `getDefaultAnalysisProvider`, `getProviderCapabilities`, `checkProviderAvailability`, `getUnsupportedSections` define the adapter boundary, local defaults, and normalized availability. |
| `lifecycle.js` | `ANALYSIS_TRANSITIONS`, `createAnalysisState`, `canTransition`, `transitionAnalysisState`, `isAnalysisActive`, `isAnalysisTerminal` enforce transitions and initialize or clear state. |
| `engine.js` | `createAnalysisEngine` returns `start`, `cancel`, `reset`, `subscribe`, `dispose`, and `getState`. It owns concurrency, timers, cancellation, provider orchestration, and snapshots. |
| `response.js` | `validateAnalysisResponse` validates success envelopes, request and provider identity, section state, provenance, and structural limits. |
| `errors.js` | `normalizeAnalysisError` maps provider error codes to fixed user-facing messages and recoverability. |
| `readiness.js` | `getAnalysisReadiness` derives availability from the provided configuration result, capability declaration, and explicitly confirmed availability. It performs no asynchronous work. |
| `OpportunityAnalyzerSetup.jsx` | The default export renders the visit-scoped draft and announces the readiness message through the disabled button's associated live region. |

## Request contract

The builder returns `{ ok: true, request, error: null }` on success. Request and configuration versions are both 1. The default builder uses a random UUID and an ISO creation timestamp. URL mode requires a validated URL and manually supplied description. Description mode emits null URL fields even if a URL draft remains in memory. Required keys always appear. The optional category and metadata values are null when absent. Requested sections come from the selected mode. Section dependencies are reported without adding sections. Personalization requests represent an opt-in selection. This builder supplies no verified or available sources.

Illustrative URL-mode Custom request:

```json
{
  "schemaVersion": 1,
  "configurationVersion": 1,
  "requestId": "fdc2e1c7-ff6e-495f-a479-2dfc122538ea",
  "createdAt": "2026-12-06T03:00:00.000Z",
  "source": {
    "type": "url",
    "originalDescription": "  Illustrative opportunity to join a research team and document its work.  ",
    "normalizedDescription": "Illustrative opportunity to join a research team and document its work.",
    "originalUrl": "https://example.com/opportunity",
    "validatedUrl": "https://example.com/opportunity",
    "provenance": "user_provided"
  },
  "metadata": {
    "title": "Illustrative research placement",
    "organization": null,
    "country": null,
    "city": null,
    "deadline": null,
    "platform": null,
    "notes": null
  },
  "category": "internships",
  "mode": "custom",
  "outputLanguage": "en",
  "requestedSections": ["overview", "compatibility"],
  "sectionDependencies": {
    "overview": { "requested": [], "missing": [] },
    "compatibility": { "requested": [], "missing": ["requirements"] }
  },
  "personalization": {
    "requestedSources": ["profile"],
    "availableSources": [],
    "availabilityVerified": false
  }
}
```

## Provider and response contracts

An adapter has a nonblank `id`, synchronous `getCapabilities()`, asynchronous `checkAvailability()` returning `{ available, reason }`, and asynchronous `analyze(request, { signal })`. The interface also permits an optional `cancel` method. The current engine signals cancellation through `AbortSignal`. Capabilities contain boolean `analysis`, `urlExtraction`, `personalization`, `cancellation`, `partialResults` and a unique `supportedSections` array of registry IDs.

A success envelope has `ok: true`, `result`, and `error: null`. An engine snapshot always has `status`, `requestId`, `result`, and `error`. The start promise returns an acceptance flag and snapshot. Concurrent or disposed calls have `accepted: false` and a reason.

The following examples are illustrative contract data. A completed response below corresponds to a Custom request for only `overview`. All eight section records must be present.

```json
{
  "ok": true,
  "result": {
    "schemaVersion": 1,
    "requestId": "e0365091-bfc6-4de1-832a-bce9bad8cd9e",
    "analysisId": "illustrative-001",
    "providerId": "illustrative-provider",
    "status": "completed",
    "outputLanguage": "en",
    "category": "internships",
    "requestedSections": ["overview"],
    "sections": {
      "overview": { "sectionId": "overview", "status": "available", "data": { "schemaVersion": 1, "category": "internships", "fields": { "summary": [{ "value": "Illustrative content only.", "provenance": "provider_finding", "certainty": "unverified", "evidenceRefs": [] }] } }, "evidence": [], "warnings": [], "limitations": [] },
      "requirements": { "sectionId": "requirements", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] },
      "compatibility": { "sectionId": "compatibility", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] },
      "skillGaps": { "sectionId": "skillGaps", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] },
      "eligibility": { "sectionId": "eligibility", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] },
      "recommendations": { "sectionId": "recommendations", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] },
      "actionPlan": { "sectionId": "actionPlan", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] },
      "risk": { "sectionId": "risk", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] }
    },
    "evidence": [],
    "missingInformation": [],
    "warnings": [],
    "limitations": [],
    "createdAt": "2026-12-06T03:00:00.000Z",
    "completedAt": "2026-12-06T03:00:03.000Z"
  },
  "error": null
}
```

Illustrative partial response for that same request shape. It preserves the requested section and records the missing information.

```json
{
  "ok": true,
  "result": {
    "schemaVersion": 1,
    "requestId": "e0365091-bfc6-4de1-832a-bce9bad8cd9e",
    "analysisId": "illustrative-002",
    "providerId": "illustrative-provider",
    "status": "partial",
    "outputLanguage": "en",
    "category": "internships",
    "requestedSections": ["overview"],
    "sections": {
      "overview": { "sectionId": "overview", "status": "partial", "data": { "schemaVersion": 1, "category": "internships", "fields": { "summary": [{ "value": "Illustrative fragment only.", "provenance": "provider_finding", "certainty": "unverified", "evidenceRefs": [] }] }, "missingInformation": ["Location"] }, "evidence": [], "warnings": [], "limitations": ["Location was absent from the illustrative input."] },
      "requirements": { "sectionId": "requirements", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] },
      "compatibility": { "sectionId": "compatibility", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] },
      "skillGaps": { "sectionId": "skillGaps", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] },
      "eligibility": { "sectionId": "eligibility", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] },
      "recommendations": { "sectionId": "recommendations", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] },
      "actionPlan": { "sectionId": "actionPlan", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] },
      "risk": { "sectionId": "risk", "status": "not_requested", "data": null, "evidence": [], "warnings": [], "limitations": [] }
    },
    "evidence": [],
    "missingInformation": ["Location"],
    "warnings": [],
    "limitations": [],
    "createdAt": "2026-12-06T03:00:00.000Z",
    "completedAt": "2026-12-06T03:00:03.000Z"
  },
  "error": null
}
```

Illustrative unavailable-provider envelope from the production placeholder:

```json
{
  "ok": false,
  "result": null,
  "error": {
    "code": "provider_unavailable",
    "message": "AI-powered analysis is not available yet.",
    "recoverable": false
  }
}
```

Illustrative engine snapshot after rejecting an invalid response:

```json
{
  "status": "failed",
  "requestId": "e0365091-bfc6-4de1-832a-bce9bad8cd9e",
  "result": null,
  "error": {
    "code": "invalid_response",
    "message": "The analysis provider returned an invalid response.",
    "recoverable": true
  }
}
```

Illustrative engine snapshot after cancelling an active request:

```json
{
  "status": "cancelled",
  "requestId": "e0365091-bfc6-4de1-832a-bce9bad8cd9e",
  "result": null,
  "error": {
    "code": "cancelled",
    "message": "Analysis cancelled.",
    "recoverable": true
  }
}
```

## Section registry

| Section | Purpose | Dependencies | Personalization | Relevant sources |
| --- | --- | --- | --- | --- |
| `overview` Opportunity Overview | Summarize the opportunity and essential details. | None | None | None |
| `requirements` Requirements Analysis | Identify qualifications, experience and skills. | None | None | None |
| `compatibility` Profile Compatibility | Compare requirements with personal background. | `requirements` | Required for comparison | Profile, Skills, CV, Goals |
| `skillGaps` Skill Gap Analysis | Identify gaps against the available skills. | `requirements` | Required for comparison | Skills, CV, Profile |
| `eligibility` Eligibility Check | Evaluate mandatory conditions where supported by evidence. | `requirements` | Optional | Profile, CV |
| `recommendations` AI Recommendations | Suggest evidence-based application improvements. | None | Optional | Profile, Skills, CV, Goals, Career Test |
| `actionPlan` Application Action Plan | Identify preparation steps and tasks. | None | Optional | Profile, Skills, CV, Goals |
| `risk` Opportunity Risk Check | Surface potential warning signs for verification. | None | None | None |

For every section, `pending` is the initial requested state and `not_requested` is the initial and final unrequested state. Requested result states are `available`, `partial`, `insufficient_information`, `unavailable`, and `failed`. Available and partial records require nonempty structural data. All requested sections must be available for a completed result. Partial results require provider capability when capabilities are supplied. Dependency and personalization declarations are metadata that a future adapter must honor. Overview and Requirements apply their own versioned payload schemas within the existing section data field. Other sections retain their existing structural validation. See the [typed section contracts](OPPORTUNITY-ANALYZER-SECTIONS.md).

## Lifecycle and isolation

```mermaid
stateDiagram-v2
  [*] --> Idle
  Idle --> Validating
  Validating --> Ready
  Validating --> Failed
  Validating --> Cancelled
  Ready --> Analyzing
  Ready --> Unavailable
  Ready --> Failed
  Ready --> Cancelled
  Analyzing --> Partial
  Analyzing --> Completed
  Analyzing --> Unavailable
  Analyzing --> Failed
  Analyzing --> Cancelled
  Partial --> Idle
  Completed --> Idle
  Unavailable --> Idle
  Failed --> Idle
  Cancelled --> Idle
```

A run owns its timer and abort signal. Timeout defaults to 30 seconds and covers availability and execution. Cancellation and timeout settle the active run, then signal the adapter. The engine checks the active run after asynchronous boundaries and before publishing. The provider receives a request copy so its mutations cannot change the retained validation context. Reset succeeds while idle or terminal. A new start from a terminal state resets internally. Disposal blocks new starts before cancelling work, clears listeners, and restores idle state. Subscription returns an unsubscribe function. Ordered notifications isolate listener exceptions and provide each observer its own state copy.

## Privacy, security, and backend handoff

Responses must match request and provider identities, timestamps, language, category, and selected sections. Description evidence must quote the source, metadata evidence must match a supplied value, and authorized profile evidence requires verified availability for a requested source. Unknown evidence must be unverified. Provider findings and certainty labels receive structural checks. These checks do not establish accuracy, authenticity, or authorization. Result data has a maximum depth of 20, 1,000 entries per container, 100,000 UTF-16 code units per string, and aggregate budgets of 20,000 nodes and one million code units across keys and string values. Sparse arrays, enumerable nested accessor properties, dangerous keys, and non-JSON values are rejected. Transport byte limits and safe rendering of arbitrary provider content remain future integration responsibilities.

The default provider is intentionally unavailable. The test-only provider exercises outcomes with synthetic fixtures in tests. Neither the fixture nor its results enter production. Configuration and state are visit-scoped and in memory. User descriptions and provider output are untrusted. Raw provider messages are replaced with fixed messages before entering engine state.

A future authenticated adapter can implement the same methods and translate transport responses into the documented envelope. Production authentication, authorization, source access verification, redaction, data retention, extraction safeguards, transport limits, and persistence remain STEP 04.12 work. Decisions still open include transport endpoints, retry and cancellation behavior across the network, schemas for the remaining sections, and how verified evidence and authorized sources will be represented. No production endpoints are defined here.

## Running verification

From `frontend/`, run `node --test src/services/opportunity-analyzer/*.test.js` for the engine, `node --test tests/opportunityAnalyzer.test.js src/services/opportunityAnalyzerConfiguration.test.js` for UI and configuration, and `node --test` for the full suite. Run `npm run lint` and `npm run build`. For the Analyzer-specific lint scope, run `npm run lint -- --deny-warnings src/services/opportunity-analyzer tests/fixtures/opportunity-analyzer src/components/opportunity-hub/OpportunityAnalyzerSetup.jsx tests/opportunityAnalyzer.test.js`.

Use the local Vite preview at `http://127.0.0.1:5192/job-finder/analyzer` to verify input and readiness transitions, keyboard interaction, and responsiveness. The feature checkout lacks the Settings theme provider. Dark Mode verification applies the published theme tokens in Chrome. The production build retains the existing My Profile chunk-size warning. See the [verification report](OPPORTUNITY-ANALYZER-ENGINE-VERIFICATION.md) for final results.

## Recommendation section payload

STEP 04.07 adds the version 1 `general_review` payload for available and partial Recommendations. The response validator derives the expected items from the validated Requirements section and rejects mismatches. The `review_requirement` action provides general guidance without requesting personal data. See the [schema, category mappings, and integration limits](OPPORTUNITY-ANALYZER-RECOMMENDATIONS.md).
