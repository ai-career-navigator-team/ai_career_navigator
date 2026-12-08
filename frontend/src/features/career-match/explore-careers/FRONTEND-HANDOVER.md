# Explore Careers — frontend handover

Routes: /career-match/explore-careers and /career-match/compare-careers.
Catalog: 26 demonstration careers, eight categories; search, sort, grid/list,
keyword filters, details and related careers. Favorites reuse the My Matches
repository; browser-local storage is not authenticated or cross-device sync.
Comparison passes two or three known career IDs via repeated career query keys.
Related module links are branch-specific; see moduleLinks.js.

Discovery uses local token overlap, not semantic AI. See DISCOVERY-CONTRACT.md
for the provisional provider contract. Market demand, salary and growth require
verified backend data; unavailable values must not be invented. Advanced filters
requiring those values remain unavailable. Backend owners must agree endpoints,
authentication, identity, persistence and structured market data before release.

Validation: run all Career Match node tests, targeted Oxlint, production build,
and the Explore browser audit in light/dark at seven viewport widths. The audit
checks catalog, discovery, details, favorites and comparison navigation.
Feature branch bundle-size warning is a known optimization item; do not change
unrelated application modules to suppress it.
