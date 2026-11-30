# AI Career Navigator backend integration report

**Audience** Frontend developer

**Integration baseline** `frontend-integration` at `4a4bc07`, 30 November 2026

**Verification** Reviewed mounted Express routes, OpenAPI, migrations, and frontend call sites. Section 6 records the default backend run, frontend run, and focused authorization and Roadmap run with disposable PostgreSQL. Browser end-to-end testing on this baseline and live external provider verification remain open.

The backend exposes 129 application method/path combinations, including six `/api/quiz` aliases, plus the Swagger UI and its JSON document. The endpoint tables below describe the mounted routes. PostgreSQL supplies account and progress data. Bundled catalogs supply assessment questions, practice prompts, challenges, and learning resources. External services provide optional AI, vacancy and organization lookup, and email. The handoff includes local setup and browser smoke checks. [Frontend developer handoff](FRONTEND_DEVELOPER_HANDOFF.md)

- [Architecture and authentication](#1-architecture-and-authentication)
- [Database inventory](#2-database-inventory)
- [API and frontend integration by feature](#3-api-and-frontend-integration-by-feature)
- [Frontend page-to-API guide](#314-frontend-page-to-api-guide)
- [AI integration](#4-ai-integration)
- [Integration status and scope](#5-integration-status-and-scope)
- [Testing, setup, and operational checks](#6-testing-setup-and-operational-checks)

## 1. Architecture and authentication

| Layer | Implementation |
| --- | --- |
| Runtime | Node.js ECMAScript modules, Express 4, `pg` 8, `dotenv`, `cors`, `swagger-ui-express`, Google Gen AI SDK, and Undici for the optional Gemini proxy. |
| Frontend | React and React Router, built by Vite. A shared Fetch client supplies JSON, bearer, and binary handling. The session provider restores identity and gates account pages. |
| Entry points | `backend/src/server.js` loads the environment and listens on `PORT` or 3000. `backend/src/app.js` mounts the routers and exports `createApp(database, options)` for dependency injection. |
| HTTP controllers | `backend/src/routes/` contains the Express controllers. They apply identity checks, parse and validate inputs, invoke service functions, and choose response codes. Several smaller modules execute their SQL directly in the route. |
| Business services | `backend/src/services/` contains the assessment selector/ranker, career match, skills, roadmap planner, CV extraction/scoring, interview state machine, Assistant, email/security, external opportunity adapters, and shared AI service. |
| Persistence | `backend/src/db/pool.js` creates one PostgreSQL connection pool from `DATABASE_URL`. Services use parameterized SQL and explicit transactions or conditional SQL statements for coupled writes. Foreign keys and constraints enforce ownership relationships, allowed values, and per-user uniqueness. |
| Schema and catalog data | `backend/database/schema.sql` bootstraps the original schema. `seed.sql` and `seed-expansion.sql` seed the baseline catalog. `backend/database/migrations/` evolves tables and data through migration 025. The JSON files in the same directory are bundled catalogs. |
| API schema | `backend/src/docs/openapi.js` composes operation definitions and schemas from `backend/src/docs/`. The running API serves them at `GET /api-docs/openapi.json`, with interactive Swagger at `/api-docs`. |

**Identity and access.** Send `Authorization: Bearer <access_token>`. The 14-day token uses a project-specific HMAC-SHA256 format. The server verifies its signature and expiry and reads `users` to validate the guest flag and `session_version`. Passwords use salted scrypt hashes. Account-only routes reject both unauthenticated requests and guest tokens. Owner predicates on SQL reads and writes scope records to the authenticated user. Membership in `support_staff` grants the support queue and status permissions. Public profile fields require individual privacy opt-ins. See [auth.js](../../backend/src/services/auth.js), [account-security.js](../../backend/src/services/account-security.js), and [profile.js](../../backend/src/routes/profile.js).

**Guest handoff.** Register with the active guest token to promote that guest row and retain its integer user ID, drafts, and completed assessments. Replace the old guest token with the newly issued account token. For an existing account, use the account token with `POST /api/auth/transfer` and send the guest token in the body. This transfers completed assessments only. Email change, password change, and password reset increment the session version. Sign in again after those operations. Sign-out clears the client session. The routes expose no server logout, refresh-token, Google OAuth, or Apple sign-in flow.

**Database initialization.** The migration runner takes a PostgreSQL advisory transaction lock, records complete filenames in `schema_migrations`, and applies pending SQL files in filename order in a transaction. Both `008_*.sql` files are separate migrations. Apply the baseline schema before migrations on a fresh database. Backend startup does not run migrations. Migration 025 adds nullable milestone `objective` and expands supported positions to 1–12. See [migrate.js](../../backend/src/db/migrate.js) and the [roadmap migration](../../backend/database/migrations/025_dynamic_roadmap_milestones.sql).

## 2. Database inventory

The baseline, migrations, and migration runner define **39 tables**, including the migration ledger. This is the source-defined schema. Actual database contents and applied migration versions depend on the target environment. In the tables below, IDs marked integer are integer identity columns unless specified as foreign keys. Timestamps are `timestamptz` unless stated otherwise.

### Accounts, authentication, and notifications

| Table | Purpose, important fields, and relationships |
| --- | --- |
| `users` | Integer `id`. Text fields include `email`, `username`, `password_hash`, and personal details and demographics. Account fields include `date_of_birth date`, `is_guest boolean`, `session_version integer`, `profile_photo bytea`, and creation and verification timestamps. Interests and legacy skills use `text[]`. Profile signals and privacy and notification settings use `jsonb`. Partial unique indexes enforce normalized email and username. Guest rows may have no email. |
| `account_email_codes` | Composite key `(user_id, purpose)` with destination `email text`, `code_digest bytea`, `expires_at`, `attempts smallint`. Stores one outstanding verification, email-change, or recovery code per user and purpose. |
| `account_request_limits` | Composite key `(scope text, subject bytea)`, `window_end`, `request_count integer`. Fixed-window throttles keyed by a digest of the relevant IP, email, or identity. |
| `user_notifications` | Integer ID, user FK, `kind text`, `related_id text`, `created_at`, `read_at`. The related ID can refer to a numeric or UUID record, a resource ID, or an announcement. |
| `platform_announcements` | Integer ID, bilingual `message_en` and `message_zh` text, `published_at`. Read during first-page inbox requests for opted-in accounts. |
| `notification_email_deliveries` | `notification_id integer` is both PK and cascading FK to the inbox item. Other fields are `destination`, `subject` and `message` text, `attempts integer`, `next_attempt_at`, and `sent_at`. Outbox for opted-in accounts with verified email. |

### Catalogs, assessments, skills, roadmaps, and learning

| Table | Purpose, important fields, and relationships |
| --- | --- |
| `career_roles` | Integer ID, unique `slug text`, `title`, `cluster`, `summary`, `tags text[]`, active and niche-pivot booleans, `market_pulse jsonb`. Metadata includes career field, skills, educational pathways, specializations, and localized content. |
| `academic_directions` | `slug text` PK with English and Chinese titles and summaries and a canonical `career_field text`. |
| `academic_direction_careers` | Composite PK `(direction_slug text, career_id integer)`. Many-to-many links from academic directions to career roles, with cascades from both parents. |
| `assessment_drafts` | UUID ID, user FK, `state jsonb` with version, language, selection state, current question and submitted answers. Other fields track the update and processing claim (`updated_at`, `claim_id uuid`, `claim_expires_at`). |
| `quiz_sessions` | Integer ID, user FK, `answers`, `trait_scores`, `recommended_roles`, `career_match`, and `assessment_result` as `jsonb`. Includes `completed_at` and a unique nullable `assessment_id uuid`. The original result and refreshable Career Match snapshot are separate fields in this row. |
| `saved_careers` | Composite PK `(user_id, career_id)` with cascading FKs to user and role, plus `saved_at`. Independent catalog bookmarks. |
| `user_skills` | Integer ID, user FK, `name`, `skill_key`, and `notes` text. Also stores nullable `self_assessed_level` and `practical_level` as `smallint` (1–5), timestamps, and `practical_reference text`. Unique normalized key per user. |
| `practical_challenge_submissions` | UUID ID, user FK, static `challenge_id text`, `artifact text`, `language text`, `skill_keys text[]`, `rubric_snapshot` and `evaluation` as `jsonb`, status and evaluation lease fields. |
| `challenge_progress` | Legacy baseline table with integer ID, user and role FKs, `day_number smallint` (1–7), task text, completion time and optional enjoyment rating (1–5). The mounted Challenges API uses `practical_challenge_submissions`. |
| `user_activities` | Legacy baseline table with integer ID, user and optional role FKs, `activity_type text` (`versus` or `simulator`), `payload jsonb`, and creation time. The dashboard derives its feed from current feature tables. |
| `roadmaps` | UUID ID, user FK, optional integer `assessment_session_id` to `quiz_sessions` with `ON DELETE SET NULL`, `language text`, `profession`, `prioritized_skills`, and `personalization` as `jsonb`, `weekly_study_minutes integer`, creation and archive timestamps. |
| `roadmap_milestones` | UUID ID, cascading roadmap FK, unique per-plan `position smallint` (1–12), `title`, nullable `objective`, `action`, `outcome`, and `notes` text. Stores `estimated_minutes integer`, resource and challenge snapshots as `jsonb` arrays, `skill_keys text[]`, and completion and update timestamps. |
| `learning_resource_progress` | Composite PK `(user_id, resource_id text)` with `bookmarked_at`, `completed_at`, and `remind_at`. Resource IDs refer to the bundled catalog. |
| `learning_notebooks` | UUID ID, user FK, `title text`, timestamps and unique `(user_id, id)` for the note owner FK. |
| `learning_notes` | UUID ID, user FK, optional `notebook_id uuid` scoped by owner via the composite FK, optional `resource_id text`, `title` and `content` text, timestamps. Deleting the notebook unfiles its notes. |
| `learning_certificates` | UUID ID, user FK, `title`, `issuer`, optional `resource_id` and `credential_url` text, optional `earned_on date`, timestamps. Self-reported metadata. |

### Résumés, interviews, Assistant, opportunities, and support

| Table | Purpose, important fields, and relationships |
| --- | --- |
| `resumes` | UUID ID, user FK, title/language text, structured `sections`, `contact`, `styling`, `custom_sections`, and `draft_progress` as `jsonb`. Uploaded originals use `file_content bytea` (5 MiB maximum), `file_media_type text`, and `extracted_text text` (40,000 characters maximum). |
| `cv_analysis_reports` | UUID ID, user FK, nullable `resume_id uuid` with cascading FK, `report jsonb`, `ai_consent boolean`, `created_at`. An uploaded-file analysis can have a report without a saved resume row. |
| `interview_sessions` | UUID ID, user FK, `profession`, `rounds` and `evaluation` as `jsonb`. Stores mode, difficulty and language as text, with `revision integer`, operation UUID and timestamp, and pause, early-completion, creation and update timestamps. Rounds contain prompts, answers, follow-ups, skip flags, and rubric information. |
| `career_assistant_conversations` | UUID ID, user FK, `language text`, optional `title text`, `pinned_at`, `revision integer`, pending-turn UUID and expiry, creation/update timestamps. |
| `career_assistant_turns` | Composite PK `(conversation_id uuid, turn_number integer)` with cascading conversation FK. User and assistant message text, `source`, nullable provider or fallback reason, `context_used text[]`, creation/bookmark timestamps. One row stores both messages. |
| `saved_jobs` | UUID ID, user FK, URL/title/employer/location/status/notes text, optional `applied_on date`, timestamps, unique `(user_id, url)`. |
| `saved_job_events` | Bigint identity ID, cascading `job_id uuid` FK, `status text`, event timestamp. |
| `support_tickets` | UUID ID, user FK, subject/message/language/status text, timestamps. |
| `support_staff` | `user_id integer` is the PK and user FK. Presence of a row grants staff access. |
| `support_ticket_events` | Bigint identity ID, cascading `ticket_id uuid` FK, `actor text` (`account` or `staff`), status, optional staff message, event timestamp. |

### AI usage and migrations

| Table | Purpose, important fields, and relationships |
| --- | --- |
| `ai_usage_daily` | Composite PK `(user_id, usage_date date)` with a user FK and `request_count` and `request_limit` as `smallint`. Registered-account attempt budget. |
| `guest_assessment_ai_usage` | Composite PK `(user_id, usage_date date)` with a user FK, unique `assessment_id uuid`, and two `smallint` counters for clarification and final attempts. Only one assessment holds that guest identity's dated allocation. |
| `openrouter_ai_daily_usage` | UTC `usage_date date` PK, `request_count integer` (0–50), `accounted_cost_micros bigint`. Shared across configured free models. |
| `openrouter_ai_attempts` | UUID ID, FK to the provider's daily usage date, `model text`, reserved/actual cost and prompt/completion token counts as `bigint`, `created_at`. |
| `ark_ai_daily_usage` | UTC `usage_date date` PK and `accounted_cost_micros bigint`. Shared Ark spending ledger. |
| `ark_ai_attempts` | UUID ID, FK to the Ark daily usage date, model, reserved/actual cost and prompt/completion token counts, creation timestamp. |
| `schema_migrations` | `version text` PK (full SQL filename), `applied_at`. Created by the migration runner. |

Most account-owned records cascade from `users`. Recommendations, interview professions, and roadmap professions store snapshots, so their displayed data can differ from a later catalog edit. Live catalog links such as saved careers use foreign keys. The base profile's free-form `skills` array and the structured My Skills inventory have separate write paths. Database evidence comes from [schema.sql](../../backend/database/schema.sql), [migrations 001–025](../../backend/database/migrations), and [migrate.js](../../backend/src/db/migrate.js).

## 3. API and frontend integration by feature

Use `VITE_API_BASE_URL=http://localhost:3000` in the Vite frontend for the local API. Routes below include their full path. Where a table specifies a common prefix, append each listed path to it. **Public** means no token. **Optional** means the route accepts anonymous requests and validates any token supplied. **Identity** accepts a valid guest or account token. **Account** requires a registered account. **Staff** requires account authentication and a staff membership row. Authenticated HTTP operations also read `users` to validate the session. The database column lists below describe the additional feature-level reads and writes.

JSON keys are generally snake_case. Send JSON with `Content-Type: application/json`, except for raw photo and document uploads. GET inputs are query or path parameters. A dash means no input beyond the path and applicable token. Response examples are shortened to highlight fields for integration. Reuse deployed IDs and slugs from API responses. Empty collection examples show exact envelopes. UUIDs are written as `"<uuid>"` in abbreviated examples. Send `en` or `zh-CN` where supported. Use the catalog's canonical values for filters and localize labels independently.

Use `api(path, options)` for public calls and `useSession().request(path, options)` for authenticated calls. Pass the full `/api/...` path. `VITE_API_BASE_URL` is the server origin, with any trailing slash removed by the client. Bearer authentication uses the `Authorization` header. The session provider stores the token in `sessionStorage` by default and uses `localStorage` when Remember me is selected. On reload it validates the saved token with `GET /api/auth/me`. The shared client accepts `rawBody` for uploads and `responseType: 'blob'` for downloads. Use the original file MIME type for uploads and a Blob URL for authenticated previews. [Frontend API client](../../frontend/src/lib/api.js) · [Session provider](../../frontend/src/session/SessionProvider.jsx) · [Token storage](../../frontend/src/lib/storage.js)

Express returns errors as `{"error":"message"}`. Use 400 for invalid fields or a stale assessment question, 401 for an invalid, missing, or insufficient identity or incorrect credentials, 403 for a forbidden action, 404 for missing or inaccessible data, 409 for duplicate or concurrent writes, 413 for payload limits, 415 for unsupported media, 422 for unreadable uploads, 429 for account throttles, and 503 for some configuration, schema, or upstream failures. Unexpected server errors return 500 with a generic message. The API validates allowed fields and values, IDs, ownership, and upload types on the server. Feature-specific limits are listed with the routes. [Express application](../../backend/src/app.js) · [Shared route validators](../../backend/src/services/account-input.js) · [JSON field validation](../../backend/src/services/user-skills.js)

`ApiError.status` is `0` on a network failure. The session wrapper clears a rejected active token on 401 with an exception for the `Current password is incorrect` response. Preserve the user’s form input when a correction is possible. After a lost response or state conflict, read the owned resource before retrying the mutation. HTTP 204 maps to `null`. For a successful 202, the shared client returns the response body, so use `session.processing` or `submission.status` to detect the processing state. For cursor pagination, pass `next_offset` as `offset`, `next_before` as `before`, and `next_cursor` as `cursor` with the original filters until the returned value is null. See section 5 for cross-origin `Retry-After` behavior. [Frontend API client](../../frontend/src/lib/api.js) · [Session provider](../../frontend/src/session/SessionProvider.jsx)

### 3.1 Health and API documentation

| Method and URL | Auth | Inputs | Response example and database operations |
| --- | --- | --- | --- |
| GET `/api/health` | Public | — | `200 {"status":"ok"}`. Confirms Express can respond. No database or provider probe. |
| GET `/api-docs` | Public | — | Swagger UI HTML and assets (Express may redirect to the trailing-slash URL). No SQL. |
| GET `/api-docs/openapi.json` | Public | — | `200 {"openapi":"3.0.3","paths":{…}}`. No SQL. |

### 3.2 Sign-in, guest sessions, and account security

| Method and URL | Auth | Inputs | Response example | Database operations |
| --- | --- | --- | --- | --- |
| POST `/api/auth/guest` | Optional | Empty. An active identity gives 409. | `201 {"access_token":"<token>","token_type":"Bearer","user":{"id":42,"is_guest":true}}` | Insert guest `users` row. |
| POST `/api/auth/register` | Optional | Required `email`, `password` (10–128 characters). Optional `display_name`, `username`, `preferred_language`. Supply guest bearer to promote. | `201 {"access_token":"<token>","token_type":"Bearer","user":{"id":42,"is_guest":false}}` | Throttle, then insert account or update guest in a transaction. |
| POST `/api/auth/login` | Optional | `{"email":"alex@example.test","password":"<user input>"}` | `200 {"access_token":"<token>","token_type":"Bearer","user":{"id":42,"is_guest":false}}` | Update IP/email throttle counters, read account and verify hash. |
| POST `/api/auth/transfer` | Account | `{"guest_access_token":"<guest token>"}` | `200 {"transferred_assessments":1}` | Lock guest row and reassign its `quiz_sessions` to the registered account. |
| GET `/api/auth/me` | Identity | — | `200 {"user":{"id":42,"is_guest":false,"preferred_language":"en"}}` | Read owner profile columns. |
| POST `/api/auth/email-verification/request` | Account | Empty object or no body. | `202 {"accepted":true}` | Throttle, read current address, upsert code digest and invoke mailer. |
| POST `/api/auth/email-verification/confirm` | Account | `{"code":"12345678"}`, as a string. | 204 | Check and consume code and set `users.email_verified_at`. |
| POST `/api/auth/email-change/request` | Account | `email` (new address), `current_password`. | `202 {"accepted":true}` | Throttle, verify password, store code bound to destination and send email. |
| POST `/api/auth/email-change/confirm` | Account | `code` string. | 204 | Validate code, update verified email, invalidate previous sessions and clear active codes. |
| POST `/api/auth/password-reset/request` | Public | `email`, optional `language`. | `202 {"accepted":true}` | Throttle, look up registered account, issue recovery code where eligible. Accepted response is used for unknown accounts too. |
| POST `/api/auth/password-reset/confirm` | Public | `email`, `code`, `new_password`. | 204 | Throttle, validate and consume code, replace hash and invalidate sessions. |
| POST `/api/auth/password/change` | Account | `current_password`, `new_password`. | 204 | Throttle, check current password, update hash and session version, and clear outstanding codes. |
| DELETE `/api/auth/account` | Account | `{"current_password":"<user input>","confirmation":"DELETE"}` | 204 | Throttle, check password, delete `users` row and cascade linked records. |

**Frontend flow.** Use `user.is_guest` to gate account calls. The home page creates a guest through `POST /api/auth/guest`, then opens the Dashboard shell. Sign-up sends the active guest token when promoting to a new account. Sign-in replaces the active token and has no automatic transfer step for an existing account. Keep verification and recovery codes as eight-digit strings, including leading zeros. Codes expire after ten minutes, allow five invalid attempts, and are single-use. Registration uses a separate verification request. Recovery can return 202 before delivery completes, and code requests return 503 when mail is unavailable due to configuration. After an email change, password change, or password reset, clear the old bearer and route to sign-in. [Auth routes](../../backend/src/routes/auth.js) · [Account routes](../../backend/src/routes/account.js) · [Home guest entry](../../frontend/src/components/HeroSection.jsx) · [Sign-in](../../frontend/src/pages/SignIn.jsx) · [Sign-up](../../frontend/src/pages/SignUp.jsx)

### 3.3 Profile, settings, notifications, and dashboard

| Method and URL | Auth | Inputs | Response example | Database operations |
| --- | --- | --- | --- | --- |
| GET `/api/profile` | Account | — | `200 {"profile":{"id":42,"username":"alex","profile_photo_url":null}}` | Read owner columns in `users`. |
| PATCH `/api/profile` | Account | Any editable profile fields listed below. | `200 {"profile":{"id":42,"city":"Shanghai"}}` | Update allowed `users` columns, normalize username, derive display name for changed names when omitted. |
| GET `/api/profile/photo` | Account | — | 200 JPEG bytes. | Read owner `users.profile_photo`. |
| PUT `/api/profile/photo` | Account | Raw JPEG, PNG or WebP, up to 5 MiB. | `200 {"profile_photo_url":"/api/profile/photo"}` | Decode/resize and strip metadata with ImageMagick, update owner `bytea`. |
| DELETE `/api/profile/photo` | Account | — | 204 | Set owner photo to null. |
| GET `/api/profile/public/:username` | Public | Username path. | `200 {"profile":{"first_name":"Alex"}}` | Read opted-in fields from a registered profile. 404 when no public fields can be shown. |
| GET `/api/profile/public/:username/photo` | Public | Username path. | 200 JPEG bytes. | Read photo where its visibility is public. 404 if unavailable. |
| GET `/api/settings` | Account | — | `200 {"settings":{"preferred_language":"en","privacy_settings":{"username":"private"},"notification_settings":{"job_alerts":false}}}` | Read and default settings from `users`. |
| PATCH `/api/settings` | Account | Partial `preferred_language`, `privacy_settings`, or `notification_settings`. For example `{"notification_settings":{"roadmap_updates":true}}`. | `200 {"settings":{"notification_settings":{"roadmap_updates":true}}}` | Update locale, merge validated JSONB settings in `users`. |
| GET `/api/notifications` | Account | Optional positive `before` notification ID. | `200 {"notifications":[{"id":12,"kind":"roadmap_created","related_id":"<uuid>","read_at":null,"message":"Your career roadmap is ready."}],"next_before":null}` | First page materializes eligible due reminders/platform announcements, clears consumed reminder times and reads inbox. Other pages read inbox only. Queuing trigger may insert email deliveries. |
| PATCH `/api/notifications/:id/read` | Account | Integer inbox ID. | 204 | Set `read_at` for the owner, preserving the initial read time. |
| GET `/api/dashboard` | Account | Optional `language`, default from account. | `200 {"language":"en","display_name":"Alex","statistics":{"assessments_completed":0},"progress":{"assessment":null,"roadmap":null},"recommendations":null,"recent_activity":[]}` | Aggregate assessments/drafts, skills, roadmaps/milestones, challenges, interviews, learning progress/library and saved careers. Read latest draft, active roadmap, and saved match. |

Profile patch accepts `display_name`, `username`, `first_name`, `last_name`, `country`, `city`, `date_of_birth` (YYYY-MM-DD), `current_status`, `about_me`, `preferred_language`, `age_group`, `education`, `work_experience`, `interests`, `skills`, and `career_goals`. `interests` and legacy `skills` are string arrays. Usernames have 3–20 ASCII letters, digits, underscores, or dots and normalize to lowercase. Age groups are `under_18`, `18_24`, `25_34`, `35_44`, `45_plus`, and `prefer_not_to_say`.

Privacy keys are `profile_photo`, `first_name`, `last_name`, `username`, `country`, `city`, `current_status`, `career_goals`, and `about_me`, each `private` by default or `public` by opt-in. Notification switches are booleans and default false for `career_recommendations`, `job_alerts`, `learning_reminders`, `roadmap_updates`, `platform_updates`, `email_notifications`, and `cv_analysis_completed`. Staff updates generate in-app support notifications. There is no public profile search, announcement publishing, inbox push, or mark-all-read route. Dashboard returns at most ten recent events and uses up to three saved professions. Fetch a private photo with the bearer header and render the resulting Blob URL. [Profile validation](../../backend/src/services/profile.js) · [Settings and inbox](../../backend/src/services/settings.js) · [Dashboard route](../../backend/src/routes/dashboard.js)

### 3.4 Career catalog, academic directions, and bookmarks

| Method and URL | Auth | Inputs | Response example | Database operations |
| --- | --- | --- | --- | --- |
| GET `/api/careers` | Public | Optional `category` or `cluster` (exclusive), `q` (1–120 chars), `view=picker`, `niche_pivot_friendly=true\|false`. | `200 [{"id":42,"slug":"software-engineer","title":"Software Engineer","category":"Technology & AI","title_zh":"软件工程师","category_zh":"技术与人工智能"}]` for picker view. | Select active `career_roles`, with literal search over English and Chinese metadata. |
| GET `/api/careers/:id` | Public | Positive integer career ID. | `200 {"id":42,"slug":"software-engineer","title":"Software Engineer","cluster":"Tech & Data","is_active":true,"market_pulse":{…}}` | Read one active role. |
| GET `/api/careers/academic-directions` | Public | Optional `language`, `q`, `profession_slug`. | `200 {"language":"en","academic_directions":[{"slug":"computer-science","title":"Computer Science","related_professions":[{"id":42,"slug":"software-engineer","title":"Software Engineer"}]}]}` | Join directions and active related careers via the mapping table. |
| GET `/api/careers/saved` | Account | Optional `offset`. | `200 {"saved_careers":[{"saved_at":"2026-11-30T10:00:00Z","career":{"id":42,"slug":"software-engineer"}}],"next_offset":null}` | Read owner bookmarks joined to roles, including any subsequently retired roles. |
| PUT `/api/careers/saved/:slug` | Account | Active career slug. Empty body. | `200 {"saved_at":"2026-11-30T10:00:00Z","career":{"id":42,"slug":"software-engineer"}}` | Idempotently save from the active catalog. Preserve the initial bookmark time on repeat. |
| DELETE `/api/careers/saved/:slug` | Account | Saved career slug. | 204 | Delete the user's matching bookmark. |

Use `view=picker` for selection controls and full records for details. Without the picker flag the list still returns a bare array, with the full role records. Localize a role using `market_pulse.translations["zh-CN"]`. Use numeric IDs for detail and Skills comparison, and slugs for bookmarks, interview, roadmap and profession-scoped discovery. Category matches `market_pulse.career_field` exactly. An academic direction represents a field of study linked to occupations. It has its own endpoint and also appears in Career Match. [Career routes](../../backend/src/routes/careers.js) · [Bookmarks](../../backend/src/routes/saved-careers.js) · [Academic directions](../../backend/src/services/academic-directions.js)

### 3.5 Adaptive Career Assessment and Career Match

| Method and URL | Auth | Inputs | Response example | Database operations |
| --- | --- | --- | --- | --- |
| POST `/api/assessment/start` | Optional | Optional `assessment_version` (2 default or 1), `language`, and `life_stage` for v2. | `201 {"assessment_id":"<uuid>","user_id":42,"assessment_version":2,"language":"en","stage":"general","question_phase":"getting_to_know_you","progress":{"answered":0,"target":25},"question":{"id":"<question id>","type":"multiple_choice","options":[{"id":"<option id>","label":"…"}]}}`. Anonymous start adds `access_token` and `token_type`. | Optionally insert guest user, read account hints, insert `assessment_drafts`. |
| POST `/api/assessment/answer` | Identity, owner | `assessment_id`, `question_id`, exactly one of `option_id`, `option_ids`, or `custom_answer`, optional `note`. | `200 {"complete":false,"assessment_id":"<uuid>","question":{…},"progress":{"answered":1,"target":25},…}` or `200 {"complete":true,"result":{"assessment_id":"<uuid>","session_id":7,"trait_scores":{…},"professions":[…],"personalization":{"status":"fallback","reason":"not_configured"}}}`. | Read and claim owned draft, update answers/next question. On final answer read active roles and evidence, consume applicable AI budget, atomically delete draft and insert completed `quiz_sessions`. May create notification. |
| GET `/api/assessment/drafts` | Identity | — | `200 {"drafts":[{"assessment_id":"<uuid>","language":"en","progress":{"answered":4,"target":25},"updated_at":"2026-11-30T10:00:00Z"}]}` | Read latest 20 owned drafts. |
| GET `/api/assessment/history` | Identity | Optional positive integer `before` (session ID). | `200 {"assessments":[{"assessment_id":"<uuid>","session_id":7,"professions":[…]}],"next_before":null}` | Read up to 20 owner results from `quiz_sessions`. Older rows may have null UUIDs and fewer result fields. |
| GET `/api/assessment/:id` | Identity, owner | Assessment UUID. | `200 {"complete":false,"assessment_id":"<uuid>","question":{…},…}` or `200 {"complete":true,"result":{"session_id":7,…}}` | Read owner draft or completed result, in that order. |
| POST `/api/assessment/evaluate` | Optional | `{"answers":[…],"language":"en"}`. 15–18 distinct legacy bank question answers. | `201 {"assessment_id":"<uuid>","session_id":7,"trait_scores":{…},"directions":[…],"specializations":[…],"professions":[…]}`. Anonymous calls add a guest token. | Validate answers, load active roles, optionally create guest, enrich and insert completed session directly. |
| GET `/api/career-match` | Identity | — | `200 {"assessment_session_id":7,"refreshed_at":null,"professions":[…],"academic_directions":[…],"skill_gaps":{…},"skills":[…],"challenge_practice":{"scope":"practice_activity","history":[]}}` | Read latest completed session, current skill inventory, practice summary, and related academic directions. Zero AI attempts. |
| POST `/api/career-match/refresh` | Account | Optional `language`, optional `resume_context` with saved resume UUID and explicit consent. | `200 {"assessment_session_id":7,"refreshed_at":"2026-11-30T10:00:00Z","professions":[…],"personalization":{"status":"ai","provider":"openrouter"},…}`. May include `resume_guidance`. | Read assessment, active catalog, profile, skills, practice and consented résumé. Recompute rankings, attempt enrichment, and conditionally update latest-match snapshot. |

The six aliases below use the corresponding assessment operations above, with identical authentication, inputs, responses and database operations.

| Alias | Same operation |
| --- | --- |
| POST `/api/quiz/start` | POST `/api/assessment/start` |
| POST `/api/quiz/answer` | POST `/api/assessment/answer` |
| POST `/api/quiz/evaluate` | POST `/api/assessment/evaluate` |
| GET `/api/quiz/drafts` | GET `/api/assessment/drafts` |
| GET `/api/quiz/history` | GET `/api/assessment/history` |
| GET `/api/quiz/:id` | GET `/api/assessment/:id` |

**How the adaptive test works.** The default v2 selects 25 questions from English/Simplified Chinese banks. Five groups of five use the phase keys `getting_to_know_you`, `thinking`, `strengths`, `values`, and `next_steps`. The sequence has seven scenarios, six multiple-choice questions, five yes/no/unsure questions, four preference scales, and three open-ended questions. The first scenario is question 11. The server enforces eligible question types, chooses a life-stage scenario and uses coverage, repeated signals, profile hints, and uncertainty to vary later questions. `life_stage` can be `school`, `university`, `graduate`, `working`, or `career_changer`. It can also be inferred from recognized profile statuses. Earlier saved v2 drafts retain their original selection rules. V2 makes its optional AI call at final enrichment. Explicit v1 targets 18 answers and can try AI to prepare four clarification questions starting after answer 14, with bank substitutes when needed.

**Frontend sequence.** The current React screen starts a v2 draft with the active guest or account token and opens `/career-test/:id`, which loads the question from the server. An anonymous API caller must store the guest token returned by `/start` before submitting. Send the assessment UUID, current `question.id`, and exactly one answer field. Use `option_id` for scenarios, yes/no/unsure, scales, and legacy single-choice questions. Use `option_ids` for v2 multiple choice, respecting `max_selections`. Use `custom_answer` for open-ended questions or where `allows_custom_answer` is true. Text and optional notes are limited to 1,000 characters each. Use the server’s `progress.target`, question type, and stored language on resume. Branch on `complete` and render `result` on the final response. Reload `GET /api/assessment/:id` after a stale answer, lost response, or 409. An otherwise valid answer without a bearer returns 403. The legacy bulk route accepts legacy bank answers and creates a separate completed result. [Career Test](../../frontend/src/pages/CareerTest.jsx) · [Answer mapping](../../frontend/src/components/career-test/assessment/assessmentContract.js)

**How recommendations work.** The server scores bank option weights, trait/category signals and bounded text evidence against active role metadata. It divides multi-select weight across selections, dampens repeated field signals and returns up to three career directions, five specializations, and five professions. `match_percent` is relative to the leading direction or profession, as indicated by `score_basis`. Evidence, skill comparisons and prior practice add context. AI can supply validated explanations and next steps after ranking. A 404 from `GET /api/career-match` means the caller needs a completed assessment. This GET reads the latest saved snapshot and attaches current skills, challenge practice, and academic directions. Refresh recomputes the match from the latest assessment and current catalog without rewriting the original result. A refresh with consented CV evidence can return private prose for that request. The saved snapshot remains CV-independent. [Assessment route](../../backend/src/routes/assessment.js) · [Progression](../../backend/src/services/assessment-progression.js) · [Ranking](../../backend/src/services/assessment.js) · [Career Match service](../../backend/src/services/career-match.js)

### 3.6 My Skills and practical challenges

| Method and URL | Auth | Inputs | Response example | Database operations |
| --- | --- | --- | --- | --- |
| GET `/api/skills` | Account | — | `200 {"skills":[{"id":8,"name":"SQL","key":"sql","self_assessment":{"level":3},"practical_assessment":null,"challenge_practice":null}]}` | Read `user_skills` and add submission summaries by normalized skill. |
| POST `/api/skills` | Account | Required `name`, optional `notes`, `self_assessed_level` integer 1–5 or null. | `201 {"skill":{"id":8,"name":"SQL","key":"sql","self_assessment":{"level":3},"practical_assessment":null}}` | Insert skill. A duplicate normalized key for the owner gives 409. |
| PATCH `/api/skills/:id` | Account | Integer ID and partial `name`, `notes`, `self_assessed_level`. | `200 {"skill":{"id":8,"name":"SQL","self_assessment":{"level":4}}}` | Update owner skill and its self-assessment timestamp as applicable. |
| DELETE `/api/skills/:id` | Account | Integer ID. | 204 | Delete owner skill. |
| POST `/api/skills/compare` | Account | `career_ids` array of 1–5 distinct active integer IDs. Optional `language`, `include_ai` (true by default), `resume_context` (requires `include_ai`). | `200 {"language":"en","careers":[…],"prioritized_gaps":[…],"target_basis":"default_level_3","guidance":{"status":"skipped","recommendations":[…]}}`. May include `resume_guidance`. | Read roles, profile, skills and optional CV. With AI, use attempt ledgers. No skill or comparison record is written. |
| GET `/api/challenges` | Public | Optional `language`, `career_field`, `profession_slug`, `skill`, `difficulty` (`beginner`, `intermediate`, `advanced`). | `200 {"language":"en","challenges":[{"id":"<challenge id>","title":"…","rubric":{"max_points":100,"criteria":[…]}}]}` | Read the bundled catalog and look up the active role if a slug is supplied. Related fallback entries can carry `match_basis`. |
| GET `/api/challenges/:id` | Public | Challenge ID, optional `language`. | `200 {"language":"en","challenge":{…},"execution_guidance":"…","rubric_interpretation":"…"}` | Read bundled catalog. |
| POST `/api/challenges/:id/submissions` | Account | Challenge ID and `{"artifact":"My practice deliverable","language":"en"}`. Artifact is text up to 6,000 characters. | `201 {"submission":{"id":"<uuid>","status":"submitted","evaluation":null}}` | Insert submission and localized rubric snapshot. |
| GET `/api/challenges/submissions/:id` | Account | Submission UUID. | `200 {"submission":{"id":"<uuid>","status":"submitted","evaluation":null}}` | Read owned submission. |
| POST `/api/challenges/submissions/:id/evaluate` | Account | Submission UUID, empty body. | `200 {"submission":{"status":"unavailable","evaluation":{"status":"unavailable","reason":"not_configured","scope":"practice_artifact"}}}` or 200 evaluated / 202 evaluating. | Claim submission, read rubric and artifact, consume AI budget if attempted, save rubric feedback or unavailable state. |
| GET `/api/challenges/progress` | Account | — | `200 {"progress":[{"challenge_id":"<challenge id>","submitted_count":1,"evaluated_count":0,"latest_submission_id":"<uuid>","latest_status":"submitted"}]}` | Aggregate owned submissions by challenge. |

**Skills logic.** Skill keys are Unicode-normalized, case-folded and mapped through selected aliases. Compare the catalog's key skills against inventory. The level-3 target is a planning default. The response distinguishes `missing`, `unrated`, `below_target`, and `meets_target` and identifies practical or self-reported evidence. Practical ratings take precedence when present. AI guidance adds exercises, with deterministic actions available under fallback or `include_ai:false`. Backend service code can record a practical rating. There is no public assessment-session or practical-rating write endpoint. Challenge evaluation is scoped to the submitted artifact and does not award a level. Poll the submission detail after 202 and offer an explicit retry for unavailable feedback. [Skills service](../../backend/src/services/user-skills.js) · [Comparison](../../backend/src/services/skill-comparison.js) · [Challenge routes](../../backend/src/routes/challenges.js) · [Challenge evaluation](../../backend/src/services/practical-challenges.js)

### 3.7 My Roadmap

| Method and URL | Auth | Inputs | Response example | Database operations |
| --- | --- | --- | --- | --- |
| POST `/api/roadmaps` | Account | Optional `career_source`, `profession_slug`, `language`, `weekly_study_minutes` (30–2,400, default 180), and `resume_context`. | `201 {"roadmap":{"id":"<uuid>","profession":{"slug":"software-engineer"},"assessment_session_id":null,"milestones":[…],"study_plan":{"estimated_minutes":285,"estimated_weeks":2},"progress":{"completed_milestones":0,"total_milestones":5,"completed_estimated_minutes":0},"personalization":{"status":"fallback","reason":"not_configured"}}}`. A consented résumé adds `roadmap.resume_guidance` to the creation response. | Read active role, any saved match, profile, skills, practice, and consented résumé. Try the planner and insert roadmap and milestones in one SQL statement. May create inbox item. |
| GET `/api/roadmaps` | Account | Optional `offset`, `status` (`active` default, `archived`, `all`). | `200 {"roadmaps":[],"next_offset":null}` | Join and aggregate owner plans and ordered milestones. |
| GET `/api/roadmaps/:id` | Account | Roadmap UUID. | `200 {"roadmap":{"id":"<uuid>","milestones":[{"id":"<uuid>","position":1,"objective":"…","action":"…","outcome":"…","completed_at":null}]}}` | Read owner plan and milestones. |
| PATCH `/api/roadmaps/:id` | Account | `{"archived":true}` or false. | `200 {"roadmap":{"id":"<uuid>","archived_at":"2026-11-30T10:00:00Z"}}` | Set or clear archive timestamp. Returns a partial record. |
| PATCH `/api/roadmaps/:id/milestones/:milestoneId` | Account | Partial `title`, `action`, `outcome`, `estimated_minutes` (5–2,400), `notes` (text or null), `completed` boolean. | `200 {"roadmap":{"id":"<uuid>","progress":{"completed_milestones":1,"total_milestones":5},…}}` | Update owner milestone and reread full roadmap. Completion can generate a notification. |
| DELETE `/api/roadmaps/:id` | Account | Roadmap UUID. | 204 | Delete owner plan and cascade milestones. |

**Choose source explicitly.** Send `{"career_source":"top_match"}` to use the first result, `{"career_source":"match","profession_slug":"software-engineer"}` for a saved recommendation, or `{"career_source":"catalog","profession_slug":"software-engineer","weekly_study_minutes":180}` for any active role. Omit `profession_slug` for `top_match`. If source is omitted, no slug selects `top_match` and a supplied slug selects `match`. Catalog mode works without assessment history. If history exists, the roadmap can link to the latest assessment even when the target came from the catalog. The target stays the chosen profession. [Roadmap API guide](../../backend/API_INTEGRATION.md#dynamic-my-roadmap-plans)

**Plan generation.** Preparation combines role requirements, self-reported or practical skills, profile goals, weekly time, saved career-test context, prior practice, and eligible catalog entries. The AI planner proposes 5–12 milestones and validates language, distinct tasks, time bounds, skill keys, and selected catalog IDs. A rule-based plan generates five milestones when there is no valid AI output. With an owned, consented résumé, the planner extracts locally recognized skills and activity signals, distinguishes documented use from mentions and gaps, and uses those labels to choose practice focus. The prompt gets bounded derived signals. The stored milestones can reflect that focus. The original CV data and the creation response’s `roadmap.resume_guidance` stay outside the stored roadmap record. Use the ordered array and server-computed progress. [Roadmap service](../../backend/src/services/roadmaps.js) · [Planner](../../backend/src/services/roadmap-plan.js) · [Résumé planning](../../backend/src/services/roadmap-resume.js)

**Presentation and API scope.** At `4a4bc07`, the detail view renders milestone title, action, outcome, and links to resources and challenges. The API also returns read-only `objective`, which may be null for older plans. The current view omits that field. The edit form uses the milestone PATCH fields above. The planner supplies the ordered milestones, and the API has no separate template, calendar, achievements, or manual milestone insertion/reordering endpoints. [Frontend MyRoadmap](../../frontend/src/pages/MyRoadmap.jsx) · [Roadmap routes](../../backend/src/routes/roadmaps.js) · [Milestone migration](../../backend/database/migrations/025_dynamic_roadmap_milestones.sql)

### 3.8 My Resume and Analyze CV

All routes in this subsection require an **Account**. The résumé router accepts JSON up to 512 KiB. The default Express JSON parser elsewhere uses 100 KiB.

| Method and URL | Inputs | Response example | Database operations |
| --- | --- | --- | --- |
| GET `/api/resumes` | Optional `offset`. | `200 {"resumes":[{"id":"<uuid>","title":"Engineering CV","language":"en","file_media_type":null,"draft_progress":{}}],"next_offset":null}` | Read metadata summaries for the owner. |
| POST `/api/resumes` | Required `title`. Optional `language`, `sections`, `contact`, `styling`, `custom_sections`, `draft_progress`. | `201 {"resume":{"id":"<uuid>","title":"Engineering CV","sections":{"skills":[{"name":"SQL"}]},…}}` | Insert structured draft and editor fields. |
| POST `/api/resumes/upload` | Raw PDF or DOCX, up to 5 MiB, with matching `Content-Type`. Optional query `title` and `language`. | `201 {"resume":{"id":"<uuid>","file_media_type":"application/pdf","extracted_text":"…"}, "extraction":{"contact":{},"sections":{},"requires_review":true}}` | Validate/extract text, then store bytes, media type, extracted text and metadata in `resumes`. |
| GET `/api/resumes/:id` | Resume UUID. | `200 {"resume":{"id":"<uuid>","title":"Engineering CV","sections":{…},"contact":{},"styling":{},"custom_sections":[],"draft_progress":{}}}` | Read full owned resume metadata and extracted text. File bytes use the file route. |
| PATCH `/api/resumes/:id` | Resume UUID and a partial structured create payload. | `200 {"resume":{"id":"<uuid>","title":"Updated CV",…}}` | Update metadata, merge keyed sections/contact/styling/draft progress, and replace custom sections when supplied. |
| GET `/api/resumes/:id/file` | Resume UUID. | 200 raw PDF or DOCX attachment with media type. | Read stored original bytes. A structured-only resume gives 404. |
| GET `/api/resumes/:id/extraction` | Resume UUID. | `200 {"extraction":{"contact":{},"sections":{"skills":[{"name":"SQL"}]},"requires_review":true}}` | Read extracted text and derive structured review suggestions. Returns 404 when there is no uploaded text. |
| POST `/api/resumes/:id/analyze` | Resume UUID and `{"consent":true,"target_role":"Data Analyst"}` (`target_role` optional). | `200 {"guidance":{"status":"fallback","reason":"not_configured","suggestions":[…]}}` or AI guidance. | Read owned resume, optionally reserve AI budget. Guidance is request-scoped. |
| POST `/api/resumes/translate` | `{"text":"Built 2 reports.","target_language":"zh-CN","consent":true}`. Text up to 2,400 characters. | `200 {"status":"ai","target_language":"zh-CN","translation":"制作了 2 份报告。","provider":"openrouter"}` or `{"status":"unavailable","target_language":"zh-CN","translation":null,"reason":"not_configured"}`. | Reserve attempt budget when possible. Translation is a preview with no resume update. |
| DELETE `/api/resumes/:id` | Resume UUID. | 204 | Delete resume and cascading linked CV reports. |
| POST `/api/resumes/analyses` | Required `resume_id` plus optional CV settings, `consent`, and `save`. | `200 {"id":null,"resume_id":"<uuid>","created_at":null,"report":{"overall":{"score":null,"status":"unavailable"},…},"save_token":"<signed token>"}` or 201 with persisted report when `save:true`. | Read owned resume and optionally inspect DOCX, use AI budget with consent and evidence. Insert report and optional notification only when requested. |
| POST `/api/resumes/analyses/upload` | Raw PDF or DOCX, up to 5 MiB. CV settings and string `consent=true\|false`, `save=true\|false` in query. | `200 {"id":null,"resume_id":null,"created_at":null,"report":{…},"save_token":"<signed token>"}` or 201 saved report with `resume_id:null`. | Extract in memory and read account locale. Optional budget/report writes. The original upload is transient. |
| POST `/api/resumes/analyses/save` | Exact preview `report`, its `resume_id` (UUID or explicit null) and `save_token`. | `201 {"id":"<uuid>","resume_id":null,"created_at":"2026-11-30T10:00:00Z","report":{…}}` | Verify 30-minute signed preview bound to user, source and report. Insert report, optionally notify. No additional AI call. |
| GET `/api/resumes/analyses` | Optional `offset`. | `200 {"reports":[{"id":"<uuid>","resume_id":null,"overall":{"score":null},"settings":{},"rubric_version":"1.0.0"}],"next_offset":null}` | Read report summaries. |
| GET `/api/resumes/analyses/:reportId` | Report UUID. | `200 {"id":"<uuid>","resume_id":null,"created_at":"2026-11-30T10:00:00Z","report":{…}}` | Read complete owned report. |
| DELETE `/api/resumes/analyses/:reportId` | Report UUID. | 204 | Delete only the owned report. |

**Editor payload.** `sections` supports `skills`, `education`, `work_experience`, `projects`, and `certifications`. Each is an array of up to 25 entries with `name` and optional `organization`, `dates`, and `details`. `contact` allows `full_name`, `email`, `phone`, `location`, and HTTPS `website`. `styling` allows `template`, `font_family`, six-digit hex `accent_color`, and integer `font_size` (8–24). Null contact or styling values clear individual keys on PATCH. `custom_sections` takes at most ten `{title,content}` objects. `draft_progress` accepts `current_step` and `completed_steps`. Each supplied section array replaces that section. Omitted fields keep their previous values. An upload returns review suggestions, which the frontend can confirm and save using PATCH. Send file bytes directly, using `application/pdf` or `application/vnd.openxmlformats-officedocument.wordprocessingml.document`. For download, use a bearer-authenticated Blob request. PDF and DOCX export of frontend-designed documents is a frontend workflow. The backend file route serves previously uploaded originals.

**Scored CV settings.** Optional fields are `language`, `target_job_title`, `industry`, `specialization`, `career_level`, and uppercase two-letter `target_country`. Career levels are `student`, `fresh_graduate`, `entry_level`, `mid_level`, `senior_level`, and `executive`. The `consent` and `save` flags default to false. Rubric 1.0.0 weights ATS checks (25%), content (20%), structure (15%), skills (15%), impact (15%), and language (10%). The report includes scores and availability per category and criterion, evidence, section feedback, limitations, issues and recommendations. Rule-based checks are available without consent. Semantic checks require consent and validated AI evidence. Show `partial`, `unavailable` and null scores as such. PDF extraction covers up to 30 pages and needs a text layer. DOCX inspection can provide layout observations. Market-specific scoring and OCR have no implemented backend workflow. Suggestions or revision templates are inputs for user review. There is no backend auto-apply.

**Translation and optional cross-feature use.** Translation accepts `en`, `zh-CN`, `pt`, `ja`, `ko`, `ru`, `de`, `fr`, `nl`, `es`, `ar`, `hi`, `tk`, `uz`, and `ky`. It validates numeric-token preservation and returns a null translation on failure. Keep the source and allow the user to review the preview. For Career Match refresh, Skills compare, roadmap creation, interview evaluation, opportunity analysis and Assistant messages, send `"resume_context":{"resume_id":"<owned uuid>","consent":true}` only when the user selects a saved resume and explicitly consents for that request. The Assistant separately persists the generated reply in the conversation. [Resume routes](../../backend/src/routes/resumes.js) · [Editor validation](../../backend/src/services/resume-editor.js) · [Scored analysis routes](../../backend/src/routes/cv-analysis.js) · [Rubric](../../backend/src/services/cv-analysis-rubric.js) · [Frontend CV repository](../../frontend/src/services/cvRepository.js)

### 3.9 Learning Hub and personal library

| Method and URL | Auth | Inputs | Response example | Database operations |
| --- | --- | --- | --- | --- |
| GET `/api/learning/resources` | Public | Optional `language`, `career_field`, `skill`, `profession_slug`. A supplied field must match the selected role. | `200 {"language":"en","resources":[{"id":"<resource id>","title":"…","provider":"…","languageEditions":[…],"access":{…}}]}` | Read bundled resource data with an optional active career lookup to choose the field and rank skills. |
| GET `/api/learning/progress` | Account | Optional `language`, `status` (`all`, `bookmarked`, `completed`, `scheduled`). | `200 {"language":"en","progress":[{"resource_id":"<resource id>","bookmarked_at":"2026-11-30T10:00:00Z","completed_at":null,"remind_at":null,"resource":{…}}]}` | Join owner progress and locale, attach localized catalog records. |
| PATCH `/api/learning/progress/:resourceId` | Account | Any of `bookmarked`, `completed` booleans, `remind_at` future UTC ISO timestamp or null. | `200 {"progress":{"resource_id":"<resource id>","bookmarked_at":"2026-11-30T10:00:00Z","completed_at":null,"remind_at":null}}` | Upsert progress. Completing a resource clears its reminder. Setting one on a completed record can return 409. |
| GET `/api/learning/notebooks` | Account | Optional `offset`. | `200 {"notebooks":[],"next_offset":null}` | List owned `learning_notebooks`. |
| POST `/api/learning/notebooks` | Account | `{"title":"Interview notes"}`. | `201 {"item":{"id":"<uuid>","title":"Interview notes"}}` | Insert notebook. |
| GET `/api/learning/notebooks/:id` | Account | Notebook UUID. | `200 {"item":{"id":"<uuid>","title":"Interview notes"}}` | Read owner notebook. |
| PATCH `/api/learning/notebooks/:id` | Account | Notebook UUID plus `title`. | `200 {"item":{"id":"<uuid>","title":"Practice notes"}}` | Update owner notebook. |
| DELETE `/api/learning/notebooks/:id` | Account | Notebook UUID. | 204 | Delete notebook and set its notes' notebook IDs to null. |
| GET `/api/learning/notes` | Account | Optional `offset`, `notebook_id` UUID or `unfiled`. | `200 {"notes":[],"next_offset":null}` | List filtered owner `learning_notes`. |
| POST `/api/learning/notes` | Account | Required `title` and `content` (up to 12,000 characters). Optional nullable `notebook_id`, `resource_id`. | `201 {"item":{"id":"<uuid>","title":"SQL recap","content":"Practice joins","notebook_id":null}}` | Validate referenced resource and owner notebook, insert note. |
| GET `/api/learning/notes/:id` | Account | Note UUID. | `200 {"item":{"id":"<uuid>","title":"SQL recap","content":"Practice joins"}}` | Read owner note. |
| PATCH `/api/learning/notes/:id` | Account | Note UUID plus partial note fields. | `200 {"item":{"id":"<uuid>","notebook_id":null,…}}` | Update owner note. A null value clears the selected notebook or resource. |
| DELETE `/api/learning/notes/:id` | Account | Note UUID. | 204 | Delete owner note. |
| GET `/api/learning/certificates` | Account | Optional `offset`. | `200 {"certificates":[],"next_offset":null}` | List owner `learning_certificates`. |
| POST `/api/learning/certificates` | Account | Required `title` and `issuer`. Optional nullable `earned_on` (YYYY-MM-DD), `resource_id`, HTTPS `credential_url`. | `201 {"item":{"id":"<uuid>","title":"SQL course","issuer":"Example Learning","verification":"self_reported"}}` | Insert certificate metadata. |
| GET `/api/learning/certificates/:id` | Account | Certificate UUID. | `200 {"item":{"id":"<uuid>","verification":"self_reported",…}}` | Read owner certificate. |
| PATCH `/api/learning/certificates/:id` | Account | Certificate UUID plus partial certificate fields. | `200 {"item":{"id":"<uuid>","earned_on":"2026-11-30","verification":"self_reported",…}}` | Update owner certificate. |
| DELETE `/api/learning/certificates/:id` | Account | Certificate UUID. | 204 | Delete owner certificate. |

Resources are curated provider links with locale-specific descriptions, available language editions, access, prerequisites and geography metadata. Use the edition URL and language when opening the provider. Saving completion and certificate metadata is self-reported. There is no course enrollment, certificate issuance/verification, or certificate file upload. The inbox first-page request produces due learning reminders when opted in. Use the practical challenge endpoints for exercises and their evaluation. [Learning routes](../../backend/src/routes/learning.js) · [Personal library routes](../../backend/src/routes/learning-library.js) · [Resource catalog](../../backend/database/learning-hub-resources.json)

### 3.10 Job Finder, internships, and organization discovery

| Method and URL | Auth | Inputs | Response example | Database operations |
| --- | --- | --- | --- | --- |
| GET `/api/jobs/search` | Public | Optional `q` or `profession_slug` (exclusive), `location`, `kind` (`job`, `internship`), `language`, `cursor`. | `200 {"availability":"available","language":"en","vacancies":[{"provider":"adzuna","external_id":"123","url":"https://example.test/jobs/123","title":"Engineer","employer":null,"location":null,"kind":"job"}],"next_cursor":null}`. Without configuration returns `availability:"not_configured"` with an empty array. | Look up the active role if supplied and call the vacancy provider. No stored vacancies. |
| GET `/api/jobs/organizations` | Public | Required `q` (up to 120 characters), optional `language`. | `200 {"availability":"available","language":"en","organizations":[{"id":"https://ror.org/<id>","provider":"ror","name":"Example University","types":["education"],"location":null,"country":null}]}` or `not_configured` with an empty list. | Call ROR provider. No feature SQL. |
| POST `/api/jobs/saved` | Account | Required HTTPS `url`, `title`. Optional `employer`, `location`, `notes`. | `201 {"job":{"id":"<uuid>","title":"Engineer","status":"saved","applied_on":null}}` | Insert link and initial history event. The same owner/URL gives 409. |
| GET `/api/jobs/saved` | Account | Optional `status`, `offset`. | `200 {"jobs":[],"next_offset":null}` | List owner applications with status filter. |
| GET `/api/jobs/saved/:id` | Account | Saved job UUID. | `200 {"job":{"id":"<uuid>","status":"saved","history":[{"status":"saved","created_at":"2026-11-30T10:00:00Z"}]}}` | Read saved job and ordered events. |
| PATCH `/api/jobs/saved/:id` | Account | Partial `status`, `notes`, `applied_on` (YYYY-MM-DD or null). | `200 {"job":{"id":"<uuid>","status":"applied","applied_on":"2026-11-30"}}` | Lock and update job. Append an event for a status change. May notify. |
| DELETE `/api/jobs/saved/:id` | Account | Saved job UUID. | 204 | Delete job and history. |
| POST `/api/jobs/analyze` | Account | Required pasted `description` (up to 10,000 characters). Also provide either `saved_job_id` or `title` with optional HTTPS `url`. Optional `profession_slug`, `language`, `resume_context`. | `200 {"language":"en","opportunity":{"saved_job_id":null,"title":"Engineer","url":null},"matched_skills":[],"skills_to_verify":[],"resume_evidence_used":false,"recommendations":[…],"personalization":{"status":"fallback","reason":"not_configured"}}` | Read selected saved record, profile/assessment, skills, optional role/CV. Reserve AI budget if a provider attempt can run. Analysis is request-scoped. |

Application statuses are `saved`, `applied`, `interviewing`, `offer`, `rejected`, and `withdrawn`. Preserve provider attribution and link to the actual posting. Treat an available empty search, an unconfigured provider, and upstream HTTP 503 as distinct UI states. Adzuna is the implemented vacancy adapter. The internship flag filters provider queries/results using internship keywords and titles within the configured market. ROR covers research organizations, universities and related institutions. Organization results are directory records. Opportunity analysis matches posted requirements against recorded skills, optional CV claims, and user goals, and uses rule-based or AI-selected actions. The pasted description is required even for a saved job. The mounted routes provide no URL scraping, application submission, employer messaging, or user networking. [Jobs routes](../../backend/src/routes/jobs.js) · [External adapters](../../backend/src/services/opportunity-providers.js) · [Opportunity analysis](../../backend/src/services/opportunity-analysis.js)

### 3.11 Interview Simulator

All operations require an **Account**. The session UUID is `:id`. Every mutation or detail response wraps a session in `{"session": …}` except deletion.

| Method and URL | Inputs | Response example | Database operations |
| --- | --- | --- | --- |
| POST `/api/interviews` | `profession_slug` and `difficulty`. Optional `language`, `mode`, and `custom_questions` when mode is `custom`. | `201 {"session":{"id":"<uuid>","mode":"mixed","status":"in_progress","processing":false,"progress":{"answered":0,"total":6},"current_question":{"id":"<question id>","type":"technical","text":"…"},"transcript":[],"evaluation":null}}` | Read active role and locale, select bank/custom rounds, insert session. |
| GET `/api/interviews` | Optional `offset`. | `200 {"sessions":[],"next_offset":null}` | List owner session summaries. |
| GET `/api/interviews/analytics` | — | `200 {"totals":{"sessions":0,"scored":0,"average_percent":null},"by_mode":{},"recent_scores":[]}` | Aggregate counts and available AI scores from owner sessions. |
| GET `/api/interviews/:id` | Session UUID. | `200 {"session":{"id":"<uuid>","current_question":{…},"transcript":[…],"evaluation":null}}` | Read owned transcript and state. |
| POST `/api/interviews/:id/answers` | Current `question_id`, `answer` (1–1,500 characters). | `200 {"session":{"processing":false,"current_question":{"type":"follow_up","id":"<question id>",…},"transcript":[…]}}` | Persist answer with revision control. For a main prompt claim operation, choose AI or bank follow-up, then save it. |
| POST `/api/interviews/:id/skip` | Current `question_id`. | `200 {"session":{"skipped":1,"current_question":{…},…}}` | Set skip flag and advance. Skipping a main question also omits its follow-up. |
| POST `/api/interviews/:id/pause` | Empty. | `200 {"session":{"status":"paused","paused_at":"2026-11-30T10:00:00Z","current_question":null}}` | Set pause timestamp through revision-checked update. |
| POST `/api/interviews/:id/resume` | Empty. | `200 {"session":{"status":"in_progress","paused_at":null,"current_question":{…}}}` | Clear pause and return current question. |
| POST `/api/interviews/:id/complete` | Empty. | `200 {"session":{"status":"completed","ended_early_at":"2026-11-30T10:00:00Z","current_question":null}}` | Clear pause, mark an early end for an unfinished session. Return an already-completed session directly. |
| POST `/api/interviews/:id/evaluate` | After completion, empty body or optional `resume_context`. | `200 {"session":{"status":"completed","evaluation":{"status":"unavailable","reason":"no_answers","scope":"practice_interview"}}}`. A 200 can also return AI rubric results. A 202 can return `processing:true`. | Read/claim session, evaluate answered evidence with AI where available, store result or reason. Existing valid AI evaluation is reused. Optional CV guidance is response-scoped. |
| DELETE `/api/interviews/:id` | Session UUID. | 204 | Delete owned session, transcript and evaluation. Active operation can return 409. |

**Session behavior.** Difficulty is `beginner`, `intermediate`, or `advanced`. Mode is `mixed` (default), `technical`, `behavioral`, or `custom`. The standard modes use three main prompts, normally each with a follow-up. Custom uses one to three user-supplied strings, each up to 500 characters. The localized bank uses role/field data and suitable general fallbacks. Main answers can use one AI attempt to select a grounded follow-up and fall back to a bank question. Transcript and processing state survive refresh. Progress total is planned, while skipped counts only explicit skips. Fetch the session again on conflict or after 202.

**Evaluation.** A completed session with answers can receive criteria, scores and max points, quoted evidence, strengths, `mistakes`, suggestions, and where available `missing_knowledge` and `improved_answers`. The score reflects the answered main prompts and relevant follow-ups. A provider failure yields `evaluation.status:"unavailable"`. Preserve the transcript and allow a later retry. When present, `retry_at` is the database's next daily account reset. A no-answer result has no score. There are no backend audio recording, transcription, video, or scheduling endpoints. [Interview routes](../../backend/src/routes/interviews.js) · [Session service](../../backend/src/services/interviews.js) · [Interview bank](../../backend/src/services/interview-bank.js) · [Evaluation](../../backend/src/services/interview-ai.js)

### 3.12 AI Career Assistant

All operations require an **Account**. Conversation IDs are UUIDs, and turn numbers are positive integers.

| Method and URL | Inputs | Response example | Database operations |
| --- | --- | --- | --- |
| POST `/api/career-assistant/conversations` | Optional `language` and nullable `title` (up to 120 characters). | `201 {"id":"<uuid>","language":"en","revision":0,"title":"Learning plan","pinned_at":null}` | Insert conversation with account locale default. |
| GET `/api/career-assistant/conversations` | Optional `limit` (1–50, default 20) and `offset`. | `200 {"conversations":[],"next_offset":null}` | List owned conversations, pinned first. |
| GET `/api/career-assistant/conversations/:id` | Optional `limit` (1–50, default 20), `before` turn number. | `200 {"conversation":{"id":"<uuid>","revision":1},"turns":[{"turn_number":1,"user_message":"How can I practice?","assistant_message":"…","source":"fallback","reason":"not_configured"}],"next_before":null}` | Read owner conversation and a page of turns, returned in ascending order. |
| PATCH `/api/career-assistant/conversations/:id` | Optional `title` and/or `pinned` boolean. A null title clears it. | `200 {"id":"<uuid>","revision":1,"title":"Learning plan","pinned_at":"2026-11-30T10:00:00Z"}` | Update metadata while keeping the message revision. |
| POST `/api/career-assistant/conversations/:id/messages` | `{"message":"How should I practice SQL?","revision":0,"context":["skills"]}`. Optional `context` and `resume_context`. | `201 {"turn":{"turn_number":1,"user_message":"How should I practice SQL?","assistant_message":"…","source":"ai","provider":"openrouter","reason":null,"context_used":["skills"]},"revision":1}`. A fallback has `source:"fallback"`, null provider, and a reason. | Load last four turns and consented context, claim conversation, attempt AI, then atomically advance revision and insert turn. |
| PUT `/api/career-assistant/conversations/:id/messages/:turnNumber/bookmark` | `{"bookmarked":true}` or false. | `200 {"turn_number":1,"bookmarked_at":"2026-11-30T10:00:00Z"}` | Set or clear owner turn bookmark timestamp. |
| GET `/api/career-assistant/bookmarks` | Optional `limit` (1–50, default 20) and `offset`. | `200 {"bookmarks":[{"conversation_id":"<uuid>","turn_number":1,"assistant_message":"…","bookmarked_at":"2026-11-30T10:00:00Z"}],"next_offset":null}` | Select bookmarked turns joined to owner's conversations. |
| DELETE `/api/career-assistant/conversations/:id` | Conversation UUID. | 204 | Delete owner conversation and cascade turns/bookmarks. |

Use the last server revision for every send. Serialize messages per conversation and reload on 409. The conversation claim expires after two minutes if a worker stops. Optional context allows distinct values from `profile`, `assessment`, `career_match`, `skills`, `roadmap`, and `practice`. Résumé access uses the separately consented object. There is no general search, real-time vacancy lookup, streaming response, or background generation API in this feature. Replies are bounded bilingual plain text with a validated AI or deterministic fallback source. Messages are limited to 2,000 characters. Both halves of each successful exchange are persisted. Earlier AI replies generated with CV context are excluded from follow-on prompts, while the user's prior messages can still be included. [Assistant routes](../../backend/src/routes/career-assistant.js) · [Turn handling](../../backend/src/services/career-assistant.js) · [Context selection](../../backend/src/services/career-assistant-context.js) · [Frontend Assistant client](../../frontend/src/services/assistantService.js)

### 3.13 Support

| Method and URL | Auth | Inputs | Response example | Database operations |
| --- | --- | --- | --- | --- |
| POST `/api/support/tickets` | Account | `subject` (up to 160 chars), `message` (up to 4,000), optional `language`. | `201 {"ticket":{"id":"<uuid>","subject":"Profile question","status":"open","language":"en"}}` | Insert ticket and initial account event. |
| GET `/api/support/tickets` | Account | Optional `status`, `offset`. | `200 {"tickets":[],"next_offset":null}` | Read owner tickets. |
| GET `/api/support/queue` | Staff | Optional `status`, `offset`. | `200 {"tickets":[{"id":"<uuid>","status":"open"}],"next_offset":null}` | Check staff membership and read filtered queue. |
| GET `/api/support/tickets/:id` | Owner or Staff | Ticket UUID. | `200 {"ticket":{"id":"<uuid>","status":"open","history":[{"actor":"account","status":"open","message":null}]}}` | Read permitted ticket and ordered history. |
| PATCH `/api/support/tickets/:id/status` | Staff | Ticket UUID, `status`, optional `message` up to 2,000 chars. | `200 {"ticket":{"id":"<uuid>","status":"resolved"}}` | Check membership, lock/update ticket and append staff event for a status change or supplied note. Trigger creates a support notification. |

Ticket states are `open`, `in_progress`, `resolved`, and `closed`. The queue returns 403 to an ordinary account. Show history by fetching the detail route. Staff membership provisioning is a database/operator workflow. The public application has no ticket attachment, owner reply, staff provisioning, or ticket deletion routes. [Support controller](../../backend/src/routes/support.js) · [Frontend Support](../../frontend/src/pages/Support.jsx)

### 3.14 Frontend page-to-API guide

The paths in the first column are React routes. The API operations use the server origin and the `/api` prefix. Sections 3.1–3.13 give the complete endpoint reference, including limits, status codes, and representative response bodies.

| Frontend page or feature | API calls, inputs, and outputs | Access |
| --- | --- | --- |
| Home, `/signin`, `/signup`, `/password-recovery` | POST `/api/auth/guest`, `/api/auth/login` with email/password, or `/api/auth/register` with account fields. Store `access_token` and `user`. GET `/api/auth/me` restores `{user}`. For recovery, POST to `/api/auth/password-reset/request` with email and to `/api/auth/password-reset/confirm` with email, code, and new password. [§3.2](#32-sign-in-guest-sessions-and-account-security) | Public entry. Include the active guest bearer on registration to promote it. |
| `/dashboard`, inbox, `/profile`, `/settings` | GET `/api/dashboard?language=…` for statistics, progress, recommendations and activity. GET/PATCH `/api/profile` and `/api/settings` return their named objects. Send partial settings fields or raw bytes to PUT `/api/profile/photo`. GET `/api/notifications` and PATCH `/api/notifications/:id/read` manage inbox state. Account forms use the code, password, and deletion operations in §3.2. [§3.3](#33-profile-settings-notifications-and-dashboard) | Account for all these calls. The Dashboard shell also opens for guests. |
| `/career-test/assessment`, `/career-test/profile`, `/career-test/:id` | POST `/api/assessment/start` with `language` and optional `life_stage`, then GET `/api/assessment/:id`. POST `/api/assessment/answer` with the draft and current question IDs and one answer form. Render `question` or `result` based on `complete`. Read `/api/assessment/drafts` and `/api/assessment/history` for the two lists. [§3.5](#35-adaptive-career-assessment-and-career-match) | Guest or account in the UI. The start endpoint can also create a guest identity for an anonymous API caller. |
| `/career-match/my-matches`, `/career-match/explore`, `/career-match/saved` | GET `/api/career-match` for ranked professions, academic directions and gaps. POST `/api/career-match/refresh` with `language` and optional consented CV context. GET `/api/careers?view=picker` for compact records and `/api/careers/:id` for a full record. GET `/api/careers/academic-directions` for study directions. List bookmarks at `/api/careers/saved` and PUT or DELETE by slug. [§3.4](#34-career-catalog-academic-directions-and-bookmarks) · [§3.5](#35-adaptive-career-assessment-and-career-match) | Public catalog API. Guest or account for match reads. Account for refresh and saved careers. |
| `/my-skills/profile` | GET `/api/skills` for `{skills}`. POST and PATCH with `name`, `notes` and `self_assessed_level` to receive `{skill}`. PATCH and DELETE use the integer ID. POST `/api/skills/compare` with numeric `career_ids` and optional `language` and `include_ai` for `careers`, `prioritized_gaps`, and `guidance`. [§3.6](#36-my-skills-and-practical-challenges) | Account. Skill Assessment setup stores its own draft in this browser. |
| `/roadmap`, `/roadmap/:id` | GET `/api/roadmaps?status=all` for saved plans. POST `/api/roadmaps` with `career_source`, `profession_slug` where required, and optional study time and language. Render `roadmap.milestones` and `roadmap.progress`. PATCH the plan to archive or restore, or PATCH `/api/roadmaps/:id/milestones/:milestoneId` with the edited fields or `{completed:true}`. [§3.7](#37-my-roadmap) | Account. Catalog-based plans can start without a completed test. |
| `/resume` | List, create and edit drafts at `/api/resumes` and `/api/resumes/:id`. Upload raw bytes to `/api/resumes/upload` to receive `{resume,extraction}`. Review before PATCH. Use `/api/resumes/analyses` or its `/upload` subroute for a scored preview. Save with the exact preview `report`, `resume_id`, and `save_token` via `/api/resumes/analyses/save`. Translation previews use `/api/resumes/translate` with text, target language, and explicit consent. [§3.8](#38-my-resume-and-analyze-cv) | Account. AI scoring and résumé guidance use their explicit consent fields. |
| `/learning-hub`, `/learning-hub/:challengeId` | GET `/api/learning/resources` with optional profession, field, skill, and language. GET `/api/learning/progress` and PATCH `/api/learning/progress/:resourceId` for bookmarks, completion and reminders. Use the notebook, note, and certificate collections for the personal library. GET `/api/challenges` or `/api/challenges/:id` for practice, POST an `artifact` to `/api/challenges/:id/submissions`, then POST `/api/challenges/submissions/:id/evaluate`. Read submission detail for the evaluation state. [§3.6](#36-my-skills-and-practical-challenges) · [§3.9](#39-learning-hub-and-personal-library) | Public discovery APIs. Account for progress, library, submissions and grading. |
| `/job-finder` | GET `/api/jobs/search` with `q` or `profession_slug` and optional `kind=internship`, location, and cursor. Read `availability`, `vacancies`, and `next_cursor`. GET `/api/jobs/organizations?q=…` for organization records. POST HTTPS posting details to `/api/jobs/saved` and PATCH by UUID for tracking. POST a pasted description and saved job ID or title to `/api/jobs/analyze` for matches and recommendations. [§3.10](#310-job-finder-internships-and-organization-discovery) | Public search APIs. Account for tracking and analysis. |
| `/interview-simulator` and its subpages | POST `/api/interviews` with profession slug, difficulty, mode, and custom prompts if needed. The returned `session` carries the current question and transcript. Send the current `question_id` and answer to the `/answers` action. Use the control routes for skip, pause, resume and complete, then POST the `/evaluate` action. Read session detail when processing or after a conflict. Use `/api/interviews` for history and `/api/interviews/analytics` for progress. [§3.11](#311-interview-simulator) | Account. |
| `/ai-assistant` | Create or list at `/api/career-assistant/conversations`. Load conversation detail and send `{message,revision}` with any selected context to its `/messages` action. Store the returned `turn` and new `revision`. The conversation and bookmark endpoints handle history, rename, pin, delete, and saved replies. [§3.12](#312-ai-career-assistant) | Account. |
| `/support`, `/support/:id`, `/support?staff=1` | Create with `{subject,message,language}` at `/api/support/tickets` and open the returned `ticket.id`. GET detail for history. Staff GET `/api/support/queue` and PATCH `/api/support/tickets/:id/status` with `status` and optional message. [§3.13](#313-support) | Account for own tickets. Staff membership for the queue and updates. |

## 4. AI integration

The frontend calls feature endpoints, and backend services send structured requests through `generateAiJson`. The service selects the provider, applies attempt budgets and timeouts, and validates the response against a feature-specific schema and evidence rules. Repository defaults use OpenRouter’s configured free models. Server adapters also exist for Gemini, Ollama, Ark, and a generic OpenAI-compatible API. Set `AI_PRIMARY_PROVIDER` and, where supported, `AI_SECONDARY_PROVIDER` in the backend. See the environment template for adapter-specific keys and defaults. [Shared AI service](../../backend/src/services/ai-service.js) · [Provider registry](../../backend/src/services/ai-providers.js) · [Backend environment template](../../backend/.env.example)

The v2 assessment adapts from bundled questions and computes its own career rankings. AI can enrich the final result and Career Match refresh. Roadmap, Skills comparison, opportunity analysis, résumé guidance, Assistant replies, and interview follow-ups can return rule-based alternatives. Interviews and practical challenges return an unavailable evaluation when a valid score cannot be produced. In scored CV reports, locally observed criteria can remain available while semantic criteria are unscored. Translation can return `translation:null`. Read each feature’s `status`, `source`, `provider`, and `reason` where supplied, including on successful HTTP responses. Keep saved work visible and use detail reads for in-progress evaluations.

The default registered-account allowance is five outbound attempts per day across AI features. Guest assessments have a separate stage allowance. OpenRouter also has a shared database-backed daily cap of up to 50 attempts across its configured free models. Upstream rate limits, timeouts, or rejected output can lead to fallback before a local cap is reached. The API has no browser quota endpoint. The current review covers wiring and simulated provider behavior. Provider availability, live scoring quality, and live quotas remain unverified. [Account and guest limits](../../backend/src/services/ai-limits.js) · [Provider usage](../../backend/src/services/ai-usage.js) · [Provider tests](../../backend/test/openrouter.test.js)

## 5. Integration status and scope

### Implemented workflows

The current React pages call the backend for the workflows below. Section 6 gives the verification scope for these source-backed integrations.

- **Authorization, account, and profile.** Password login, guest creation and new-account promotion, session restoration, account and owner access checks, staff permissions, profile editing, private photo controls, settings, inbox, and account Dashboard data. [Backend authorization](../../backend/src/services/auth.js) · [Session provider](../../frontend/src/session/SessionProvider.jsx) · [User context](../../frontend/src/context/UserContext.jsx) · [Dashboard](../../frontend/src/pages/Dashboard.jsx)
- **Career exploration.** Interactive v2 progression, resuming drafts, completed results, latest Career Match and account refresh, career bookmarks and academic direction search. [Career Test](../../frontend/src/pages/CareerTest.jsx) · [Career Match](../../frontend/src/pages/CareerMatch.jsx) · [Career library](../../frontend/src/components/career-match/CareerLibrary.jsx)
- **My Roadmap.** Create from the latest top match, another saved match, or any active catalog role. Save and reopen plans with ordered milestones, edit or complete milestones, and archive, restore, or delete plans. The planner supports explicit résumé consent and has a rule-based generation path. [Roadmap API](#37-my-roadmap) · [Roadmap page](../../frontend/src/pages/MyRoadmap.jsx)
- **Skills and learning.** Self-reported skills inventory and gap comparison, course discovery, progress records, notebooks, notes, self-reported certificates, and practical challenge submissions. [Skills profile](../../frontend/src/pages/MySkillProfile.jsx) · [Learning Hub](../../frontend/src/pages/LearningHub.jsx) · [Personal library](../../frontend/src/components/learning-hub/PersonalLibrary.jsx)
- **Résumés and practice.** Supported structured draft fields, file upload and extraction review, original file download, scored CV preview and report saving, interview setup, bank and custom questions, transcript, pause/resume, early completion, history, and analytics. [CV repository](../../frontend/src/services/cvRepository.js) · [Scored CV analysis](../../frontend/src/components/cv-builder/ScoredCVAnalysis.jsx) · [Interview Simulator](../../frontend/src/pages/InterviewSimulator.jsx)
- **Opportunities, Assistant, and Support.** Manual application tracking with status history, request-scoped opportunity analysis, Assistant conversations and bookmarks, and both owner ticket and staff queue flows. [Job Finder](../../frontend/src/pages/JobFinder.jsx) · [Opportunity tools](../../frontend/src/components/opportunity-hub/OpportunityTools.jsx) · [Assistant client](../../frontend/src/services/assistantService.js) · [Support page](../../frontend/src/pages/Support.jsx)

### Optional external provider configuration

| Capability | Configuration and expected behavior |
| --- | --- |
| Email verification, email change, recovery, and email notifications | The UI and backend are wired. Real delivery depends on Resend and a verified sender. Notification email requires a verified opted-in recipient and the scheduled delivery command. Password recovery can show an accepted response before delivery is confirmed. [Account routes](../../backend/src/routes/account.js) · [Delivery guide](../LOCAL_INTEGRATION.md#resend-transactional-email) |
| Vacancy and organization search | The UI handles provider results, empty results, and unconfigured providers. Live vacancy and internship coverage depends on the configured Adzuna market and plan. ROR covers research and educational organizations and needs its own configuration. Manual job tracking works independently of both. [Job Finder](../../frontend/src/pages/JobFinder.jsx) · [Provider adapters](../../backend/src/services/opportunity-providers.js) |
| AI enrichment, evaluations, and translation | Frontend actions and provider/fallback contracts exist. Availability depends on configured provider access, quotas, and response validation. [AI configuration and behavior](#4-ai-integration) |

### Current integration boundaries

- **Google and Apple sign-in.** The frontend buttons are disabled and the backend has no OAuth routes. [Sign-in page](../../frontend/src/pages/SignIn.jsx) · [Local integration guide](../LOCAL_INTEGRATION.md#google-and-apple-sign-in)
- **Existing-account guest transfer and public profile display.** The backend exposes `POST /api/auth/transfer` and the public profile and photo reads. The current sign-in flow never calls transfer. The React router has no public profile viewer. [Auth routes](../../backend/src/routes/auth.js) · [Sign-in page](../../frontend/src/pages/SignIn.jsx) · [React routes](../../frontend/src/App.jsx)
- **Standalone Skill Assessment.** Setup drafts are browser-local and the setup screen links to Learning Hub practice. The API has no standalone assessment session or practical rating write endpoint. Challenge feedback is scoped to the submitted artifact and leaves the user’s skill level unchanged. Frontend skill categories have no corresponding server field. [Skill Assessment setup](../../frontend/src/pages/SkillAssessmentSetup.jsx) · [Draft storage](../../frontend/src/services/assessmentDraftRepository.js) · [Skill routes](../../backend/src/routes/skills.js) · [Skill collection mapping](../../frontend/src/components/my-skills/profile/useSkillCollection.js)
- **CV editor fidelity.** The supported server fields sync with the saved résumé. Other design and international-format details live in browser storage and may be lost when switching devices or when another revision supersedes the browser copy. Generated PDF and DOCX exports run in the browser. [CV repository](../../frontend/src/services/cvRepository.js)
- **Learning, jobs, and interview scope.** Learning completion and certificates are self-reported. Job applications happen on external posting sites. The backend has no workflows for employer messaging, networking, interview audio/video, transcription, or scheduling. [Learning library](../../backend/src/routes/learning-library.js) · [Jobs](../../backend/src/routes/jobs.js) · [Interviews](../../backend/src/routes/interviews.js)

### Compatibility notes

- **Assessment history only displays the first page.** The backend returns `next_before` for older results, but the current Career Test page displays the first 20. Pre-migration results can have a null assessment UUID and fewer analysis fields. The UI links those rows to the latest Career Match. [Assessment route](../../backend/src/routes/assessment.js) · [Career Test](../../frontend/src/pages/CareerTest.jsx)
- **Cross-origin throttle header.** Account 429s carry `Retry-After`. Default CORS leaves it unavailable to JavaScript on the separate Vite origin, and `ApiError` carries the status and message only. The frontend can display a throttle message using this contract. A countdown based on the header needs server exposure and client handling. [Express setup](../../backend/src/app.js) · [API client](../../frontend/src/lib/api.js)
- **Reminder timing and job alerts.** Fetching the first inbox page materializes opted-in due learning reminders and platform announcements. The email command delivers already-queued messages. The job-alert preference reports status changes in the user’s saved applications. [Settings and inbox](../../backend/src/services/settings.js) · [Notification triggers](../../backend/database/migrations/023_notification_workflows.sql) · [Email delivery command](../../backend/scripts/deliver-notifications.js)
- **Older interview results.** Scored interviews created before improved example answers were stored can omit them. Render the field when present. [Interview report](../../frontend/src/components/interview-simulator/results/InterviewReport.jsx)

### Verification in progress

The live AI task covers provider availability, output quality, and quota behavior. Live Resend, Adzuna, and ROR checks depend on the receiving environment. The frontend handoff lists browser smoke checks for this baseline. Section 6 records the verification already completed and the scope of the focused PostgreSQL run. [Live AI integration](#4-ai-integration) · [Frontend browser checks](FRONTEND_DEVELOPER_HANDOFF.md#implemented-workflows-and-browser-checks)

## 6. Testing, setup, and operational checks

### 6.1 Verification performed for this report

- Ran `DOTENV_CONFIG_PATH=/dev/null npm test -- --test-reporter=tap` from `backend` with Node.js 26.8.1. TAP reported **78 passed, 0 failed, 19 skipped**. Two passing entries are smoke-script entry points that printed opt-in instructions. The tests used stubbed or injected dependencies for external services.
- Ran `npm test` from `frontend` with Node.js 26.8.1. It reported **22 passed, 0 failed**. The tests cover bearer and binary requests, error handling, token persistence, assessment payloads, profile mapping, Assistant revision and consent, and résumé persistence mapping.
- Ran a focused authorization and Roadmap suite with `RUN_SKILLS_POSTGRES_TEST=1`, a disposable PostgreSQL database initialized through migration 025, and simulated AI. It reported **7 passed, 0 failed, 0 skipped**, including three PostgreSQL integration tests. Coverage included guest promotion, account access, session revocation, owner-only Roadmap progress, catalog plans without an assessment, variable milestone counts, and consented résumé personalization. [Authorization tests](../../backend/test/auth.test.js) · [Account tests](../../backend/test/account-postgres.test.js) · [Roadmap tests](../../backend/test/roadmaps-postgres.test.js) · [Résumé personalization tests](../../backend/test/roadmap-resume-postgres.test.js)
- Compared HTTP methods and paths across the mounted Express routers, generated OpenAPI, and this report’s endpoint tables. All three listed the same **129 application operations**. Swagger UI and its JSON document are additional documentation routes.
- Matched the frontend guide to React Router and feature call sites. Counted **39 source-defined PostgreSQL tables**, including the migration ledger. The focused run exercised three of the 19 PostgreSQL tests skipped by the default suite. The other 16, browser end-to-end flows on this baseline, and live provider calls were outside the recorded runs.

### 6.2 Existing test coverage

| Evidence | Endpoints and behaviors covered |
| --- | --- |
| Executed HTTP tests with an injected or stubbed database | `GET /api/health`, career list, filters and numeric detail, guest creation, registration/promotion, password login, transfer, private profile read/patch, assessment start/answer, and legacy bulk `POST /api/quiz/evaluate`. Tests include validation, hidden inactive roles, invalid auth, old schema errors and deterministic scoring. [Health](../../backend/test/health.test.js) · [Careers](../../backend/test/careers.test.js) · [Auth](../../backend/test/auth.test.js) · [Assessment](../../backend/test/assessment.test.js) |
| Executed service and provider tests | Bilingual structured progression and old draft compatibility, custom input validation, legacy clarification fallback, interview banks/modes, skills comparison, CV evidence and weights, translation and quota reservation, Adzuna/ROR normalization, Assistant OpenAPI checks, and provider fallback/retry/caching/timeouts. External adapter responses were simulated. [Progression](../../backend/test/assessment-progression.test.js) · [AI reliability](../../backend/test/assessment-ai.test.js) · [Gemini](../../backend/test/gemini.test.js) · [CV analysis](../../backend/test/cv-analysis.test.js) · [Translation](../../backend/test/resume-translation.test.js) · [Opportunity providers](../../backend/test/opportunity-providers.test.js) |
| Opt-in PostgreSQL integration tests | Exercise account settings and codes, photos/privacy/session revocation, assessment draft/history recovery, dashboard, skills/challenges, persisted match and catalog, roadmaps and CV-derived milestone focus, resume upload/analysis, interviews and migration 018 compatibility, Assistant history and shared limits, bookmarks and library, opportunity and support tracking, and notification creation/delivery paths. Database usage tests cover Ark spend and OpenRouter's shared limit. Run with `RUN_SKILLS_POSTGRES_TEST=1` and a disposable migrated/seeded database. [PostgreSQL test suite](../../backend/test) |
| Separate provider smoke scripts | `RUN_OPENROUTER_LIVE_TEST=1 npm run test:openrouter-live` and `RUN_ARK_LIVE_TEST=1 npm run test:ark-live` make opt-in requests and can consume quota or spend. Both require appropriate server credentials and migrated usage tables. [Backend scripts](../../backend/scripts) |
| Earlier browser integration notes | The notes reference the older backend contract at `f516241` and describe a browser run with disposable accounts and fallback AI. Use this report’s endpoint tables and the frontend handoff for the `4a4bc07` baseline. [Historical frontend notes](PAGE_INTEGRATION.md) · [Current frontend handoff](FRONTEND_DEVELOPER_HANDOFF.md) |

### 6.3 Start the backend locally

Use Node.js **22.12 or later** for both packages on the Node 22+ line supported by the project. The frontend’s locked Vite release requires at least 22.12 on that line. Use PostgreSQL **15 or later** for the column-specific `ON DELETE SET NULL` in migration 021. Raw CV upload requires `python3` on PATH and Poppler's `pdftotext` for PDFs. The DOCX parser uses Python's standard library. Photo upload requires ImageMagick 7's `magick` executable. The local API defaults to port 3000.

For a fresh local database, run the following from the repository root after setting up a local PostgreSQL role with access to the intended database. Use the existing database's upgrade procedure for an initialized environment.

```sh
createdb career_compass
psql -d career_compass -v ON_ERROR_STOP=1 -f backend/database/schema.sql
psql -d career_compass -v ON_ERROR_STOP=1 -f backend/database/seed.sql
psql -d career_compass -v ON_ERROR_STOP=1 -f backend/database/seed-expansion.sql
cd backend
npm ci
```

Set `DATABASE_URL` and a private, random `AUTH_TOKEN_SECRET` of at least 32 bytes via the backend environment or an ignored `backend/.env` based on `backend/.env.example`. Adjust `PORT` when needed. Keep all provider credentials on the server.

```sh
npm run migrate
npm start
```

Use `npm run dev` for backend watch mode. Check `GET /api/health` for the process and `GET /api/careers?view=picker` for database connectivity and seeded roles. Open `http://localhost:3000/api-docs` to explore schemas. The following requests check catalog search and create a catalog-based plan with an account token.

```sh
curl 'http://localhost:3000/api/careers?view=picker&q=software'
curl -X POST 'http://localhost:3000/api/roadmaps' \
  -H 'Authorization: Bearer <account-access-token>' \
  -H 'Content-Type: application/json' \
  --data '{"career_source":"catalog","profession_slug":"software-engineer","weekly_study_minutes":180}'
```

| Optional capability | Server setup |
| --- | --- |
| AI | Configure the intended adapter in section 4. Without one, deterministic or unavailable responses remain available according to the feature. |
| Account and notification email | Set `ACCOUNT_EMAIL_PROVIDER=resend`, `ACCOUNT_EMAIL_FROM`, and `RESEND_API_KEY`, with a verified sender domain. Run `npm run notifications:deliver` periodically for queued email. The command handles up to 20 delivery claims per invocation by default, with up to three attempts and a five-minute retry delay. |
| Vacancy search | Set `VACANCY_PROVIDER=adzuna`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, and `ADZUNA_COUNTRY` to a supported market, for example `gb` or `us`. |
| Organization search | Set `ORGANIZATION_PROVIDER=ror`. |

### 6.4 Start the frontend locally

From the repository root in a second terminal, install and start the Vite frontend with the API origin.

```sh
cd frontend
npm ci
VITE_API_BASE_URL=http://localhost:3000 npm run dev
```

Open the Vite URL, normally `http://localhost:5173`. If the API uses a different port, set the matching origin before starting or building Vite. For a production build, run `npm run build` with the target API origin and configure the static host to serve the frontend entry page on direct visits to React Router paths such as `/career-test/:id`. `VITE_API_BASE_URL` is public build configuration. Keep database, token-signing, mail and provider credentials in the backend environment.

Setup sources are the [repository README](../../README.md), [local integration guide](../LOCAL_INTEGRATION.md), [backend environment template](../../backend/.env.example), [backend package scripts](../../backend/package.json), [frontend README](../../frontend/README.md), and [frontend environment template](../../frontend/.env.example).
