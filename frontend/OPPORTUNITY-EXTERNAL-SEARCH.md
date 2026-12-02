# Opportunity Hub external search

STEP 03.01 introduced an execution planner for Explore Opportunities. Planning is local and side-effect-free. STEP 03.02 adds dynamic query and URL generation with an expandable search preview. A user opens one destination by choosing a platform link.

## Service contracts

| Responsibility | Contract |
| --- | --- |
| Request validation and normalization | `validateSearchRequest(input, preferences)` returns `{ request, error }`. The request contains normalized `query`, `categoryId`, `filters` and `platforms`. It uses the existing Explore rules for all location and category-specific filters. An explicit platform list, including an empty list, takes precedence over preferred platforms. |
| Capability detection | `getPlatformCapabilities(platformId)` describes the verified integration capabilities. Registry descriptions and directory links can describe on-site functionality independently. |
| Recommendations | `recommendSearchPlatforms(request)` reuses the platform registry and ranks candidates by category and resolved country or region. Recommendations leave the platform selection intact. |
| Execution planning | `createExternalSearchPlan(input, preferences)` returns `{ plan, error }`. A plan contains the normalized request, selected IDs, recommended IDs and one execution per selected provider. `planPlatformSearch(request, platformId)` takes a normalized request and produces one execution for an individual card. |
| Destination resolution | Each execution contains its method, validated destination, compatible structured parameters and plain-text criteria, unsupported criteria, official-site fallback, and user-facing explanations. |

## Current capabilities

| Provider | Method | Criteria transmitted | Fallback |
| --- | --- | --- | --- |
| Google Web Search | Keyword search | Search text, category, location and compatible filter values encoded as one `q` value | Official Google homepage |
| Other registered platforms | Direct website navigation | None | The same verified official destination |

Google uses plain-text search terms. The adapter generates an ordered query and avoids repeating matching phrases already in the keywords. When keywords specify a different value for a recognized exclusive filter, the query preserves the keywords and the preview explains the omission. Date posted and Worldwide stay in Explore. The preview lists the query, supported terms, unsupported criteria, and native filters separately. Category filter normalization runs first. [Google Search Help](https://support.google.com/websearch/answer/134479)

## Adapter and backend extension points

A future verified adapter declares its method, exact HTTPS endpoint, required and optional query keys, criterion mappings, and a builder that supplies parameter values. The planner passes only declared criteria to the adapter. A shared URL utility safely encodes the returned values. Destination validation checks the expected origin and path, rejects credentials and fragments, and enforces the declared query keys. An invalid or failing adapter falls back to the exact HTTPS directory URL. User-profile fields are excluded from the normalized request.

If a future feature requires backend functionality, the proposed boundary is a versioned request with the normalized criteria and selected platform IDs. A backend would validate the same fields and return per-platform methods, supported and unsupported criteria, destinations and explanations. The frontend would still validate destinations before exposing navigation. Browser history, saved searches, user profile data and credentials remain outside this contract. The integration is frontend-only.
