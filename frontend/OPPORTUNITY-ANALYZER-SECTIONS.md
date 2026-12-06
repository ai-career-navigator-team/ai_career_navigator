# Opportunity Overview and Requirements Analysis

STEP 04.04 adds two independently versioned section payloads inside the existing engine response. The outer response version, request contract, lifecycle, and section statuses are unchanged. Available and partial Overview and Requirements data now use the schemas below. The STEP 04.03 test provider has migrated its placeholder data to those schemas. The six later sections retain the existing structural validation. The production Analyzer stays disabled and has no results route.

## Opportunity Overview schema v1

| Key | Shape |
| --- | --- |
| `schemaVersion` | Exactly `1`. |
| `category` | One of the 12 centralized Explore IDs or `null` for unspecified. It must match the request. |
| `fields` | Map of supported field IDs to arrays of claims. A missing key or empty array represents an unspecified value. |
| `missingInformation` | Optional list of short descriptions of missing or unclear information. |

Fields cover title, organization, summary, country, city, arrangement, participation type, experience level, duration, start and end dates, deadline, compensation, funding, languages, original source, and application information. Additional fields cover study format, tuition, credits, certification, commitment, expenses, registration, prizes, research field, institutions, and academic level. Exact IDs and labels are in `sectionRelevance.js`.

Each claim contains `value`, `provenance`, `certainty`, and `evidenceRefs`. Optional `wording` retains the original phrasing. Use a null value with nonempty wording when the source supports a statement without supporting normalization. Multiple distinct values are displayed together and marked as conflicting. Empty relevant fields display “Unspecified.” Populated fields outside the default relevance list remain visible to preserve supplied information.

- Dates use real ISO calendar days such as `2028-02-29` backed by explicit evidence. Uncertain dates can retain source wording.
- Compensation, funding, tuition, expenses, and prizes can use a structured amount with a nonnegative finite `min` or `max`, optional `currency` from the runtime currency list, and optional `period` of `hour`, `day`, `week`, `month`, `year`, or `one_time`. The minimum cannot exceed the maximum. Structured amounts require explicit evidence. Omitted currency or period stays unspecified.
- Languages and institutions use text lists. `source` supports `label` and `url`. `application` supports `method`, `instructions`, and `url`. URLs use the existing Analyzer syntax and local-address checks and render as plain text. Other values are nonblank text.

Illustrative Overview payload, with section evidence item 0 quoting the deadline and item 1 containing the user-supplied title:

```json
{
  "schemaVersion": 1,
  "category": "scholarships",
  "fields": {
    "title": [{ "value": "Example scholarship", "provenance": "user_metadata", "certainty": "explicit", "evidenceRefs": [1] }],
    "deadline": [{ "value": "2027-04-03", "wording": "Applications close on 3 April 2027.", "provenance": "explicit_source", "certainty": "explicit", "evidenceRefs": [0] }]
  },
  "missingInformation": ["Funding coverage is unspecified."]
}
```

## Requirements Analysis schema v1

`schemaVersion` is exactly `1`, `items` is a list of up to 300 requirements, and `missingInformation` is optional. Each item uses the same provenance, certainty and evidence references as a claim, plus a unique stable `id`, supported `category`, plain-text `description`, and `importance` of `required`, `preferred`, or `unspecified`. Required and preferred classifications must cite an explicit description statement. Appearance in a notice alone does not establish importance.

The requirement categories cover qualifications, technical and soft skills, education, experience, languages, certifications, eligibility, documents, responsibilities, application process, commitment, registration, team, deliverables, mobility, research, and other requirements. Optional `details` may include `level`, `discipline`, `document`, `proficiency`, `minimumYears`, `maximumYears`, `quantity`, or `deadline`. Year bounds are nonnegative and ordered, quantity is a positive safe integer, and deadlines use real calendar dates.

Illustrative Requirements payload with an explicit description evidence item at index 0:

```json
{
  "schemaVersion": 1,
  "items": [
    {
      "id": "application-transcript",
      "category": "documents",
      "description": "Applicants must submit a transcript.",
      "importance": "required",
      "provenance": "explicit_source",
      "certainty": "explicit",
      "evidenceRefs": [0],
      "details": { "document": "Transcript" }
    }
  ],
  "missingInformation": ["Preferred qualifications are unspecified."]
}
```

## Category relevance

| Category | Examples of relevant fields and requirement groups |
| --- | --- |
| Jobs and Internships | Compensation, employment type, arrangement, experience, duration, skills, and responsibilities |
| Scholarships | Funding, academic level, eligibility, documents, and application deadline |
| Academic Programs, Summer Schools, and Winter Schools | Study format, tuition, dates, funding, credits, education, and certification |
| Volunteering | Arrangement, location, expenses, service responsibilities, and commitment |
| Events & Conferences | Event dates, participation format, fees, and registration |
| Competitions and Hackathons | Prizes, registration, participation rules, team requirements, and deliverables |
| Research & Fellowships | Research field, duration, funding, academic level, and research experience |
| Exchange Programs | Institutions, academic requirements, mobility, and funding |

Common fields remain available when category is unknown. Relevance determines presentation order and which empty Overview fields to show. Requirements retain all reported categories and prioritize relevant groups. Category rules do not create claims or determine eligibility.

## Evidence, validation, and backend handoff

References are unique zero-based indexes into the enclosing section's `evidence` array. `user_metadata` and `explicit_source` require matching evidence types with explicit certainty. `inferred` requires inferred certainty and references to source or metadata evidence. `provider_finding` is unverified and can cite provider or unknown evidence or omit citations. The engine also checks description quotes and metadata evidence against the original request. These structural rules cannot corroborate provider findings, verify whether a quotation logically supports a claim, or establish factual accuracy.

The response validator checks engine-wide resource limits before validating typed payloads, including aggregate node and character budgets. Unsupported section versions, unsafe typed text, malformed data, mismatched categories, and broken evidence references fail safely as invalid responses. The broader result schema version remains independent. Later status and provider behavior follow the existing engine contract, including null data for unrequested and unavailable sections.

`OpportunityOverview` and `RequirementsAnalysis` render the section states, native evidence disclosures, provenance labels, and category-relevant groups. React renders text without interpreting markup. Invalid section payloads show a generic message. Missing information and unsupported results remain distinct from negative findings.

A future adapter should serialize these section schemas, cite stable section-local evidence, classify importance only from explicit language, and preserve conflicting claims. Authenticated transport, reliable evidence extraction and factual verification, real results rendering, personalization, and persistent history remain pending. No production backend endpoint is defined here.

## Development preview and verification

Run the existing Vite development server on port 5192 and open `/tests/previews/opportunity-analysis.html`. The standalone entry accepts `case` values `job`, `scholarship`, `program`, `volunteer`, `hackathon`, `partial`, `unknown`, `malformed`, and `states`, plus `theme=dark`. It uses only labelled synthetic fixtures. The production entry and assets exclude this preview and its fixtures.

Run `node --test` from `frontend/` for the full suite. The new tests cover typed validation, category rules, provenance, state rendering, engine integration, and production fixture exclusion. Chrome checks exercise evidence disclosures, keyboard navigation, section states, long content, and eight widths across both themes. Dark Mode uses the published theme tokens and the preview's local theme control. Settings-driven switching and manual screen-reader testing are outside this feature-branch verification.

Final verification passed 150 engine tests and 234 total frontend tests, including 18 new tests. Targeted lint reported zero warnings. Full lint passed with nine existing warnings in unrelated modules. The build retained the existing My Profile chunk-size warning. Production module and emitted-asset checks excluded the preview and fixture data. Chrome smoke-tested the disabled production Analyzer, Hub Home, and Explore search preparation. At 320, 375, 390, 768, 1024, 1280, 1440, and 1920 px, both themes passed overflow checks with a long requirement list. Sampled heading contrast was 15.73:1 in Light Mode and 13.89:1 in Dark Mode. Provenance text measured 9.90:1 and 6.81:1 respectively.
