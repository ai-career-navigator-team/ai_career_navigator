# Opportunity Hub external search

STEP 03.01 introduced an execution planner for Explore Opportunities. Planning is local and side-effect-free. STEP 03.02 added dynamic URL generation and the search preview. STEP 03.03 adds separately verified provider adapters. A user opens one destination by choosing a platform link.

## Service contracts

| Responsibility | Contract |
| --- | --- |
| Request validation and normalization | `validateSearchRequest(input, preferences)` returns `{ request, error }`. The request contains normalized `query`, `categoryId`, `filters` and `platforms`. It uses the existing Explore rules for all location and category-specific filters. An explicit platform list, including an empty list, takes precedence over preferred platforms. |
| Capability detection | `getPlatformCapabilities(platformId)` describes the verified integration capabilities. Registry descriptions and directory links can describe on-site functionality independently. |
| Recommendations | `recommendSearchPlatforms(request)` reuses the platform registry and ranks candidates by category and resolved country or region. Recommendations leave the platform selection intact. |
| Execution planning | `createExternalSearchPlan(input, preferences)` returns `{ plan, error }`. A plan contains the normalized request, selected IDs, recommended IDs and one execution per selected provider. `planPlatformSearch(request, platformId)` takes a normalized request and produces one execution for an individual card. |
| Destination resolution | Each execution contains its method, validated destination, compatible structured parameters and plain-text criteria, unsupported criteria, official-site fallback, and user-facing explanations. |

## Current capabilities

| Provider | Verified dynamic method | Criteria transmitted | Official fallback |
| --- | --- | --- | --- |
| Google Web Search | `/search?q=…` | Keywords, category, and compatible location and filter terms as text. Date Posted and Worldwide stay in Explore. | [Google](https://www.google.com/) |
| LinkedIn Jobs | `/jobs/search/?keywords=…&location=…` | Keywords and optional internship term. City and country can populate the native location field. | [LinkedIn Jobs](https://www.linkedin.com/jobs/) |
| Indeed (U.S.) | `/jobs?q=…` | Keywords and optional internship term. No location or other native filters are forwarded. Explicit worldwide or unverified market criteria open the country selector. | [Indeed Worldwide](https://www.indeed.com/worldwide) |

Google’s public help documents adding descriptive terms and places to web queries. The LinkedIn public results page exposes a job keyword field and a location field, and the Indeed U.S. results page exposes a keyword field. A LinkedIn account may be required for additional features. These adapters send no other native filters. [Google Search Help](https://support.google.com/websearch/answer/134479) · [LinkedIn public search](https://www.linkedin.com/jobs/search/?keywords=software+engineer&location=Amsterdam) · [Indeed U.S. public search](https://www.indeed.com/jobs?q=accountant)

Google preserves the keywords and avoids adding a conflicting recognized filter value. Category filter normalization runs before planning. The preview shows the generated query, native fields, plain-text criteria, unsupported criteria, and the official fallback. Apply any remaining filters on the provider’s website.

### Official-site-only providers

These registry entries keep their existing official destinations. A browse page or an on-site widget alone did not establish a reliable URL contract for forwarding Explore criteria.

| Providers | Evidence or limitation |
| --- | --- |
| Glassdoor | Public jobs entry point. The parameterized search could not be verified. [Glassdoor Jobs](https://www.glassdoor.com/Job/index.htm) |
| DAAD Scholarships and DAAD International Programmes | Official databases. A reusable URL mapping was not verified. [DAAD Scholarships](https://www.daad.de/en/studying-in-germany/scholarships/daad-scholarships/) · [DAAD Programmes](https://www2.daad.de/deutschland/studienangebote/international-programmes/en/) |
| Mastersportal Scholarships, Erasmus+, University of Vienna | ScholarshipPortal redirects to Mastersportal. The remaining pages are official opportunity or program entry points. [Mastersportal](https://www.mastersportal.com/scholarships/) · [Erasmus+](https://erasmus-plus.ec.europa.eu/opportunities/individuals) · [University of Vienna](https://international.univie.ac.at/univie-summer/winter-schools) |
| EURAXESS and ResearchGate Jobs | Public search or browse views. A reusable parameter mapping was not verified. [EURAXESS search](https://euraxess.ec.europa.eu/jobs/search) · [ResearchGate Jobs](https://www.researchgate.net/jobs) |
| Eventbrite and Meetup | Event discovery pages. The Eventbrite search route returned an access error during verification, and Meetup's parameterized route could not be verified. [Eventbrite](https://www.eventbrite.com/) · [Meetup](https://www.meetup.com/find/) |
| Idealist and UN Volunteers | Public volunteering entry points. Idealist parameters could not be verified. UN Volunteers links to its own opportunity and application flow. [Idealist](https://www.idealist.org/en/volunteer) · [UN Volunteers](https://www.unv.org/become-volunteer) |
| Devpost, Kaggle, HackerEarth | Public competition or hackathon listings. The review did not confirm a reusable keyword-search URL. [Devpost](https://devpost.com/hackathons) · [Kaggle](https://www.kaggle.com/competitions) · [HackerEarth](https://www.hackerearth.com/challenges/) |
| BOSS Zhipin, Liepin, 51job, Shixiseng | Official China-market pages. This review did not establish stable query parameters. The BOSS Zhipin homepage timed out on one check. [BOSS Zhipin public listings](https://www.zhipin.com/zhaopin/) · [Liepin](https://www.liepin.com/) · [51job](https://www.51job.com/) · [Shixiseng](https://www.shixiseng.com/) |
| EURES, Stepstone, Nationale Vacaturebank | Official regional job entry points. A Stepstone keyword result was verified at one provider-generated slug. The general slug contract and URL mappings for the other sites remain unverified. [EURES](https://eures.europa.eu/index_en) · [Stepstone example](https://www.stepstone.de/jobs/softwareentwickler) · [Nationale Vacaturebank](https://www.nationalevacaturebank.nl/) |
| Handshake and Wellfound | Official job entry points. The review did not confirm a reusable URL mapping. [Handshake](https://joinhandshake.com/students/) · [Wellfound](https://wellfound.com/jobs) |

## Adapter and backend extension points

A future verified adapter declares its method, exact HTTPS endpoint, required and optional query keys, criterion mappings, and a builder that supplies parameter values. The planner passes only declared criteria to the adapter. A shared URL utility safely encodes the returned values. Destination validation checks the expected origin and path, rejects credentials and fragments, and enforces the declared query keys. An invalid or failing adapter falls back to the exact HTTPS directory URL. User-profile fields are excluded from the normalized request.

If a future feature requires backend functionality, the proposed boundary is a versioned request with the normalized criteria and selected platform IDs. A backend would validate the same fields and return per-platform methods, supported and unsupported criteria, destinations and explanations. The frontend would still validate destinations before exposing navigation. Browser history, saved searches, user profile data and credentials remain outside this contract. The integration is frontend-only.

## Country and language adaptation

STEP 03.04 ranks providers using category, recognized country or city, the selected search language, saved platform preferences, and verified search capability. Explicit country takes precedence over a city match. A small city lookup provides recommendations only for recognized entries. Country and city remain free text, and international alternatives remain available. The priority markets are China, Netherlands, Portugal, Germany, United States, United Kingdom, France, Spain, Japan, and South Korea. EURES ranking uses its published 31-country coverage. [EURES coverage](https://eures.europa.eu/eures-services/help-and-support_en)

| Destination | Regional behavior |
| --- | --- |
| Google Web Search | Uses the verified Google endpoint. Places and localized criteria are added as plain text. |
| LinkedIn Jobs | Uses the verified public jobs endpoint. An explicit city, country, or legacy location can populate its native location field. City-based recommendations do not silently add a country to the URL. |
| Indeed | Uses the verified U.S. keyword route when the U.S. market applies or no location has been selected. Worldwide, ambiguous locations, and other countries use the official country selector. |
| Other providers | Keep the verified official destinations in the capability matrix. Regional relevance affects ranking. |

No localized domains or provider-language parameters are inferred. The search language controls dictionary vocabulary and ranking separately from the interface language and the opportunity Language filter. The dictionary covers all 12 categories in English, Chinese, Portuguese, Dutch, Spanish, French, German, Japanese, Korean, and Russian. Common work, employment, funding, and participation terms have partial coverage. Remaining criteria retain their original values when the adapter supports them. Terms are curated search vocabulary and can be edited. Official examples include [Erasmus+ Portuguese traineeships](https://erasmus-plus.ec.europa.eu/pt-pt/opportunities/individuals/students/traineeships-abroad-for-students), [Erasmus+ Dutch traineeships](https://erasmus-plus.ec.europa.eu/nl/opportunities/individuals/trainees), and [Study in Japan terminology](https://www.studyinjapan.go.jp/ja/faq/active/).

Explore preserves the original keywords and writes applied search language and edited terms to the URL. Changing categories clears a manual term override but keeps the language. Saved searches and history support the optional fields in the existing versioned storage namespace, with validation on read. Older entries use Original search language. An explicit Explore URL takes precedence over the saved default. The preview identifies dictionary or manually edited terms, original keywords, native fields, and the actual destination hostname.

## Prepared multi-platform searches

STEP 03.05 uses the same planner for directory previews and prepared searches. The counter distinguishes dynamic searches from official website fallbacks. Visible-compatible selection adds the currently displayed cards that match the applied Explore category and have an approved destination. Recommended selection adds the first six ranked platforms, independent of directory filters. Bulk actions keep existing selections. Selections, criteria, and saved configurations use the existing local storage and URL behavior.

Preparing a search takes a local snapshot and has no network or browser navigation side effects. The workspace holds the snapshot in memory across Explore URL changes. A signature covers all applied search criteria and the set of selected platform IDs. If these differ, prepared links and bulk copying are hidden until regeneration. A directory card still uses a live plan for the current criteria. Copying revalidates each destination and writes a labeled list. Opening each provider requires a separate action, and preparing a set adds no recent-search entries.

## Prepared search navigation

STEP 03.06 adds navigation progress to prepared searches. The current plan's normalized signature identifies the session. It includes applied criteria, locale, edited terms, and the selected platform set. A stale plan exposes no navigation controls. Open Next follows the regional recommendation order and selects the first available platform that is neither opened nor reviewed. Individual opens and reopens act on one destination at a time.

Prepared navigation revalidates the destination immediately before the click opens a blank tab. When the browser returns a handle, Explore removes the blank tab's opener and dispatches a no-referrer link in that tab. The recorded timestamp represents the accepted opening action. Explore does not monitor the provider page, read results, or track applications. Review marks are independent of opening timestamps.

The existing search storage namespace keeps up to ten recent configurations when history recording is enabled. While recording is paused, progress is kept in memory for the current Explore visit. Clearing history also clears stored navigation progress. Preparing or restoring a configuration reuses matching progress without visiting a provider or adding history entries.

## Errors and recovery

STEP 03.07 uses feature-scoped issues with a code, user-facing message, and severity. Invalid criteria, stale plans, invalid destinations, and unexpected preparation failures can block the affected action. Missing provider inputs, unsupported criteria or regions, blocked browser openings, clipboard restrictions, storage recovery, and the browser's offline signal are recoverable warnings. Runtime exception details are omitted from messages and storage.

A provider uses its verified dynamic route first. Indeed's verified U.S. route is market-specific. When a dynamic route cannot be used, the planner validates the official website separately. The preview offers that destination for a user-initiated action. If no destination is valid, choose a compatible provider or enter criteria manually at its official site. No additional regional routes were inferred.

Preparation isolates provider failures. Retrying a provider replaces only its execution in the current plan and leaves navigation progress intact. Clipboard failures reveal selectable text containing only independently validated destinations. A stale plan hides both open and copy actions. Offline status is advisory, and Explore makes no claims about provider availability.

The existing browser storage key accepts legacy unversioned records and writes schema version 1. Invalid records are dropped individually. Unsupported versions stay untouched and changes remain in memory for the visit, as they do when storage is denied or over quota. Preparing, restoring and retrying are local operations. Provider pages and cross-origin results remain outside Explore's visibility.

## STEP 03.08 audit

The final audit confirmed 27 registry entries, with three dynamic adapters and 24 approved website destinations. Chrome verified that the browser tab's opener is cleared before provider navigation. The destination validator now also rejects alternate URL spellings and paths that a URL parser could normalize to an approved endpoint. Saved navigation status is restricted to platforms in the session's selection.

The provider capability matrix above remains the implementation contract. During the final provider review BOSS Zhipin's homepage responded. The current check could not retrieve HackerEarth and Stepstone directly, and Kaggle exposed a page shell without inspectable results. Their previously verified official destinations remain in the registry. [BOSS Zhipin](https://www.zhipin.com/) · [HackerEarth](https://www.hackerearth.com/challenges/) · [Stepstone](https://www.stepstone.de/) · [Kaggle](https://www.kaggle.com/competitions)

See [SMART-EXTERNAL-SEARCH-VERIFICATION.md](SMART-EXTERNAL-SEARCH-VERIFICATION.md) for the completed QA matrix, current limitations, and publication gates.
