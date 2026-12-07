# Opportunity Analyzer

At `/job-finder/analyzer`, the Hub layout renders the landing page and a visit-scoped setup component. The setup holds a draft in React state and derives a configuration and validation result through `opportunityAnalyzerConfiguration.js`. The disabled Analyze Opportunity action explains that the analysis engine is unavailable. Validation describes whether the input can be prepared.

## Input and validation

- Paste Description uses the original textarea value. The UI counts characters as Unicode code points and words with `Intl.Segmenter`. Normalization applies NFC, standardizes line breaks, collapses horizontal whitespace and preserves paragraph breaks. The default range is 40 to 20,000 normalized characters. The validation utility accepts different limits.
- Opportunity URL accepts HTTP and HTTPS. The browser parser normalizes the address and hostname. The validator rejects malformed input, embedded credentials, common local names and private network address ranges, including alternate IPv4 spellings normalized by the parser. URL mode also requires a manually provided description while extraction is unavailable. The description is shared between input methods. The original URL and description remain in memory through method switches.
- Title, organization, country, city, application deadline, source platform, and notes are optional. Blank metadata becomes null. The deadline control collects a date without assuming a time zone. Location fields accept user-entered names.
- The centralized Explore category IDs supply all 12 choices. An unset category represents the planned Auto-detect capability. No category inference runs.

## Configuration version 1

The generated object contains `version`, `sourceType`, `originalDescription`, `normalizedDescription`, `originalUrl`, `validatedUrl`, `metadata`, `category`, `mode`, `requestedSections`, `requestedSources`, and `outputLanguage`. Validation returns separate field errors, a validity flag, and the hostname for URL mode. The configuration keeps the inactive URL draft, while `sourceType` determines which fields are required. Repeated generation from the same draft preserves the field and selection order.

| Mode | Requested sections |
| --- | --- |
| Quick | Opportunity Overview and Requirements Analysis |
| Complete | All eight planned sections |
| Custom | At least one explicitly selected section. Selections persist across mode switches. |

The analysis output language uses the ten existing language IDs and starts in English. The choice is independent of interface settings.

## Personalization and privacy

My Profile, My Skills, My CV, Career Goals, and Career Test Results are opt-in requests. Source availability is unverified. Profile Compatibility and Skill Gap Analysis need relevant profile or skill information to personalize a comparison. Recommendations and the Action Plan can use relevant verified sources to tailor guidance. Selecting a section never adds another section or selects a personal data source.

Drafts, raw content, and selections stay in memory during the current Analyzer visit. The page performs no URL retrieval, personal data access, or storage writes. Reset restores defaults and asks for confirmation before clearing a changed draft. Persistent analysis history belongs to STEP 04.11.

## Integration requirements

The frontend validates URL syntax and blocks common non-public destinations. Before any server-side extraction, the backend must enforce its own destination and redirect validation, check resolved addresses, and apply authorization and data handling rules. The analysis engine will also need to validate the versioned input, verify access to requested sources, handle missing evidence, and honor section and output language choices. Provider contracts belong to STEP 04.03 and STEP 04.12.

The feature branch has the Analyzer's Dark Mode styles. The host application's Settings theme provider exists on the published frontend branch. Chrome can verify styling on this feature branch by applying the published theme attribute and tokens.

## Analysis engine architecture

STEP 04.03 adds a versioned request and response contract, a provider interface, an isolated in-memory lifecycle, and synchronous UI readiness. The Analyzer displays readiness from its validated configuration. The Analyze Opportunity button stays disabled. The default provider reports no analysis capability.

See the [engine architecture and backend handoff](OPPORTUNITY-ANALYZER-ENGINE.md) and the [final verification report](OPPORTUNITY-ANALYZER-ENGINE-VERIFICATION.md).

## Opportunity Overview and Requirements

STEP 04.04 defines versioned Overview and Requirements payloads and reusable section components. The Analyzer landing page keeps its existing draft controls and disabled action. The sections can be inspected through the [development-only preview](http://127.0.0.1:5192/tests/previews/opportunity-analysis.html). See the [section contracts, verification, and backend handoff](OPPORTUNITY-ANALYZER-SECTIONS.md).

## AI Recommendations

STEP 04.07 derives general review guidance from validated requirements and provides a reusable section for STEP 04.10. The development preview uses synthetic data. Personalized AI recommendations and production analysis remain pending backend integration. See the [recommendation contract and preview](OPPORTUNITY-ANALYZER-RECOMMENDATIONS.md).
