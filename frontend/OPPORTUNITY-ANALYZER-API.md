# Opportunity Analyzer — proposed API contract

No endpoint is confirmed. The adapter is disabled by default and accepts an injected transport, not a URL or token. The backend owner must approve authentication, authorization, retention and transport before activation.

## Proposed operations

- POST /api/v1/opportunity-analyses: existing request.js v1 payload; response.js v1 envelope. Provider ID: opportunity-api-v1. Server authenticates the session, validates every field, limits payload size and rate, and treats source text as untrusted data. Never fetch arbitrary user URLs in this version.
- GET /api/v1/opportunity-analyses: future authenticated history, paginated and scoped to server-derived owner.
- PATCH /api/v1/opportunity-analyses/{id}: future rename, owner check.
- DELETE /api/v1/opportunity-analyses/{id}: future deletion, owner check.
- Saving requires explicit consent; do not automatically persist requests. Server must define retention and deletion semantics. Local history is not account storage.

Transport receives operation, request and AbortSignal. Map HTTP failures to existing safe error codes; never expose raw server messages or credentials. Abort stops client waiting, not necessarily server execution. No automatic retries. Use requestId for correlation and server-side idempotency. Authentication service currently has no implemented login API. Do not derive authorization from local profile or CV workspace. Personalized results remain unsupported until trusted evidence and consent are implemented.

The adapter is a contract foundation only. Production setup remains disabled. Full lifecycle-to-results wiring and history integration require subsequent validation; no real API calls or account synchronization are enabled.

## Frontend composition

The Analyzer accepts an injected provider, confirmed availability and optional history store. The engine retains the validated request on successful completion. Results and explicit-consent saving use that request. Default route supplies none of these dependencies, so analysis and persistence remain disabled. The integration owner must supply a stable provider and a correctly scoped history store, and remount the Analyzer on session changes. No authentication or network transport is implemented here.
