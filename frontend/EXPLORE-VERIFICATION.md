# Explore Opportunities verification

STEP 02.06 covers `/job-finder/explore` on `feature/opportunity-hub`. The starting checkpoint was `bc08e650529ce133b3e02988642f46d1b95806d6`. Local review uses port 5192.

| Step | Feature | Verification |
| --- | --- | --- |
| 02.01 | Landing page and Hub navigation | Chrome checked Hub search and legacy category links, menu and back navigation, direct Explore URLs, search validation, and the initial empty state. Git confirmed the Hub Home source was untouched. |
| 02.02 | Search and dynamic filters | Chrome checked Enter and button submission, input clearing, validation, category-specific filters, advanced filters, chips, refresh and back/forward. The mobile drawer was checked with touch, keyboard Tab, Escape, and Apply. |
| 02.03 | Category discovery | Chrome exercised all 12 categories, selected states, keyword suggestions, quick-filter toggles, category empty states, return to All Opportunities, and legacy grouped URLs. |
| 02.04 | Platform directory | Chrome checked country recommendations, category switching, name and regional filters, local selection persistence and clearing, and official new-tab navigation. Unit tests checked HTTPS destinations and keyword encoding. |
| 02.05 | History, saved searches, preferences, privacy | Chrome checked recording, consecutive deduplication, restore and remove, saved-search creation, editing, sorting, reuse and deletion, default persistence, explicit URL precedence, independent clear actions, and malformed and unavailable storage. Unit tests verify the 50-entry cap and storage namespaces. |
| 02.06 | Responsive, visual, and accessibility review | Chrome checked 320, 375, 390, 768, 1024, 1280, 1440 and 1920 CSS pixels. The checks measured overflow, overlap and control containment, inspected the accessibility tree for named controls and the modal dialog, and verified visible keyboard focus and focus recovery. |

## Accessibility and visual findings

The feature branch was reviewed in its light theme. In the integrated app, the Hub retains its approved light surfaces and native controls while the application theme continues to apply to Settings, My Profile, and shared navigation.

Measured WCAG AA color pairs include `#334155` on `#E5E9F0` at 8.50:1, `#0055FF` on `#E5E9F0` at 4.61:1, white on `#0055FF` at 5.61:1, and the strengthened input border `#64748B` on white at 4.76:1. The checks covered key text and control colors and Chrome accessibility semantics. Manual testing with a standalone screen reader was outside this pass. [WCAG text contrast](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html) · [WCAG non-text contrast](https://www.w3.org/WAI/WCAG22/Understanding/non-text-contrast.html)

Focus now returns to the search input after submission or restoration and to the filter trigger or Apply button after filters change the URL. Category links and quick filters retain focus as their selected state changes. The live search form and saved-search editor share the location-clearing rules.

## Storage and account isolation

The current frontend has no authenticated account identity. Explore uses the versioned anonymous key `opportunity-hub.search.v1.anonymous`, so people using the same browser profile and origin share that namespace. Browser storage failure leaves an in-memory workspace for the current Explore visit. Stored search data remains local until the user explicitly chooses an external keyword search link.

When authentication is added, pass the stable authenticated account ID to Explore only after session resolution, remount the workspace on account changes and sign-out, and use the account-scoped storage key. Keep anonymous and account records separate. Any future migration should require the user's explicit choice. Verify the switch between two accounts and sign-out before enabling recording for authenticated sessions.

## Build and external links

Vite’s 500 kB warning comes from the existing lazy My Profile chunk, about 8,075 kB minified and 2,262 kB gzip. `CountryCitySelector.jsx` imports `City` from `country-state-city`, whose packaged city dataset alone is about 7.7 MiB. The Explore destination chunk is about 42 kB minified. Changes to the profile route or its dataset loading are outside this step.

Platform destinations come from the static HTTPS registry. Official links open in a new tab with `noopener noreferrer`. The keyword link encodes the category terms and submitted keywords into one query parameter.

## Automated checks

Run from `frontend/`:

```sh
npm run build
npm run lint -- --deny-warnings src/components/opportunity-hub src/services/opportunity*.js
node --test src/services/opportunity*.test.js
```

The production build, targeted lint and 19 unit tests passed. Unstaged and staged Git whitespace checks and the local Chrome regression suite also passed.
