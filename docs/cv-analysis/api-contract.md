# Proposed Analyze CV API contract

All paths, headers, status codes and payload envelopes on this page are proposals for agreement. No API calls or endpoints are implemented by this documentation. Confirmed client-side shapes are in [Data models](data-models.md).

## Authentication and transport

Use HTTPS and the product's agreed authenticated session or access token. The server resolves the account, workspace membership and permission on **every** request, including polling, cancellation, retry and saved-record access. A workspace path parameter, operation ID, client-generated identifier or browser storage token is never sufficient authorization. For a cookie-based design, agree on credentialed CORS and CSRF protection for state changes. Return `401` for missing/expired authentication. Use one consistent policy for unauthorized workspace/resource access, preferably `404` for resources whose existence should not be disclosed and `403` for a known workspace action the authenticated caller cannot perform.

Use `Cache-Control: no-store` on sensitive responses. Keep payloads out of URL parameters and telemetry. JSON examples are synthetic. For a PDF/DOCX upload, propose multipart with the same JSON metadata and exactly one file part. Decide whether a scoped upload receipt should replace multipart before implementation.

## Resources and operations

Proposed base path is `/api/v1/workspaces/{workspaceId}`.

| Method and relative path | Purpose | Success |
| --- | --- | --- |
| `POST /cv-analysis/attempts` | Accept one authorized source and the selected settings | `202` with attempt state |
| `GET /cv-analysis/attempts/{operationId}` | Read authoritative progress or terminal state and result | `200` |
| `POST /cv-analysis/attempts/{operationId}/cancel` | Request cancellation | `202` pending or `200` terminal |
| `POST /cv-analysis/attempts/{operationId}/retry` | Deliberate new evaluation of an eligible failure | `202` with a new attempt |
| `POST /cv-analysis/saved-analyses` | Explicitly save a report from an authorized terminal attempt | `201` new or `200` replay |
| `GET /cv-analysis/saved-analyses` | List saved report metadata | `200` with a page |
| `GET /cv-analysis/saved-analyses/{analysisId}` | Read an immutable historical report | `200` |
| `DELETE /cv-analysis/saved-analyses/{analysisId}` | Remove the saved report only | `204` |
| `POST /cv-analysis/saved-suggestions` | Independently save a recommendation and optional reviewed text | `201` new or `200` replay |
| `GET /cv-analysis/saved-suggestions` | List saved suggestions | `200` with a page |
| `GET /cv-analysis/saved-suggestions/{suggestionId}` | Read a self-contained saved suggestion | `200` |
| `DELETE /cv-analysis/saved-suggestions/{suggestionId}` | Remove the saved suggestion only | `204` |

## Start, poll and cancel

Preferred account-backed source request below. The source revision is checked by the server, and the server resolves the visible analyzed representation from the authorized document. Today, saved CVs are local. A migration or an explicitly authorized, minimized snapshot submission protocol is a prerequisite for that path. Do not assume `localCVId` is a server ID. For an upload use `{"type":"upload","format":"pdf"}` for the source plus the file part. Do not send the raw editor record.

```json
{
  "clientOperationId": "attempt-synthetic-01",
  "source": {"type":"saved","documentId":"cv-synthetic-01","revision":"2026-01-10T12:00:00.000Z"},
  "settings": {"careerLevel":"student","jobTitle":"Reporting Assistant","industry":null,"specialization":null,"targetMarket":null}
}
```

Proposed `202 Accepted` response with a `Location` pointing to the attempt resource. Poll that resource subject to server pacing. A server may return `Retry-After` with a throttled response. The operation ID shown here echoes the client operation ID so the current result validator can match it. If server IDs differ, an agreed adapter must maintain separate correlation identities.

```json
{"operationId":"attempt-synthetic-01","state":"running","stage":2,"progress":45}
```

The initial response may use `state: "queued"`, omit `stage` and use `progress: null`. Proposed terminal states are `completed`, `partial`, `failed` and `cancelled`. Proposed nonterminal states are `queued`, `running` and `cancelling`. A terminal success wraps the [result payload](data-models.md#result-envelope) in `result`, with matching operation ID and terminal status. Supply `stage` as the zero-based index from [lifecycle](data-models.md#lifecycle), or omit it when unknown. An adapter must feed only legal state transitions to the current reducer, including a running transition before a completed/partial result when polling skipped intermediate states. A stage ordinal by itself does not indicate a percentage. Failed jobs return safe structured failure codes. Cancelled jobs carry no publishable result.

```json
{"operationId":"attempt-synthetic-01","state":"cancelling","progress":null}
```

Cancellation is best effort and must race safely with completion. Proposed atomic rule is first committed terminal state wins. An accepted cancellation request does not guarantee cancellation. A later poll reports the committed winner. A client should stop presenting updates for a discarded operation or revoked workspace even if the server completes it. Never overwrite a newer attempt.

## Retry and saved records

Require `Idempotency-Key` on mutating POSTs. Scope keys by authenticated principal/workspace and operation, and bind them to equivalent validated input. The same key and input replay the committed response. Reusing a key with different input returns `409 IDEMPOTENCY_CONFLICT`. Agree on key retention and upload equivalence rules. A transport retry repeats the original request and key. An intentional job retry uses a fresh key and new attempt ID, rechecks source authorization/revision and is allowed only when source retention makes reprocessing possible. Do not retry a stale or expired upload silently. Proposed retry request is `{"clientOperationId":"attempt-synthetic-02"}`.

Save by server-owned attempt reference so submitted scores cannot become authoritative. The examples show an explicit partial-report save and an independent suggestion save from a separate completed attempt:

```json
{"operationId":"attempt-synthetic-01","acceptPartial":true}
```

```json
{"operationId":"attempt-synthetic-03","recommendationId":"rec-summary-01","edited":"I support monthly reporting."}
```

Proposed save response examples:

```json
{"analysisId":"report-synthetic-01","operationId":"attempt-synthetic-01","savedAt":"2026-01-10T12:10:00.000Z","status":"partial"}
```

```json
{"suggestionId":"suggestion-synthetic-01","operationId":"attempt-synthetic-03","recommendationId":"rec-summary-01","savedAt":"2026-01-10T12:15:00.000Z"}
```

Require explicit partial acceptance only for a partial result. A report ID is independent from the attempt and CV IDs. Deduplicate reports by workspace/attempt and suggestions by workspace/attempt/recommendation, even across different idempotency keys. Preserve the original AI suggestion separately from reviewed text and historical source metadata. Deleting a report neither deletes the CV nor cascades to suggestions. Delete replay should remain harmless without disclosing foreign resources. Opening a saved report does not execute analysis or mutate the report.

Proposed list response and query conventions:

```json
{
  "items":[{"analysisId":"report-synthetic-01","operationId":"attempt-synthetic-01","sourceName":"Synthetic CV","savedAt":"2026-01-10T12:10:00.000Z","status":"partial","overall":{"availability":"unable"}}],
  "nextCursor":null
}
```

Use an opaque workspace/filters-bound cursor and stable newest-first order with a unique tie-breaker. Proposed `limit` default 20, maximum 100. Optional search by name and suggestion priority/section filters need agreement. Score information may be unavailable. The first newest report is the latest, not the highest scoring. Use equivalent pagination for suggestions with suggestion metadata and a self-contained redacted read model. A proposed full report response wraps `analysisId`, `savedAt` and `result` plus minimal analyzed source/settings metadata; the frontend adapter maps that metadata to its own context.

## Errors and versioning

Example safe error envelope:

```json
{"error":{"code":"SOURCE_REVISION_MISMATCH","message":"The selected document revision is no longer available.","retryable":false,"requestId":"request-synthetic-17"}}
```

| HTTP | Proposed machine codes and behavior |
| --- | --- |
| `400` | `INVALID_REQUEST`, `INVALID_CURSOR` |
| `401` / `403` / `404` | `AUTH_REQUIRED`, `FORBIDDEN`, `NOT_FOUND` with the ownership policy above |
| `409` | `SOURCE_REVISION_MISMATCH`, `IDEMPOTENCY_CONFLICT`, `INVALID_ATTEMPT_STATE`, `PARTIAL_CONFIRMATION_REQUIRED` |
| `410` | `SOURCE_EXPIRED` for an authorized source that can no longer be retried |
| `413` / `415` | `FILE_TOO_LARGE`, `UNSUPPORTED_MEDIA_TYPE` |
| `422` | `INVALID_SETTINGS`, `INVALID_FILE`, `UNREADABLE_DOCUMENT`, `INVALID_RECOMMENDATION` |
| `429` | `RATE_LIMITED`, honor server pacing and backoff |
| `500` / `503` | `PROCESSING_ERROR`, `TEMPORARILY_UNAVAILABLE`, generic safe feedback |

Use distinct asynchronous terminal reasons for extraction failures, processing timeout and cancellation. Never put filenames, document text, evidence, raw exception details or tokens into error messages or logs. The frontend's existing error keys are internal and may need mapping.

The proposed HTTP `v1` prefix is separate from numeric result `schemaVersion: 1`, `rubricVersion: 1`, and local record version. Preserve old historical versions as authored. Agree on negotiation, compatible additions and migration before sending new versions to a v1 client. A client should reject malformed or unsupported results rather than reinterpret scores or evidence.
