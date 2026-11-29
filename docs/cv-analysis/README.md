# Analyze CV backend handoff

Step 03.14 documents the frontend at checkpoint `80d91c7`. Production **Analyze My CV** is disabled. Development mode with `?analysisDemo=1` runs a synthetic lifecycle. This documentation proposes an integration. No Analyze CV endpoint is assumed to exist.

| Document | Use |
| --- | --- |
| [API contract](api-contract.md) | Proposed HTTP resources, authentication, job semantics and examples |
| [Data models](data-models.md) | Implemented frontend shapes, result validation and local storage |
| [Scoring rubric](scoring-rubric.md) | Rubric v1 weights, thresholds and decisions awaiting agreement |
| [Recommendation contract](recommendation-contract.md) | Recommendation records, review and safe copy-first editing |
| [Security and privacy](security-privacy.md) | Existing controls and server requirements |
| [Backend handoff](backend-handoff.md) | Responsibilities, prerequisites and acceptance criteria |
| [Notifications](notifications.md) | Typed events, eligibility, navigation and future server delivery |
| [Frontend testing and security audit](testing-security-report.md) | Step 03.16 verification, corrected defects and release gates |

Read the data models and scoring rubric before finalizing the proposed API. The HTTP API version, result schema version, scoring rubric version and browser storage version are separate contracts. The backend will own authoritative scoring and persistence enforcement. The frontend will validate results, render them and retain explicit user control over document changes.

The development report, editor handoff fixtures and simulated saves are isolated. Local saved reports and suggestions use browser/workspace-scoped IndexedDB. The local workspace token is not an account or a server credential.
