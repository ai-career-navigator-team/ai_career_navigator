# Phase 2 frontend integration status

- **Base application.** `frontend-integration` at `4a4bc07` with the working-tree changes listed below.
- **Teammate delivery reviewed.** `origin/frontend` at `8005b93`, fetched from GitHub.
- **Database used for testing.** Disposable PostgreSQL initialized with the baseline schema, seed files, and migrations through 025.

## Audit and integration

The base application already had primary routes for all 13 pages. The teammate’s newer branch added Career Test assessment, completion, results, and profile screens, the Roadmap generator and setup flow, Opportunity Hub destinations, and appearance controls. It also published detailed My Skills and Interview Simulator screens. The integration base already used most of those My Skills and Interview layouts with server-owned records. The newer branch also contained browser-local assessment and interview repositories, preview catalogs, and an Assistant client that targets `/api/ai/assistant`. The integrated application uses the existing Express routes and PostgreSQL ownership checks for these workflows. [Teammate delivery](https://github.com/ai-career-navigator-team/ai_career_navigator/commit/8005b93) · [Backend API reference](../../backend/API_INTEGRATION.md)

- **Career Test.** Added the published introduction, resume, session, completion, and results presentation around the server’s adaptive question sequence. Drafts resume by UUID. History uses the server cursor, and results render returned scores and recommendations. Career Guidance connects Match, Roadmap, and Assistant.
- **My Roadmap.** Added the generator and setup routes using the published artwork and visual layout. The setup submits the supported career source, profession, study time, language, and optional résumé consent. Saved plans show returned objectives when present and keep the existing milestone and archive controls.
- **Jobs and internships.** Added the home search and Explore, Analyzer, Organizations, and My Opportunities destinations. All reuse the live search and tracking components. Job and internship categories use the vacancy API. The other categories continue to use external search links.
- **Navigation and appearance.** Restored protected deep links after sign-in or guest upgrade, added the published My Skills destinations, added a localized not-found screen, deep-linked Roadmap and Support notifications, and kept staff ticket navigation in the URL. Added the teammate’s Light, Dark, and System controls with browser-local persistence, plus the shared dashboard and Learning Hub toggles. Account preferences still use the settings API.
- **Interview Simulator.** Reused the `/api/interviews` history response to add the teammate’s unfinished-interview resume card. The existing setup, saved-session and results routes retain their API-backed behavior.

## All 13 pages

The browser sweep used a registered fixture account in English and Simplified Chinese. Fresh accounts receive the expected 404 empty state from Career Match until a test is completed. The suite also checked the vacancy provider’s unconfigured state and opened the interview picker with English and Chinese search terms.

| Page | Connected behavior | Main backend APIs |
| --- | --- | --- |
| Dashboard | Account progress, activity, recommendations, challenge history, and notifications. Guest dashboard entry avoids account-only requests. | `GET /api/dashboard`, `GET /api/challenges/progress`, `GET /api/notifications`, `PATCH /api/notifications/:id/read` |
| Career Test | Start v2, save answers, resume a draft, view completion and results, paginate assessment history, and open guidance links. | `POST /api/assessment/start`, `POST /api/assessment/answer`, `GET /api/assessment/drafts`, `GET /api/assessment/history`, `GET /api/assessment/:id` |
| My Skills | Skill create/edit/remove, self-assessed level, comparison against catalog roles, practice navigation. | `/api/skills`, `POST /api/skills/compare`, `GET /api/careers` |
| AI Career Match | Latest match, refresh, profession and academic direction search, saved careers, and evidence. | `GET /api/career-match`, `POST /api/career-match/refresh`, `GET /api/careers/academic-directions`, `/api/careers/saved` |
| My Roadmap | Generator, supported setup form, saved plan, ordered milestones, objectives, completion, archive, restore, and delete. | `GET/POST /api/roadmaps`, `GET/PATCH/DELETE /api/roadmaps/:id`, `PATCH /api/roadmaps/:id/milestones/:milestoneId` |
| Learning Hub | Catalog, profession filters, resource progress, notes, notebooks, certificates, reminders, and challenges. | `/api/learning/resources`, `/api/learning/progress`, `/api/learning/notebooks`, `/api/learning/notes`, `/api/learning/certificates`, `/api/challenges` |
| Job and Internship Finder | Vacancy search, organization discovery, analysis, manually saved postings, and application status/history. | `GET /api/jobs/search`, `GET /api/jobs/organizations`, `POST /api/jobs/analyze`, `/api/jobs/saved` |
| Interview Simulator | Setup, catalog picker, bank and custom sessions, saved answers, controls, history, analytics, and feedback states. | `/api/interviews`, `/api/interviews/:id`, `GET /api/interviews/analytics` |
| My Resume | Saved editor, document upload and extraction, report preview and save, original file download, translation preview, and browser document export. | `/api/resumes`, `/api/resumes/upload`, `/api/resumes/:id/extraction`, `/api/resumes/analyses`, `/api/resumes/translate` |
| AI Assistant | Server-owned chat, revision checks, context consent, saved replies, and fallback rendering. | `/api/career-assistant/conversations`, `/api/career-assistant/conversations/:id/messages`, `GET /api/career-assistant/bookmarks` |
| My Profile | Owner-scoped profile and photo editing, validation and saved-data reload. | `GET/PATCH /api/profile`, `GET/PUT/DELETE /api/profile/photo`, `GET /api/auth/me` |
| Support | Submit, list, and reopen tickets, plus a staff queue and status updates. | `/api/support/tickets`, `GET /api/support/queue`, `PATCH /api/support/tickets/:id/status` |
| Settings | Account, privacy, notification, language, and deletion settings. Appearance is browser-local. | `GET/PATCH /api/settings`, email and password operations under `/api/auth`, `DELETE /api/auth/account` |

## Remaining scope

- **Career Test.** The backend serves one current question at a time and stores submitted answers. The delivered preview’s arbitrary backtracking, draft deletion, raw response breakdowns, and RIASEC-specific profile data have no matching API on this baseline. The screens use server data for progress, trait scores, results, and history.
- **Roadmap.** The published intent cards share the supported generator. Education level, target seniority, completion timeline, and learning preference fields from the preview have no corresponding Roadmap request fields. The planner uses the selected role, study time, existing profile and practice data, and optional consented résumé.
- **Skills, jobs, and interviews.** Standalone Skill Assessment setup stays browser-local and links to existing practical challenges. Skill categories have no server field. The organization directory lists institutions and the saved jobs API tracks applications. There is no contact-management API. Interview duration, employer-specific configuration, and frontend-only analytics have no matching server contract.
- **External providers.** Live mail requires Resend. Live vacancies and organizations require Adzuna and ROR configuration. Browser verification used provider-unconfigured search and the application’s real rule-based or unavailable states. Live AI recovery and provider quality verification remain separate.
- **Other boundaries.** Google and Apple login require OAuth integration. Some legacy component strings are English-only. The shipped English and Simplified Chinese switching and the new core navigation work in both locales.

## Test results

| Check | Result |
| --- | --- |
| Frontend production build | Passed. Vite reports a large My Profile chunk. |
| Frontend Node tests | 23 passed, 0 failed, 0 skipped, including the new protected deep-link regression check. |
| Frontend lint | Exit 0 with four existing warnings in CV progress and interview components. |
| Backend tests with PostgreSQL | 97 passed, 0 failed, 0 skipped. Live AI smoke entry points printed their opt-in instructions. Provider assertions used fixtures and injected adapters. |
| Chromium browser smoke | All 13 pages in both locales with observed API responses and no page exceptions in the sweep. |
| Chromium workflow checks | 14 checks passed on the disposable application. Earlier attempts hit stale selectors, timing races, or a response body eviction in the test harness. The final run passed. |

Browser workflow coverage included protected sign-in return and guest session restore, all 25 adaptive answers, draft resume and viewable results, a saved Career Match, Roadmap creation and completion of a milestone, skill creation and comparison, learning bookmarks, saved-job reload, interview creation and reopen, Assistant fallback reply, support ticket creation, uploaded résumé reload, profile edit, and saved locale and theme settings. The browser also exercised the expected unconfigured vacancy and organization states.

## Run the application

Use Node.js 22.12+ and PostgreSQL 15+. Use the first block only for a fresh local database where your PostgreSQL role can create and seed the database. Run from the repository root.

```sh
createdb career_compass
psql -d career_compass -v ON_ERROR_STOP=1 -f backend/database/schema.sql
psql -d career_compass -v ON_ERROR_STOP=1 -f backend/database/seed.sql
psql -d career_compass -v ON_ERROR_STOP=1 -f backend/database/seed-expansion.sql
```

In the backend terminal, replace `YOUR_ROLE` and `YOUR_PASSWORD` with your local PostgreSQL credentials. Retain the same private signing secret across restarts for existing sessions.

```sh
cd backend
npm ci
export DATABASE_URL='postgresql://YOUR_ROLE:YOUR_PASSWORD@127.0.0.1:5432/career_compass'
export AUTH_TOKEN_SECRET="$(openssl rand -hex 32)"
npm run migrate
npm start
```

From the repository root in a second terminal:

```sh
cd frontend
npm ci
VITE_API_BASE_URL=http://localhost:3000 npm run dev
```

Open `http://localhost:5173`. API docs are at `http://localhost:3000/api-docs`. For file workflows, install `python3` and Poppler’s `pdftotext` for PDF extraction and ImageMagick 7’s `magick` for profile photos. [Advanced local configuration](../LOCAL_INTEGRATION.md)

Run the automated checks from the repository root. Set `DATABASE_URL` to a disposable migrated and seeded database for the backend suite.

```sh
npm --prefix frontend run build
npm --prefix frontend test
cd backend
DOTENV_CONFIG_PATH=/dev/null RUN_SKILLS_POSTGRES_TEST=1 npm test -- --test-concurrency=1 --test-reporter=spec
```

## Files changed

- `FRONTEND_INTEGRATION_STATUS.md`
- `frontend/src/App.jsx`
- `frontend/src/assets/career-roadmap-background.png`
- `frontend/src/components/ThemeToggleButton.jsx`
- `frontend/src/components/career-roadmap/CareerRoadmapHeader.jsx`
- `frontend/src/components/career-test/assessment/AssessmentBreadcrumb.jsx`
- `frontend/src/components/career-test/assessment/QuestionForm.jsx`
- `frontend/src/components/career-test/assessment/introduction/AssessmentInfoCard.jsx`
- `frontend/src/components/career-test/assessment/introduction/AssessmentInstructions.jsx`
- `frontend/src/components/career-test/assessment/introduction/AssessmentIntroduction.jsx`
- `frontend/src/components/career-test/home/CareerTestHome.jsx`
- `frontend/src/components/dashboard/DashboardHeader.jsx`
- `frontend/src/components/dashboard/NotificationsMenu.jsx`
- `frontend/src/components/dashboard/Sidebar.jsx`
- `frontend/src/components/interview-simulator/InterviewHistoryList.jsx`
- `frontend/src/components/opportunity-hub/OpportunityHubHome.jsx`
- `frontend/src/components/settings/AppearanceSettings.jsx`
- `frontend/src/components/settings/SettingsNavigation.jsx`
- `frontend/src/context/ThemeContext.jsx`
- `frontend/src/context/themeStore.js`
- `frontend/src/context/useTheme.js`
- `frontend/src/features/learning-hub/LearningHubHome.jsx`
- `frontend/src/features/learning-hub/learning-hub.css`
- `frontend/src/index.css`
- `frontend/src/pages/CareerRoadmapGenerator.jsx`
- `frontend/src/pages/CareerRoadmapHome.jsx`
- `frontend/src/pages/CareerTest.jsx`
- `frontend/src/pages/JobFinder.jsx`
- `frontend/src/pages/MyRoadmap.jsx`
- `frontend/src/pages/Settings.jsx`
- `frontend/src/pages/SignIn.jsx`
- `frontend/src/pages/SignUp.jsx`
- `frontend/src/pages/Support.jsx`
- `frontend/src/session/RequireSession.jsx`
- `frontend/src/session/returnTo.js`
- `frontend/src/styles/career-path-setup.css`
- `frontend/src/styles/career-roadmap-generator.css`
- `frontend/src/styles/career-roadmap-header.css`
- `frontend/src/styles/career-roadmap-home.css`
- `frontend/src/styles/career-test.css`
- `frontend/src/styles/dashboard-header.css`
- `frontend/src/styles/dashboard.css`
- `frontend/src/styles/opportunity-hub.css`
- `frontend/src/styles/settings.css`
- `frontend/src/styles/sidebar.css`
- `frontend/src/styles/theme-toggle.css`
- `frontend/test/integration.test.js`
