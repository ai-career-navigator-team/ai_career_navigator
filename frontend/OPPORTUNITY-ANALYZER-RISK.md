# Risk Check — STEP 04.09

Version 1 literal_mentions_only review supports four English phrase rules: advance payments, guaranteed outcomes, credential requests and urgent payments. The first matching phrase per rule is retained verbatim. Review and heightened review are rule-defined priorities, not probabilities or confirmed fraud. Context, negation, other languages, organization transparency, contracts and contradictions are not assessed. Absence of matches does not establish safety. No external verification or AI service is used.

The engine validates the payload and evidence against the original description. The reusable UI displays counts, search, category and concern filters, source wording and general safety advice. Invalid payloads do not display findings. Preview data is synthetic; production analysis remains unavailable and Results integration is pending.

Verification: full frontend tests, lint, production build, whitespace and production preview marker checks; nine Chrome DOM checks with screenshots, including empty, partial and invalid cases. Screenshots require manual inspection. Automated interaction, contrast, Settings-driven theme switching and screen-reader testing are not certified.
