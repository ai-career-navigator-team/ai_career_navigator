# AI Career Navigator frontend developer handoff

**Integration baseline** `frontend-integration` at `4a4bc07`, 30 November 2026

The React frontend is wired to the Express API. **Core authorization and My Roadmap are implemented.** Use the steps below to run and test the branch. [Backend integration report](BACKEND_INTEGRATION_REPORT.md) · [Page-to-API guide](BACKEND_INTEGRATION_REPORT.md#314-frontend-page-to-api-guide) · [API reference](../../backend/API_INTEGRATION.md)

## Run locally

1. Use Node.js 22.12+ and PostgreSQL 15+. In `backend`, install with `npm ci`. Set `DATABASE_URL` and a private `AUTH_TOKEN_SECRET` of at least 32 bytes in the backend environment. For a fresh database, apply the baseline schema and seeds first. Run `npm run migrate` through migration 025, then `npm start`. The API defaults to `http://localhost:3000`. [Database and backend setup](BACKEND_INTEGRATION_REPORT.md#63-start-the-backend-locally) · [Backend environment template](../../backend/.env.example)
2. In a second terminal, run `npm ci` in `frontend`, then `VITE_API_BASE_URL=http://localhost:3000 npm run dev`. Open the Vite URL, normally `http://localhost:5173`. `VITE_API_BASE_URL` takes the origin. API client paths already include `/api`. Keep provider credentials in the backend environment. [Frontend environment template](../../frontend/.env.example) · [Shared API client](../../frontend/src/lib/api.js)
3. Check `GET /api/health` for the running process and `GET /api/careers?view=picker` for seeded catalog data. Use `http://localhost:3000/api-docs` to inspect requests and responses. Photo upload uses ImageMagick 7. PDF extraction uses `python3` and `pdftotext`. [Feature setup](BACKEND_INTEGRATION_REPORT.md#63-start-the-backend-locally)

## Implemented workflows and browser checks

| Workflow | What to verify | Main API calls |
| --- | --- | --- |
| Authorization, profile, and settings | Create a guest, reload to restore the session, then sign up to promote the guest. Sign in with a registered account, edit the profile, and reopen settings. Use a second account to verify private records stay owner-scoped. | `POST /api/auth/guest`, `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`, `GET/PATCH /api/profile`, `GET/PATCH /api/settings` |
| Career Test and Career Match | Start a test, answer and resume a saved draft, then complete it and open the match. Refresh from an account and save a career. | `POST /api/assessment/start`, `POST /api/assessment/answer`, `GET /api/assessment/:id`, `GET /api/career-match`, `POST /api/career-match/refresh`, `/api/careers/saved` |
| My Roadmap | From a fresh account, create a plan from any active catalog profession. With assessment history, try the top match and a selected match. Open the saved plan, edit and complete a milestone, archive and restore the plan, and check the saved progress on reload. | `GET /api/careers?view=picker`, `GET/POST /api/roadmaps`, `GET/PATCH/DELETE /api/roadmaps/:id`, `PATCH /api/roadmaps/:id/milestones/:milestoneId` |
| Skills and Learning Hub | Add and compare skills. Bookmark or complete a resource, save a note, and submit a practice artifact. Reopen saved records after reload. | `/api/skills`, `POST /api/skills/compare`, `/api/learning/resources`, `/api/learning/progress`, `/api/learning/notes`, `/api/challenges` |
| Résumé and CV analysis | Save a structured résumé, upload a text-bearing PDF or DOCX, and review extracted fields. Create an analysis preview, save it, and reopen the report. | `/api/resumes`, `POST /api/resumes/upload`, `/api/resumes/analyses`, `POST /api/resumes/analyses/save` |
| Jobs and internships | Track an HTTPS posting manually and verify the status history. With provider configuration, search and paginate vacancies and try an internship search. | `/api/jobs/saved`, `GET /api/jobs/search?kind=internship`, `GET /api/jobs/organizations` |
| Interview, Assistant, and Support | Resume a saved interview. Reopen an Assistant conversation and bookmark a reply. Submit and reopen a support ticket. Test the queue using a staff account. | `/api/interviews`, `/api/career-assistant/conversations`, `/api/support/tickets`, `GET /api/support/queue` |

### Authorization contract

Use `useSession().request` for protected calls. It supplies `Authorization: Bearer <access_token>`. Use `user.is_guest` to gate account-only features. Guest sessions support Career Test and match reads. Registered accounts are required for private profile data, Roadmap, skills, saved records, interviews, and Assistant. Send the active guest token during new-account signup and use the newly returned token for subsequent requests. Staff queue permissions come from the server. [Frontend session provider](../../frontend/src/session/SessionProvider.jsx) · [Backend authorization](../../backend/src/services/auth.js)

### Roadmap contract

`POST /api/roadmaps` accepts `career_source: "top_match"`, `"match"`, or `"catalog"`. Include `profession_slug` for `match` and `catalog`. Omit it for `top_match`. Catalog mode works without an assessment and can return `assessment_session_id: null`. Optionally send `language`, `weekly_study_minutes`, or `resume_context: { resume_id, consent: true }` for an explicitly selected, owned résumé. The response wraps the saved plan in `{ roadmap }`. Consented creation also returns request-scoped `roadmap.resume_guidance`. Render `milestones` in server order and use `roadmap.progress` for counts. Expect variable counts and a nullable, read-only `objective` in the API. Send `{ archived: true }` or `{ archived: false }` to archive or restore. That PATCH returns `{ roadmap: { id, archived_at } }`. Milestone completion uses `{ completed: true }` and returns the updated plan. [Roadmap API contract](BACKEND_INTEGRATION_REPORT.md#37-my-roadmap) · [Frontend Roadmap page](../../frontend/src/pages/MyRoadmap.jsx)

### Response handling

- Use the error status and `{ error }` message for request failures. After a stale assessment question or concurrent write, reload the record before resubmitting. A 204 response maps to `null` in the client. [Shared API client](../../frontend/src/lib/api.js)
- Pass `next_offset`, `next_before`, or `next_cursor` as `offset`, `before`, or `cursor` on endpoints that return them. Keep the original filters. Use the returned IDs and slugs for writes. [Endpoint reference](BACKEND_INTEGRATION_REPORT.md#3-api-and-frontend-integration-by-feature)
- Send file uploads as raw bytes with the file MIME type. For private downloads, use an authenticated Blob request. Save a CV preview with the returned `resume_id`, `report`, and `save_token`. [Résumé API contract](../../backend/API_INTEGRATION.md#analyze-cv)

## Optional external provider configuration

Enable Resend for verification, email changes, recovery, or queued notification email. Enable Adzuna for live job and internship search and ROR for organization search. The search APIs return `availability: "not_configured"` until their adapters are enabled. Password sign-in, manual job tracking, and rule-based Roadmap generation can be tested with the core local setup. Live delivery and search checks depend on the receiving environment. [Local provider setup](../LOCAL_INTEGRATION.md) · [Provider behavior](BACKEND_INTEGRATION_REPORT.md#optional-external-provider-configuration)

## Live AI integration

Live provider verification is an ongoing technical task. Frontend requests go through the existing feature endpoints. Test rule-based Roadmap generation, deterministic career rankings, and Assistant fallback with regular local setup. For AI-dependent scoring or translation, use the returned fallback or unavailable status and retain the saved work or source text. On an in-progress interview or challenge evaluation, read the saved session or submission for updates. Live output quality, availability, and quota behavior require a configured provider and a separate run. [AI integration details](BACKEND_INTEGRATION_REPORT.md#4-ai-integration)

## Verification

- All **7 focused authorization and Roadmap tests** passed, including three against disposable PostgreSQL. They covered guest promotion, account access, session revocation, owner-only progress, catalog plans without an assessment, variable milestones, and consented résumé personalization with simulated AI. [Focused test results](BACKEND_INTEGRATION_REPORT.md#61-verification-performed-for-this-report)
- All **22 frontend tests** passed. The default backend suite recorded **78 passed and 19 skipped**. The focused run exercised three of those skipped cases. The branch review matched **129 API operations** across Express, OpenAPI, and the endpoint reference. Browser end-to-end checks on this baseline remain to be run using the checklist above. [Full verification scope](BACKEND_INTEGRATION_REPORT.md#61-verification-performed-for-this-report)
