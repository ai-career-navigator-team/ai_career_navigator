# Career Match — integration readiness

The existing UI remains in explicitly labelled local/demo mode. The optional
transport factory composes existing match, comparison and discovery contracts;
it is not enabled in production UI. No endpoints or credentials are assumed.
The backend team must agree HTTPS POST URLs, bearer authentication (or agree a
replacement transport), CORS, schemas, and authorization before activation.
Token acquisition is injected per request; tokens are not persisted here.
The server must derive user identity from the authenticated session, not email
or username supplied by a client. Do not treat browser profile keys as security.

Transport uses a bounded deadline, abort signal, safe error mapping and no
automatic retries (recalculation may mutate state). Retry only on explicit user
intent; agree idempotency keys before enabling mutation retries. Existing UI
request lifecycle protections must remain active on connection.

Favorites and comparison/history records are currently browser-local. Agree
server-owned IDs, revisions, conflict handling, deletion semantics and migration
consent before syncing; never upload guest data automatically. Do not overwrite
remote records with stale local snapshots. Cross-device sync is not implemented.
Market data requires dated evidence and real AI requires a connected provider.
See existing match API, comparison and discovery contracts for payload schemas.

Release gate: backend contract approval, authenticated staging integration,
identity switching/logout tests, real provider validation, sync conflict tests,
and end-to-end error/retry tests. Current tests use injected fake transport only.
