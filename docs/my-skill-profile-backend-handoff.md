# My Skill Profile backend handoff

## Implemented frontend

`/my-skills` links to `/my-skills/profile`. [MySkillProfile.jsx](../frontend/src/pages/MySkillProfile.jsx) reads identity and the optional career goal from `UserContext`. It resolves a storage scope with [skillWorkspace.js](../frontend/src/services/skillWorkspace.js) and remounts the profile subtree when that scope changes. [useSkillCollection.js](../frontend/src/components/my-skills/profile/useSkillCollection.js) loads records, exposes retry, and updates the displayed collection after a transaction commits. The overview, list and AI Insights all consume that same collection. Search, filters and sorting run in memory without changing collection-wide statistics. Skill suggestions come from a static list and custom names are supported.

The [skill repository](../frontend/src/services/skillRepository.js) stores records in the origin-scoped IndexedDB database `ai-career-skills`, version 1, store `skills`. A local insertion sequence preserves default order. Unique compound indexes enforce identity and normalized-name uniqueness within the scope. The scope combines the workspace with the first available identity of profile ID, normalized email, or normalized username. With no identity it uses a guest partition for the workspace.

### Skill record

| Field | Current meaning |
| --- | --- |
| `id` | Stable client-generated UUID for skills created in the UI |
| `name` | Required display name. Leading and trailing whitespace is trimmed and internal whitespace is collapsed. Uniqueness compares the resulting name case-insensitively within the scope |
| `category` | One of `technical`, `soft`, `digital`, `language`, `management`, `creative`, `other`. Reads recognize the legacy labels |
| `proficiency` | Self-reported level. Choices are Beginner, Elementary, Intermediate, Advanced and Expert |
| `description` | Optional trimmed text |
| `assessment` | Null, in-progress, or completed with optional assessed proficiency. Editing a skill preserves the assessment object |
| `createdAt`, `updatedAt` | ISO timestamps for locally persisted records |
| `revision` | Integer starting at 1 and increasing on each successful edit |

Assessment completion counts independently of whether a level is present. The card, proficiency filter and Advanced Skills statistic use a recognized completed assessment level when available and otherwise use the self-reported level. Advanced and Expert count toward Advanced Skills. A skill with an assessment may only change the capitalization or spacing of its name. Local deletion removes the skill and its attached assessment data from IndexedDB.

### Repository interface

All operations are asynchronous.

| Operation | Result |
| --- | --- |
| `list(scope)` | Records in default insertion order |
| `getById(scope, id)` | One record or null |
| `create(scope, skill)` | Committed skill with initial revision and timestamps |
| `update(scope, id, expectedRevision, fields)` | Committed skill with the next revision and preserved assessment |
| `remove(scope, id, expectedRevision)` | Resolves after deletion commits |

Local duplicate writes yield `duplicate`. Edits and deletes compare the expected revision inside a write transaction and report `conflict` for a mismatch or missing record. Forms preserve input on failure. For a conflict, the UI directs the user to close the dialog and reload. A failed collection load offers Retry.

### AI Insights

[AIInsights.jsx](../frontend/src/components/my-skills/profile/AIInsights.jsx) renders empty, insufficient, ungenerated, loading, successful, failed, outdated and unavailable states. The shipped [service](../frontend/src/services/aiInsightsService.js) has no generation function. It performs zero network requests. The component accepts a scoped saved response, a service adapter and an optional Skill Development path, which remain disconnected in the shipped profile.

The [input model](../frontend/src/components/my-skills/profile/aiInsightsModel.js) uses the career goal and a canonical skill snapshot ordered by stable ID. It includes normalized categories, descriptions, self-reported and assessed levels as separate fields, and assessment status. Its collection revision is a deterministic serialization of relevant input fields. A saved success with a different revision is marked outdated, including after removing the final skill. Other user or workspace responses are ignored. Requests are aborted on scope change or unmount.

The response contains an insight ID, scope, skill collection revision, status, generation timestamp, analysis summary, and arrays for strengths, improvement areas, recommended skills and learning priorities. Each array item has a title and supporting explanation. The UI consumes text fields and renders no provider markup.

## Proposed backend contracts

These are integration proposals. The routes and server behavior below are future work. Each route is relative to `/api/workspaces/{workspaceId}/skill-profile`. Resolve the subject from the authenticated session and authorize access to that subject's profile in the requested workspace on every operation.

| Method and path | Request | Result |
| --- | --- | --- |
| `GET /skills` | Optional cursor when pagination becomes necessary | `200 { skills, collectionRevision }`, ordered consistently |
| `GET /skills/{id}` | Stable skill ID | `200` with a skill record, or `404` |
| `POST /skills` | `{ id, name, category, proficiency, description }` with an idempotency key | `201` with canonical record and revision |
| `PATCH /skills/{id}` | Editable skill fields and `If-Match` with the current record revision | `200` with canonical record and incremented revision |
| `DELETE /skills/{id}` | `If-Match` with the current record revision | `204` after committed deletion |
| `GET /insights` | Authenticated workspace request | `200` with the latest authorized response, or `204` when absent |
| `POST /insights` | `{ collectionRevision }` and an idempotency key | `202 { jobId, status }` or `200` for a completed result |
| `GET /insights/jobs/{jobId}` | Authorized job ID | `200` with pending, failed, or successful job status and result when available |

Return structured errors such as `{ code, message, fieldErrors }`. Use `401` for an unauthenticated session, `403` for unauthorized workspace access, `409` for duplicate names, `412` for stale preconditions, `422` for invalid fields, and appropriate rate-limit and temporary-failure responses. Map those to the repository and insights UI states. Treat missing resources consistently without disclosing whether records exist in other scopes.

### Authentication, authorization and validation

Use an authenticated backend session or appropriately scoped access token over HTTPS. Derive the user from trusted session claims and authorize workspace membership and profile ownership for every list, record, import and insight job operation. Client partition strings, email, username, local UUIDs and revision values are input rather than authorization evidence. With cookie sessions, protect write operations against cross-site requests. Keep AI credentials in server-side secret storage.

Validate names and descriptions with explicit size bounds, supported category IDs and proficiency enums on the server. Canonicalize names consistently and enforce transactional uniqueness by user, workspace and normalized name. Generate timestamps and revisions on the server. Apply revision preconditions atomically with the write. Reject assessment fields on user-authored create and edit requests. Keep errors and logs free of credentials and sensitive profile contents.

### Assessment integration

Use a server-owned assessment record linked by stable skill ID and scoped to the same subject and workspace. Only trusted assessment operations may update status or assessed proficiency. Update the collection revision when assessment status or results change. Preserve assessment data across self-reported edits and agree on deletion, retention and audit behavior before enabling backend removal. The local delete warning describes current local behavior.

### AI Insights integration

Generate from the server's authorized skill snapshot and available career goal. Preserve assessment provenance and avoid using self-reported levels as independently verified evidence. Limit the data sent to the provider, keep provider requests server-side, and validate structured responses before returning them. Store execution status and successful results against the workspace, subject and source revision. If the profile changes while generation runs, retain the original revision so the result can be shown as outdated. Use a server-issued opaque collection revision and update the current client comparison to use the same token. The current serialized revision is a local equality comparison, not an authentication credential.

Feed the latest saved result to the panel after scoped loading. Implement the adapter's `generate(input, { signal })` by starting and polling an authorized backend job until a terminal result. Respect cancellation in the client and preserve the prior success through a failed re-generation. Supply the Skill Development link when its functional route is shipped.

### Synchronization and migration

Use the backend as the canonical collection once connected. Commit writes before replacing the visible snapshot. Refresh on scope change and after conflict, retain unsaved edits for review, and require an explicit retry against the latest revision instead of silently overwriting newer data. Invalidate cached insights when the collection token changes. Coordinate revisions, deletion and ordering across tabs and devices. If offline mutations are introduced later, define an explicit queue and reconciliation policy.

Migrate local data through an authenticated, workspace-authorized import with explicit user selection of the source partition. Keep guest data separate until a user chooses to import it. Preserve stable IDs when possible, normalize legacy category labels, and surface ID and name collisions for review. Treat local proficiency as self-reported and verify assessment provenance independently. Make the import idempotent, allow retries after partial failure, and keep local data until the server confirms import and reconciliation. Plan for previous email- or username-keyed partitions when transitioning to server subject IDs.

## Frontend integration points and known limitations

- Replace or adapt [skillRepository.js](../frontend/src/services/skillRepository.js) beneath [useSkillCollection.js](../frontend/src/components/my-skills/profile/useSkillCollection.js). Keep its committed-write semantics and map API errors to stable UI error codes.
- Replace the profile identity fallback with trusted session and workspace IDs. Local partitioning prevents accidental UI mixing. Any same-origin script, browser user with developer tools, or compromised frontend can inspect or alter IndexedDB. Local assessment fields and revisions are mutable client data. Browser storage is origin- and browser-profile-specific and can be cleared or blocked.
- Tabs do not receive live collection broadcasts. IndexedDB transactions prevent stale writes and duplicates, but an open tab can display an older snapshot until it reloads. Conflict recovery currently requires a reload. Skills and filters do not sync across devices, and local filters reset on reload.
- The shipped UI does not persist AI Insights, run assessments, or generate AI. Skill Assessment and Skill Development are placeholders. Assessment provenance and authorization must be established by the backend before relying on local-looking results.
