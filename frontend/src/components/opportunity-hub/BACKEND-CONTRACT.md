# Job and Internship Hub — integration handoff

Status: frontend preparation only. Proposed contracts require backend agreement. No endpoints, credentials or live services are configured by this change.

## Opportunity Analyzer (existing contract)

Reuse `src/services/opportunity-analyzer/apiProvider.js`, `request.js`, `response.js`, `models.js` and section validators. The injected transport receives `{ operation: 'analyze', request, signal }`. Success is `{ ok: true, result, error: null }`; result must pass the existing validator, including request ID, provider ID (`opportunity-api-v1`), schema version, timestamps, requested sections, evidence and section payloads. The default provider is unavailable. URL extraction and personalization remain disabled; do not claim profile access or eligibility. Backend must enforce authorization, validate inputs and prevent SSRF before any future URL extraction. Cancellation currently discards late responses; remote cancellation requires a separate agreed mechanism. History is local, explicit-consent and workspace scoped; verify history compatibility before switching providers.

## Networking Assistant (proposed v1)

`src/services/networkingApiProvider.js` exposes an optional injected transport. It is not wired into the current UI. Existing local templates remain the default. Transport receives `{ operation: 'generateNetworkingMessage', request, signal }`. Request fields: `schemaVersion: 1`, `type`, `sender`, `recipient`, `organization`, `context`, `language`, `tone`, `length`. Reuse existing message validation. Success: `{ ok: true, schemaVersion: 1, message: string, error: null }` (1–5000 characters, nonblank). Adapter maps failures to safe codes; no raw server errors are displayed. Future UI integration must obtain explicit permission before sending context, expose loading/cancel/error states, discard stale results and preserve manual review and draft saving. Never automatically send a message. Availability here means configured, not a live health check.

## Discovery (proposed, not implemented)

Keep external search and approved URL validation as fallback. Agree on authenticated transport operations `searchOpportunities` and `searchOrganizations`. Reuse `validateSearchRequest` and `normalizeOrganizationSearch` respectively. Proposed request envelope: `{ schemaVersion: 1, criteria, cursor: null|string, limit }`. Proposed response: `{ ok: true, schemaVersion: 1, items, nextCursor: null|string, error: null }`. Agree item schemas against existing saved-record validators before implementation. Require stable source IDs, source URLs, provenance and verification timestamps; never fabricate listings, contacts or availability. Backend owns licensed data access, pagination, rate limits and validation. Frontend must validate returned URLs, handle empty/error/loading states and label external sources.

## Collections and synchronization (proposed, not implemented)

Collections: saved opportunities, organizations, contacts, networking drafts, applications and analyses. Existing local readers and validators remain authoritative for the current UI. Agree list/upsert/delete operations with authenticated account scope, stable IDs, server revisions, pagination and explicit conflict responses. Proposed mutation fields: collection, record ID, expected revision, operation ID, validated record (upsert only). Server must enforce ownership and idempotency; never trust browser workspace IDs as authentication. No automatic upload of existing local records. Require user consent, migration preview, conflict resolution, deletion semantics and tests for account isolation. Preserve original timestamps; do not invent historical activity. Analysis history has separate consent and personalization restrictions.

## Release gates

Backend owner and frontend owner must agree actual endpoints, authentication, schemas, error codes, timeouts and privacy requirements. Test malformed responses, expired sessions, authorization, cancellation, duplicate mutations, conflicts, offline behavior and cross-account isolation. Keep secrets server-side. Do not enable providers until end-to-end verification succeeds. Current frontend uses local templates, external search and browser storage; no synchronization or live AI is implied.
