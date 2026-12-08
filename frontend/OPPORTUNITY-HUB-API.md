# Opportunity Hub — integration handoff (proposed v1)

All endpoints remain proposals. No production transport, authentication or synchronization is enabled.

## Resource contracts

- [Analyzer](OPPORTUNITY-ANALYZER-API.md): /api/v1/opportunity-analyses
- [Applications](OPPORTUNITY-APPLICATIONS-API.md): /api/v1/applications
- [Contacts](OPPORTUNITY-CONTACTS-API.md): /api/v1/organizations/{organizationId}/contacts
- [Networking](OPPORTUNITY-NETWORKING-API.md): /api/v1/networking/messages/generate and /api/v1/networking/drafts
- [Organizations](OPPORTUNITY-ORGANIZATIONS-API.md): /api/v1/saved-organizations
- [Saved opportunities](OPPORTUNITY-SAVED-API.md): /api/v1/saved-opportunities

## Proposed shared rules (backend approval required)

- Server derives ownership from authenticated session; never trust client owner IDs. Agree on session transport, CSRF protection where applicable, and expiry before activation. Clear remote state and cancel pending requests on session change. Local records are not authenticated records.
- Preserve each resource's existing schema and the Analyzer v1 envelope. For collection reads propose {items, nextCursor}; null cursor means end. Validate every record before display. Unknown/unavailable counts are not zero.
- UI states: idle, loading, success, empty (confirmed successful empty response), unavailable, error, cancelled. Never replace existing records on failed writes. Ignore stale responses after session or request changes.
- Proposed HTTP mapping: 400/422 validation, 401 authentication required, 403 forbidden, 404 not found, 409/412 revision conflict, 429 rate limited, 5xx unavailable. Do not display raw server errors. No automatic mutation retries. Agree on revision preconditions and idempotency keys before activation.
- Cancellation stops client waiting, not necessarily server execution. Reconcile ambiguous mutation outcomes before retrying. Server controls IDs, timestamps and application history.
- Migration requires explicit consent, preview, ownership validation, duplicate policy and confirmed server success. Never silently upload or erase local records. Resolve interview timezone semantics first.
- No arbitrary URL fetching, automatic applications or message sending. Personalization remains disabled until trusted evidence and consent are implemented.

## Acceptance gates

Backend owner must approve endpoint schemas, auth, pagination, quotas, revisions, retention/deletion, error mapping and migration. Integration tests must cover session expiry, cross-owner denial, stale responses, conflicts, malformed payloads and cancellation. Browser-local mode remains unchanged until approval. This document does not implement a network client.
