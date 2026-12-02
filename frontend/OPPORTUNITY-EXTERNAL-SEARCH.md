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
