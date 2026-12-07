# Career Match — API Contract & Backend Integration

## 1. Status

Frontend API contract version: 1.

The current application uses a demonstration provider.
No real AI matching or HTTP backend is connected.

This document describes the proposed frontend contract.
The backend team must review and approve the final API.

## 2. Architecture

My Matches UI
-> Career Match Service
-> Provider
-> Response normalization and validation
-> UI state management

Frontend modules:

- careerMatchApiContract.js
- careerMatchDataModel.js
- careerMatchMockProvider.js
- careerMatchService.js
- careerMatchRequestManager.js
- careerMatchHistoryModel.js
- careerMatchHistoryRepository.js

## 3. Supported operations

- list: Retrieve available career matches.
- recalculate: Generate updated personal career matches.

HTTP methods and endpoint URLs are not yet defined.

## 4. Request contract

Example list request:

```json
{
  "schemaVersion": 1,
  "operation": "list"
}
```

Example recalculation request:

```json
{
  "schemaVersion": 1,
  "operation": "recalculate"
}
```

The frontend does not send email addresses, usernames,
or complete profile objects through this contract.

The backend must identify the authenticated user
through a separately agreed authentication mechanism.

## 5. Connected response

Illustrative synthetic response:

```json
{
  "schemaVersion": 1,
  "source": "connected",
  "id": "example-generation-id",
  "generatedAt": "2026-12-07T10:00:00Z",
  "profileComplete": true,
  "careerTestCompleted": true,
  "skillsAvailable": true,
  "matches": [
    {
      "id": "ai-engineer",
      "name": "AI Engineer",
      "category": "Technology",
      "description": "Example career description.",
      "keywords": ["AI", "Python"],
      "icon": "briefcase",
      "compatibilityPercent": 92,
      "matchBreakdown": {
        "skills": 90,
        "personality": 85,
        "interests": 95,
        "careerGoals": 98
      }
    }
  ]
}
```

These values are examples, not actual AI results.

## 6. Data validation

- schemaVersion must be 1.
- source must be demonstration or connected.
- matches must be an array.
- Career identifiers must be unique and non-empty.
- Career name and category are required.
- Connected results require generation ID and valid date.
- Compatibility scores must be finite numbers from 0 to 100.
- Missing or invalid scores become null.
- Unknown readiness fields must not be invented.
- Empty results are valid.
- Unsupported icons use a safe fallback.

The current frontend normalizer requires generation metadata
for connected list and recalculation responses.

The backend team must confirm this requirement.

## 7. Match levels

- Strong: 85 to 100.
- Good: 70 to less than 85.
- Moderate: 50 to less than 70.
- Low: 0 to less than 50.
- Unavailable: null or invalid score.

Decimal compatibility scores are supported.

The backend is responsible for the actual scoring methodology.

## 8. Match breakdown

Supported dimensions:

- skills
- personality
- interests
- careerGoals

Missing dimensions remain unavailable.
Demonstration results do not contain personal dimension scores.

## 9. Error handling

| Error code | Retryable |
| --- | --- |
| INVALID_REQUEST | No |
| INVALID_RESPONSE | No |
| UNAVAILABLE | Yes |
| UNAUTHORIZED | No |
| FORBIDDEN | No |
| NETWORK_ERROR | Yes |
| TIMEOUT | Yes |
| RATE_LIMITED | Yes |
| SERVER_ERROR | Yes |
| UNKNOWN | No |

Retryable describes the contract classification.
It does not enable automatic retries.

Unexpected errors are converted into safe messages.
Internal server details must not be exposed to users.

The future HTTP adapter must translate network failures,
timeouts and HTTP status codes into these error codes.

## 10. Mock provider

Supported scenarios:

- success
- empty
- slow
- network-error
- server-error
- timeout
- unauthorized
- invalid-response

The default provider returns demonstration careers.

Recalculation remains unavailable until a real provider
is connected.

Mock results cannot be treated as connected results.

## 11. Remote provider interface

The service accepts an explicitly configured provider:

```javascript
const remoteProvider = {
  mode: 'remote',

  async execute(request) {
    // Future authenticated transport implementation.
    // Return the agreed versioned response.
  }
}
```

Integration:

```javascript
const service = createCareerMatchService(remoteProvider)
```

The example is an interface illustration, not a working
HTTP implementation.

The remote provider must return connected results.
It must not silently fall back to demonstration data.

The application currently instantiates the mock provider.

## 12. Authentication and authorization

Backend responsibilities:

- Authenticate the current user.
- Authorize access to profile and career results.
- Enforce ownership of generations and saved data.
- Prevent unauthorized cross-user access.
- Protect personal information.
- Define session expiration and refresh behavior.
- Define rate limits and request timeout policies.

Frontend profile identifiers are not authentication credentials.

## 13. Match History

Only successful connected recalculations are eligible
for automatic personal history storage.

Demonstration results must never enter personal history.

Historical results preserve their original scores,
generation identifiers and dates.

Current history persistence is browser-local.
It is not a server-side security or authorization boundary.

Server-side history synchronization, deletion endpoints,
cross-device access and conflict resolution remain pending.

## 14. Request lifecycle

The frontend request manager:

- Prevents overlapping load and recalculation operations.
- Rejects invalidated responses.
- Preserves previous results when refresh fails.
- Supports manual retry.
- Reconciles selected careers after updated results.

Actual network cancellation and transport timeouts
must be implemented with the future remote adapter.

## 15. Backend handover checklist

- [ ] Approve the versioned request and response contract.
- [ ] Define API endpoint URLs and HTTP methods.
- [ ] Define authentication and authorization.
- [ ] Implement career matching and scoring.
- [ ] Connect profile, Career Test and My Skills data.
- [ ] Return stable career and generation identifiers.
- [ ] Implement network error and timeout mapping.
- [ ] Define history and saved-career persistence.
- [ ] Implement cross-device synchronization.
- [ ] Run authenticated end-to-end integration tests.
- [ ] Replace the default mock provider after approval.

## 16. Frontend validation

STEP 02.13.02 passed 134 automated tests.

The developer approved the visual and functional
checklist for STEP 02.13.03.

Real backend integration tests remain pending.
