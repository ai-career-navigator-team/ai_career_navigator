# Proposed saved contacts API

GET/POST /api/v1/organizations/{organizationId}/contacts; PATCH/DELETE /api/v1/organizations/{organizationId}/contacts/{id}. Backend must enforce authenticated ownership, validate fields and public HTTPS source, enforce quotas and concurrency, and support deletion. Local records are browser-wide, unverified and not synchronized. Migration requires explicit consent. No transport is enabled.
