# Profile Compatibility — STEP 04.05

## Contract v1
- schemaVersion: 1
- comparisons: requirementId, status, explanation, profileEvidenceRefs
- summary: score, coverage, assessedCount, totalCount, dimensions

## Scoring
- Required weight: 3
- Preferred and unspecified weight: 1
- Matched: 1
- Partial match: 0.5
- Not matched: 0
- Unknown and not assessed: excluded from score denominator
- Minimum weighted coverage: 70%
- Minimum assessed count: min(2, eligible requirement count)
- Score: rounded weighted points divided by assessed weight,
  multiplied by 100.
- Insufficient coverage returns null, not zero.
- Eligibility and document requirements are excluded.
- Scores do not represent acceptance probabilities.

## Security and backend integration
The backend must establish authenticated workspace identity,
explicit consent, source authorization and verified availability.
Trusted evidence must originate outside provider responses.
Revoked or unavailable evidence must not contribute.
Provider scores are checked against deterministic calculations.
The current production engine supplies no trusted profile evidence.
Personalized analysis remains disabled.

## Presentation
ProfileCompatibility.jsx provides reusable compatibility UI.
Synthetic scenarios are available only in development previews.
Production Results integration is planned for STEP 04.10.

## Verification
- 257 frontend tests passed, including 173 engine tests.
- 23 new compatibility tests passed.
- Production build passed.
- Lint: zero errors and nine pre-existing warnings.
- Existing My Profile bundle-size warning remains.
- Automated browser and screen-reader validation remain pending.
- Authenticated backend transport remains pending.
