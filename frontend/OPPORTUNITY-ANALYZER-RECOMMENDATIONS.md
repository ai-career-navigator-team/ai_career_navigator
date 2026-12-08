# AI Recommendations — STEP 04.07

The Recommendation section provides general guidance tied to validated opportunity requirements. `recommendations.js` derives one structured review item per requirement. `response.js` validates the returned items against the canonical derivation after validating the Requirements section. `AIRecommendations.jsx` checks the same contract before joining the items to requirement descriptions and source evidence. This component can receive the validated Recommendations and Requirements sections when the Results Page is implemented in STEP 04.10.

## Schema v1

The payload goes in `sections.recommendations.data` for an available or partial section. The outer engine contract is unchanged.

```json
{
  "schemaVersion": 1,
  "scope": "general_review",
  "items": [
    {
      "requirementId": "writing-sample",
      "group": "application_strategy",
      "priority": "high",
      "action": "review_requirement"
    }
  ]
}
```

In this illustrative payload, `writing-sample` is the stable ID of a required application document in the Requirements section. It also identifies the card. Each requirement can appear only once. The matching requirement supplies the text, classification, provenance, and section-local evidence references. The Recommendations section's own evidence array must be empty.

| Group ID | Category | Requirement categories that generate it |
| --- | --- | --- |
| `application_strategy` | Application Strategy | Documents, application process, and remaining supported categories without a dedicated mapping |
| `skill_development` | Skill Development | Technical skills and soft skills |
| `cv_improvement` | CV Improvement | Experience |
| `interview_preparation` | Interview Preparation | Responsibilities |
| `eligibility_improvement` | Eligibility Improvement | Eligibility, education, qualifications, and certification |
| `learning_resources` | Learning Resources | Language |
| `career_alignment` | Career Alignment | Research |

All seven categories can be generated when their corresponding requirements are present. `review_requirement` is the only supported action. The UI uses category-specific titles and suggested review steps to present that action. It generates no resource links, course or certification suggestions, scores, eligibility determinations, or profile-based recommendations.

## Priority, validation, and states

Required requirements map to `high`, preferred to `normal`, and unspecified importance to `unspecified`. These labels reflect the opportunity's stated requirements. They do not prioritize personal weaknesses or predict fit.

The validator requires the version, scope and fields above, with exactly one item matching each supplied requirement. It rejects duplicate, omitted, fabricated, or malformed items and any altered reference, category, priority, action, or scope. The engine also enforces its existing outer status, evidence and resource-limit checks. Missing, unavailable or unrequested Requirements provide an empty input. A provider can report an unavailable Recommendations section with null data. A valid partial Requirements section contributes the requirements it actually contains.

The UI shows counts for all validated records, with separate high, normal, and unspecified totals. It displays only categories present in the data. Search matches card text and requirement details. Category, priority and search filters combine, and clearing them returns focus to Search. Cards sort high, normal, then unspecified, with requirement ID breaking ties. Evidence disclosures show the source quotes when supplied. Empty, filtered-empty, partial, unavailable, and invalid states retain distinct messages.

## Development preview and verification

Run the existing Vite server on port 5250 from `frontend/`. The [development preview](http://127.0.0.1:5250/tests/previews/ai-recommendations.html) supports `case=multiple`, `high`, `empty`, `partial`, `invalid`, or `unavailable`, plus `theme=dark`. The cases are labeled synthetic. The invalid case exercises the generic fallback. The preview and fixtures are absent from the production graph and emitted assets.

Run `node --test` from `frontend/`. The suite covers deterministic derivation, requirement IDs, injected payloads, all seven category labels, counts, priority ordering, evidence, and section states. The bundle test inspects generated modules and assets. Chrome verification covered keyboard focus, filtering and clearing, evidence disclosure, section scenarios, and 320, 390, 768, 1024, 1440, and 1920 px in both preview themes. Hub Home, Explore, the disabled Analyzer, and the earlier section previews passed smoke checks. Settings-driven theme switching and manual screen-reader speech were outside this verification.

## Backend boundary

The production Analyze Opportunity action remains disabled. This implementation requests no personal information and performs no AI or external resource lookup. Personalized recommendations require an authenticated backend, verified source availability and consent, trustworthy evidence, and a separately agreed payload contract. Structural validation checks that guidance matches supplied requirements. It cannot verify opportunity facts, resource quality, or an individual's suitability.
