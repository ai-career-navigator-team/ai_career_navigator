# Career Match frontend release

Scope: Home, My Matches, Compare Careers and Explore Careers.
Release checks: unit tests, strict lint, production builds on both branches;
Chromium functional, responsive and automated accessibility checks on the
integrated frontend; shared favorites and comparison navigation checks.
The execution report records the actual results and bundle sizes.

No live backend is configured. See integration/BACKEND-HANDOVER.md and the
existing API contracts. Demo data must not be represented as real AI results.
Browser-local storage is not authenticated server storage or cross-device sync.
PDF export uses the browser print workflow. Real salaries and market insights
require sourced backend data. HTTPS/Bearer is provisional pending agreement.
Automated accessibility checks do not certify full WCAG compliance. Asset sizes
and local timings are diagnostic, not production performance guarantees.
No independent penetration test or live authentication test was performed.
