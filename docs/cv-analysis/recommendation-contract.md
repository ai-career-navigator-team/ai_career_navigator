# Recommendation contract and document protection

## Current frontend payload

A recommendation collection uses `status` of `complete`, `incomplete` or `unavailable`. Complete and incomplete require an array of records, which can be empty. Unavailable omits records or uses null. A missing collection is accepted only without section recommendation links. Recommendation and High Priority counts are unavailable when coverage cannot establish the count and no records exist.

Each record needs a unique, whitespace-free `id`, matching `attemptId`, nonblank `title`, `explanation`, `type`, and `applicability`. Optional fields are `description`, `priority` (`high`, `medium`, `low`), `categoryId`, `sectionIds`, `findingIds`, `evidence`, and the text/target fields below. References must be unique within each list and resolve within that result. Section references use the section instance ID or the result row ID if an instance ID is missing. Section recommendation links must resolve back to their section. A criterion reference in evidence must belong to the recommendation's category when specified. See [Data models](data-models.md#findings-evidence-and-sections).

| Type | Text | Application |
| --- | --- | --- |
| `guidance` | Explanation only; original and suggested text absent | Read or copy |
| `replacement` | Nonblank `original` and `suggested` | Before and After; structured application only when eligible |
| `addition` | Nonblank `suggested`; no original | Proposed text for review/copy |

Applicability is `manual`, `structured` or `unsupported`. Only a structured replacement has a target. It must use `replace_text`, carry the same attempt ID, include document ID and a nonblank revision, cite its section in `sectionIds`, and have `target.expected` exactly equal to `original`. The resulting example record needs a matching summary section and attempt in the parent result.

```json
{
  "id":"rec-summary-01",
  "attemptId":"attempt-synthetic-03",
  "title":"Clarify the professional summary",
  "explanation":"The revised wording makes the same responsibility easier to scan.",
  "type":"replacement",
  "applicability":"structured",
  "sectionIds":["summary"],
  "priority":"high",
  "original":"I help maintain monthly reports.",
  "suggested":"I support the maintenance of monthly reports.",
  "target":{
    "operation":"replace_text",
    "attemptId":"attempt-synthetic-03",
    "documentId":"cv-synthetic-01",
    "revision":"2026-01-10T12:00:00.000Z",
    "sectionId":"summary",
    "field":"summary",
    "expected":"I help maintain monthly reports."
  }
}
```

This example illustrates a record shape independently of the unavailable recommendation collection in the [partial report example](data-models.md#result-envelope).

## Exact edit allowlist

| Target field | Section instance | Entry ID | Destination | Limit |
| --- | --- | --- | --- | ---: |
| `summary` | `summary` | Omitted or null | `basicInformation.summary` | 500 |
| `experience_description` | `experience` | Required, exactly one match | `workExperience[].description` | 1,000 |

Apply requires nonblank reviewed text and enforces JavaScript string length in UTF-16 code units, matching the existing editor field limits. The result validator checks the record shape. The review and application paths enforce those limits. No arbitrary paths, whole-document replacement, array indexing by display position, credential edits, or structured additions are supported.

## Review and copy-first handoff

The original AI text is immutable in the active result. User edits are separate. An explicit review confirmation is cleared when text changes. Clipboard success is shown only after a successful clipboard write. Temporary bookmarks and independently saved suggestions remain distinct. Saved suggestions retain their original and reviewed text and are read/copy only.

Before apply, the client checks the active workspace, attempt, original document identity and exact revision, visible target section, uniquely identified entry when required, and exact expected-original value in both the source and the working copy. The section cannot be hidden. A reviewed change deep-clones into an attempt-local working copy. Applied recommendation IDs and target tuples prevent duplicates and conflicting replacements. Neither the CV nor its analyzed snapshot changes.

For authorized live saved-CV results, copy preparation re-resolves the source and replays the reviewed changes against it. The copy starts from the full editor record, so unrelated template, international, section and hidden content are preserved without including hidden content in the analysis snapshot. An unchanged starting copy is permitted. A freshly allocated ID enters explicit new-document mode. Opening or cancelling does not save it. The save transaction checks original revision and ownership again, writes only the independent ID, rejects collisions and can recover an equivalent committed retry. Draft promotion targets that same copy ID. Historical reports and uploaded PDF/DOCX do not offer structured application or automatic reconstruction.

The isolated development fixture supplies a synthetic document and a separate in-memory save adapter. Demo suggestions never target a real CV. See [Security and privacy](security-privacy.md) for the corresponding backend safeguards.

## Backend agreement

AI must never invent qualifications, employment, experience, achievements, dates, contact details or other personal information. Preserve the source meaning. When information is missing, ask for user-supplied facts or provide contextual guidance. A suggestion is not factual certification. Return structured replacements only where document/entry identity and exact expected text are reliable. A snapshot-only source currently lacks stable entry IDs in rendered entry blocks. Until an explicit mapping is agreed, return manual guidance or non-applicable structured suggestions as `manual`/`unsupported` records without a target.
