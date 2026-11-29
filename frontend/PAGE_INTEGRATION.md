# Frontend page integration

The integration was verified with the API contract at `origin/backend` commit `1ccdcb9` and disposable PostgreSQL seeded through the career expansion. Use the backend's `API_INTEGRATION.md` and `/api-docs/openapi.json` for operation schemas. Set `VITE_API_BASE_URL` to the running API origin. Set up the database and apply migrations in a separate backend checkout.

| Page | Connected behavior | Limits |
| --- | --- | --- |
| Dashboard | Account statistics, assessment and roadmap progress, recent activity, and saved matches. Links reopen the saved assessment or roadmap. | Guest statistics are limited by the API. |
| Career Test | Adaptive 25-question sessions, optional life stage, phase and progress, drafts, history, and results. | Older sessions retain their original question set. |
| My Skills | Add, edit, remove and compare stored skills with catalog roles. The practice link opens Learning Hub. | No skills category field in the API. Challenge submission does not award proficiency. |
| AI Career Match | Stored rankings, refreshed guidance, evidence, roles and specializations. | Academic suggestions appear when the API provides them. Their catalog migration is on the separate catalog worktree. |
| My Roadmap | Create from a matched profession, reopen a plan, edit milestones, archive, restore, delete, and open linked resources or challenges. | Template exploration, standalone calendar and achievements do not have matching endpoints. |
| Learning Hub | Real resource and challenge catalogs, bookmarks and self-reported completion; save a challenge deliverable and request feedback. | Content language and learning language can differ. Challenge feedback depends on AI availability. |
| Job and Internship Finder | Vacancy search and cursor pagination, account-owned links, application states, dates, notes and event history. | No external vacancy provider configured in the test backend. The vacancy UI shows availability instead of examples. Opportunity analysis and networking have no corresponding APIs. |
| Interview Simulator | Catalog search and career field filter, all modes, pause/resume, skip, completion, history, analytics, and evidence-grounded feedback when available. | Live feedback and improved examples require a configured AI provider. |
| My Resume | Stored resume editor, extraction review, file upload, reports, and PDF/DOCX export. | Browser-specific design metadata remains subject to backend schema support. |
| AI Assistant | Conversations, titles, pins, bookmarks, restoration and optional résumé consent. | Replies report fallback separately when the AI provider is unavailable. |
| My Profile | Account-owned profile edits and photo APIs. | Photo processing requires ImageMagick 7. |
| Support | User tickets and history; staff queue and authorized status updates. | Staff membership is enforced by the server. |
| Settings | Stored privacy and notification preferences and documented account operations. | Verification, email changes and account recovery require configured email delivery. Some notification preferences are saved for future delivery. |

The browser run used disposable database accounts and fallback AI. Third-party mail and vacancies and live-provider AI responses were outside the browser run. Search and study progress come from the API's actual data.
