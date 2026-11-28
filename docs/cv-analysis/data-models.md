# Implemented frontend data models

The following shapes describe frontend state, validation and browser persistence at `80d91c7`. See the [proposed API adapter boundary](api-contract.md) for transport concerns. “Optional” means omitted or null where the validator allows it. Unavailable numbers must not be represented by zero.

## Sources and revision

| Shape | Fields and behavior |
| --- | --- |
| Upload selection | `{source: "upload", file: File, format: "pdf" | "docx"}`. The single file is in browser memory. PDF preview uses a temporary object URL. DOCX preview is unavailable. |
| Saved selection | `{source: "saved", record}`. The owned CV repository record includes `id`, `title`, `status`, `data`, workspace ownership and timestamps when available. Eligible records are completed and must yield a usable snapshot. |
| Captured document | Upload uses `{source, name, format}`. Saved uses `{source, id, name, revision}`. The revision is `updatedAt ?? createdAt ?? null`. |
| Local result context | `{document, settings, selection, syntheticApplication?}` is attached by the lifecycle after result validation. The selected source and optional demo fixture are runtime state. Persisted context contains only minimal document metadata and normalized settings. |

Before active saved-source preview or reanalysis, the frontend re-resolves ownership and checks the analyzed title, revision and serialized editor data. A legacy missing revision does not qualify for historical preview or copy handoff. Historical preview checks the authorized ID and exact saved revision. Historical upload files are never retained.

## Structured snapshot

`createAnalysisSnapshot(record)` derives an independent, renderer-oriented representation from a freshly resolved completed CV. It returns null when identity, basic information or visible content fails eligibility; the eligibility wrapper also catches exceptions. The snapshot serves analysis, not editor reconstruction.

| Field | Meaning |
| --- | --- |
| `localCVId`, `revision` | Original local document identity and captured revision |
| `personal` | Nonempty strings drawn from `heading`, `fullName`, `jobTitle`, `careerLevel` and renderer-formatted contacts |
| `sections[]` | Visible nonempty sections with stable `id`, localized/custom `heading`, `column` (`main` or `sidebar`), and either `blocks` or `entries`. Left sidebar comes before main; otherwise main comes first. |
| `blocks[]`, `entries[]` | Blocks are `{text,role}`. Roles include `body`, `entry`, `subheading`, and `bullet`. Entries contain blocks and can carry a formatted `date`. The renderer does not carry entry IDs in these snapshot entries. |
| `template` | `id`, `header`, `sectionStyle`, `entryStyle`, `sidebarPosition` |
| `formatting` | `accent`, `fontFamily`, `fontSize`, `lineSpacing`, `margins`, `pageSize`, `columns` |
| `language`, `international` | Resolved locale plus `targetCountry`, `regionalFormat`, `direction`, `dateFormat`, `phoneFormat`, `addressFormat`, `headings`, `labels`. |

Hidden section content and the design photo payload are excluded from this representation. The contact fields may still be personal information. A future server needs an agreed entry-identity mechanism before returning an actionable experience-description target for a snapshot-only source. Do not infer identity from entry order or heading text.

## Settings

`careerLevel` is required and belongs to `student`, `fresh_graduate`, `entry_level`, `mid_level`, `senior_level`, `executive`. Normalization trims nullable `jobTitle`, `industry`, `specialization` and `targetMarket`. Industry and specialization are catalog identifiers; specialization must be valid for its industry. `customIndustry` and `customSpecialization` are required only when their respective selector is `custom`; inactive custom values must be empty. The job title and custom names allow up to 120 Unicode code points after trimming. `targetMarket` resolves against the frontend market catalog. Do not infer the market from the document language or localization.

## Lifecycle

Client state starts at `setup`. An explicit start creates a fresh `crypto.randomUUID()` operation ID and enters `submitting`, then `queued` or `running`. Terminal states are `completed`, `partial`, `failed` and `cancelled`. A cancellation enters `cancelling` first. Stage events are accepted only while running and use a nondecreasing zero-based index:

1. Validating your document
2. Extracting CV content
3. Checking ATS compatibility
4. Evaluating content and skills
5. Generating personalized recommendations
6. Preparing your analysis report

Progress must be finite in 0–100 or renders indeterminate. `stageBased` distinguishes progress represented by stages. Failed running attempts may capture `failedStage`. A mismatched ID, stale callback, abort or revoked workspace cannot update the current run. The development lifecycle accepts only `demo` results. An invalid result becomes `invalid-result` recovery with the user's source and settings retained.

## Result envelope

Required fields are numeric `schemaVersion: 1`, `rubricVersion: 1`, matching `operationId`, matching `status` (`completed` or `partial`), `provenance` (`demo` or `live`), `overall`, and the complete catalog of six unique `categories`. Optional fields include canonical ISO UTC `completedAt`, nonblank `summary`, `findings`, `sections` and `recommendations`. An available overall score requires completed status, `authoritative: true` and at least one available category. Completed reports allow only available or not-applicable categories. The validator returns null for invalid payloads rather than repairing or recalculating them.

Synthetic partial payload accepted by the current validator:

```json
{
  "schemaVersion": 1,
  "rubricVersion": 1,
  "operationId": "attempt-synthetic-01",
  "status": "partial",
  "provenance": "live",
  "overall": {"availability":"unable"},
  "categories": [
    {"id":"ats_compatibility","nominalWeight":25,"availability":"available","score":85,"classification":"very_good","criteria":[{"id":"ats_compatibility.extractability","points":20}]},
    {"id":"content_quality","nominalWeight":20,"availability":"pending"},
    {"id":"structure_formatting","nominalWeight":15,"availability":"pending"},
    {"id":"skills_relevance","nominalWeight":15,"availability":"unable"},
    {"id":"impact_achievements","nominalWeight":15,"availability":"not_applicable"},
    {"id":"grammar_language","nominalWeight":10,"availability":"pending"}
  ],
  "findings":{"status":"unavailable"},
  "sections":{"coverage":"unavailable"},
  "recommendations":{"status":"unavailable"}
}
```

All scored records use `availability` as `available`, `not_applicable`, `unable` or `pending`. Available scores are finite numbers from 0 through 100; classification must match the integer-rounded score. Nonavailable records can omit or null both fields. Overall additionally permits optional `summary` and boolean `authoritative`. A category contains `id` and exact `nominalWeight`. Optional `effectiveWeight` is 0–100 and must be zero when supplied for a nonavailable category. Optional criterion rows `{id,points}` exist only on available categories, must be unique and belong to that category, and points must lie within the catalog maximum. See [Scoring rubric](scoring-rubric.md).

## Findings, evidence and sections

- `findings.status` is `complete`, `incomplete` or `unavailable`. Complete requires a records array, including an empty array for zero. Incomplete may omit records. Unavailable carries no records. The displayed counts require complete coverage.
- Each finding requires a unique whitespace-free `id`, type `strength`, `improvement` or `critical`, a catalog `categoryId`, nonblank `title` and `description`. Optional fields are `priority` (`high`, `medium`, `low`), `criterionId` from the category, `sectionId`, `sectionLabel`, `recommendation` text and `evidence`.
- Evidence is an array of records with at least one of `excerpt`, `explanation`, `sectionId`, `sectionLabel`, positive safe integer `page`, or catalog `criterionId`. Criteria must belong to a supplied category. Page numbering establishes a location hint rather than an extraction guarantee. Text is displayed as plain text.
- `sections.coverage` is `complete`, `incomplete` or `unavailable`. The first two require a records array. Unavailable carries no records. Complete only permits available or not-applicable rows.
- Section rows require unique `id`, nonblank `label`, `presence` (`present` or `absent`) and the normal score fields. Optional fields are `sectionType`, `sectionId` (unique rendered document instance), `assessment`, `explanation`, `recommendation` text, `evidence`, `strengths`, `improvements`, `findingIds` and `recommendationIds`. Insights carry `text` and optional evidence; only improvements may supply priority. IDs are nonblank with no whitespace. Custom and localized labels are independent of identity.
- Present/available rows may use `analyzed` or `needs_improvement`. An absent row must be not applicable and have no instance ID or nonempty insight lists. Its `missing_recommended` assessment, if supplied, requires an explanation. Present/nonavailable rows carry no assessment or nonempty insight lists. Section findings resolve to current findings. Section recommendation IDs resolve to recommendations that link back to the section. The validator can receive a visible-instance allowlist for section instances and section/insight evidence; it is not a complete server-side ownership or evidence audit.
- Section summary counts use available scores only. Strong means rounded score at least 80. The remaining available scores count as Need Improvement. Incomplete coverage with no available sections gives unavailable counts.

See [Recommendation contract](recommendation-contract.md) for recommendation fields, evidence links and structured edit targets.

## Browser records

Browser-local IndexedDB `ai-career-analysis` version 1 has separate `analyses` and `suggestions` stores. Both are keyed by `[workspaceId, identity]` and indexed by workspace. The record version is also 1.

- Analysis row contains `version`, `workspaceId`, independent `id`, `identity` (operation ID), ISO UTC `savedAt`, and validated `report`. Report fields are allowlisted, including minimal captured `context.document` and normalized settings. Historical reads revalidate and omit malformed rows with an error indication. Deleting a report preserves the source CV and independently saved suggestions.
- Suggestion row has the same storage metadata, plus `attemptId`, `provenance`, minimal `source`, `sections` as `{id,label}` pairs, and self-contained `recommendation` with its ID, type, title, explanation and optional description, priority, original text, suggested text and reviewed `edited` text. Its `identity` is the JSON encoding of `[operationId, recommendationId]`. The saved-suggestion record omits actionable targets. First save wins on duplicate identity.
- The real adapter accepts `live` provenance. An explicitly enabled development adapter accepts `demo` in memory. Neither report nor suggestion storage is shared with the CV document store. Sign-out or workspace revocation removes access. The browser implementation does not provide account sync or guarantee deletion of inaccessible browser data.
