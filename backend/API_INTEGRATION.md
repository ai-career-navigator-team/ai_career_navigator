# Frontend API integration

Use the operation schemas at `/api-docs/openapi.json`. In development, `/api-docs` exposes the same contract in Swagger UI. Unless a route is public or explicitly accepts a guest, send the registered account's `Authorization: Bearer <access_token>` header.

| Module | Backend operations | Integration state |
| --- | --- | --- |
| Authentication | `POST /api/auth/{guest,register,login,transfer}`, `GET /api/auth/me`, email verification and change, password reset and change, `DELETE /api/auth/account` | Guest registration keeps the original user ID. Transfer moves completed assessments to an existing account. Change and reset invalidate existing sessions. Account mail requires the configured email service. Sign-out clears the client token. |
| Profile and Settings | `GET/PATCH /api/profile`, `GET/PUT/DELETE /api/profile/photo`, `GET /api/profile/public/{username}` and its `/photo`, `GET/PATCH /api/settings`, `GET /api/notifications`, `PATCH /api/notifications/{id}/read` | PostgreSQL stores account preferences, profiles, photos and notification state. Photo uploads require ImageMagick 7. In-app delivery covers assessment, roadmap, CV analysis, support, saved application changes, scheduled learning reminders and operator-published announcements. Verified accounts can opt in to notification email. |
| Dashboard | `GET /api/dashboard` | Returns account statistics, current assessment and roadmap progress, saved career recommendations, and up to 10 recent events. |
| Career catalog | `GET /api/careers`, `GET /api/careers/{id}` | Public. List returns an array, detail returns a role object. Use `view=picker` for a compact list and `q` for literal search in both languages. Use stable category keys for filtering and `market_pulse.translations["zh-CN"]` for full-record display. |
| Career Test | `POST /api/assessment/{start,answer,evaluate}` and `GET /api/assessment/drafts`, `GET /api/assessment/history` and `GET /api/assessment/{id}`. The same operations are available under `/api/quiz`. | PostgreSQL stores drafts and completed results. Owners can resume on any server instance. |
| My Skills | `GET/POST /api/skills`, `PATCH/DELETE /api/skills/{id}`, `POST /api/skills/compare` | The structured inventory persists independently of the profile's legacy skills list. A trusted backend workflow can record practical ratings. Challenge completion itself does not award a proficiency rating. |
| AI Career Match | `GET /api/career-match`, `POST /api/career-match/refresh` | The authenticated owner can read the latest completed assessment, including a guest. Refresh requires an account. GET uses stored results and current skill gaps with zero AI attempts. |
| My Roadmap | `GET/POST /api/roadmaps`, `GET/PATCH/DELETE /api/roadmaps/{id}`, `PATCH /api/roadmaps/{id}/milestones/{milestoneId}` | Archiving preserves milestones. Deletion removes the roadmap and milestones. |
| My Resume | `GET/POST /api/resumes`, `POST /api/resumes/upload`, `GET/PATCH/DELETE /api/resumes/{id}`, `GET /api/resumes/{id}/{file,extraction}`, `POST /api/resumes/{id}/analyze` | PostgreSQL saves editor fields, draft progress, and original files. Upload accepts a raw PDF or DOCX up to 5 MiB and returns local extraction suggestions. Analysis guidance is request-scoped. |
| Analyze CV | `GET/POST /api/resumes/analyses`, `POST /api/resumes/analyses/{upload,save}`, `GET/DELETE /api/resumes/analyses/{reportId}` | Evaluate an uploaded or saved CV and optionally save an account-owned report. |
| Learning Hub | `GET /api/learning/resources`, `GET /api/learning/progress`, `PATCH /api/learning/progress/{resourceId}`, plus challenge discovery and submission APIs | Catalog discovery is public and accepts `profession_slug`. Accounts can save resource bookmarks and report completion. |
| Interview Simulator | `GET/POST /api/interviews`, `GET/DELETE /api/interviews/{id}`, `POST /api/interviews/{id}/{answers,pause,resume,skip,complete,evaluate}`, `GET /api/interviews/analytics` | Sessions, answers, pause state and evaluations persist. Evaluation can return 202 with the current session. Poll the session while processing. |
| Job and Internship Finder | `GET /api/jobs/search`, `GET/POST /api/jobs/saved`, `GET/PATCH/DELETE /api/jobs/saved/{id}` | Accounts can track jobs by URL, application date, status, and notes. Vacancy search accepts a server-configured provider. |
| AI Assistant | `GET/POST /api/career-assistant/conversations`, `GET/PATCH/DELETE /api/career-assistant/conversations/{id}`, `POST /api/career-assistant/conversations/{id}/messages`, `PUT /api/career-assistant/conversations/{id}/messages/{turnNumber}/bookmark`, `GET /api/career-assistant/bookmarks` | Conversations, titles, pins, and response bookmarks persist. |
| Support | `GET/POST /api/support/tickets`, `GET /api/support/tickets/{id}`, `GET /api/support/queue`, `PATCH /api/support/tickets/{id}/status` | Accounts can submit and track their tickets. Authorized staff can review the queue and record status updates. |

Successful response shapes vary by operation. Catalog lists can return a bare array. Account data is wrapped as `user`, `profile` or `settings` according to the route. Paginated list responses use named arrays with `next_offset` or `next_before`. A 204 response has no body. Photo and original résumé downloads are binary. The shared error response is `{ "error": "English message" }`. Translate errors in the client using HTTP status and operation context. Handle `Retry-After` on rate-limited operations.

Use `en` and `zh-CN` for APIs with a language option. Assessment questions, recommendations, interviews, Assistant replies and supported catalog text use localized content. Resource display language and the provider's learning language are independent. Identifiers, field names, and catalog filter values stay stable across locales.

## Career Test and Career Match

New interactive assessments default to version 2 and return `assessment_version: 2` and `progress.target: 25`. The session includes seven scenarios, six multiple-choice questions, five Yes/No/Unsure questions, four preference scales and three open-ended questions. The optional `life_stage` accepts `school`, `university`, `graduate`, `working` or `career_changer`. Each response specifies the next question type. Send `option_id` for one choice or `option_ids` with up to three distinct choices on a multiple-choice question. Send `custom_answer` where `allows_custom_answer` is true. Open-ended questions have an empty options array and require text. Existing drafts retain their original target. Clients that only implement the legacy format can start with `assessment_version: 1`. Bulk `/evaluate` retains the legacy contract.

New version 2 sessions also return `question_phase` on start, answer and resume responses. Each phase covers five positions.

| Questions | `question_phase` | Focus |
| --- | --- | --- |
| 1–5 | `getting_to_know_you` | Personality, hobbies, curiosity, and self-described strengths |
| 6–10 | `thinking` | Learning, creativity, analysis, communication, and problem-solving |
| 11–15 | `strengths` | A life-stage scenario and follow-up scenarios informed by earlier answers |
| 16–20 | `values` | Motivation, independence, teamwork, and preferred environments |
| 21–25 | `next_steps` | Competing interests, uncertainty, and low-commitment exploration |

The server enforces the format and eligible question pool at each position. The first five prompts use a reviewed allowlist and the first scenario is question 11. The selector weighs repeated signals from different answers more heavily than a single answer and balances relevant follow-ups with uncovered topics. Registered users' interests and goals provide a small preference. Explicit `life_stage` takes precedence over recognized profile status. Without either, question 11 uses a general scenario. Question 25 can clarify an uncertain or mixed response. Existing drafts keep their original question set and response fields. The change uses the existing draft JSON and requires no database migration.

Multi-select answers divide their scoring weight across selections. New everyday prompts use a bounded keyword match for text answers and pass the original answer to final enrichment. Keyword matches indicate topics, and the scoring does not infer a trait or aptitude from them. All active careers are ranked. For version 2, tag overlap is normalized by tag count and repeated field signals contribute with diminishing weight. Display `match_percent` and `score_basis` as relative ranking scores.

Profession `analysis` can include assessment evidence, recorded skill sources, catalog gaps, difficulties and a practice step. Validated AI guidance adds `ai_explanation` and `ai_analysis` with cited evidence, a difficulty and a next step. The adaptive question flow uses no provider calls until completion. Refresh can include a consented résumé in the same enrichment operation using `resume_context: {resume_id, consent: true}`. CV context and any resulting AI prose appear only in that response. The saved snapshot contains the CV-independent analysis. The response also retains the existing rule-based `resume_guidance`. Provider failure leaves the rule-based ranking and evidence available.

## Interview Simulator

Apply migration `018_interview_modes_and_controls.sql` before deploying the updated API. Existing sessions retain their transcript and evaluation and appear as `mixed`. Start an interview with an active `profession_slug`, `difficulty` of `beginner`, `intermediate` or `advanced`, and optional `language` and `mode`. Omit `mode` for mixed practice and `language` to use the account preference. For careers without a dedicated bank entry, an available localized specialization supplies a practice prompt. Technical selects technical and problem-solving questions. Behavioral selects behavioral and situational questions. A sparse bank is supplemented with localized questions marked `general`. In custom mode send `custom_questions` with one to three prompts of at most 500 characters each in the desired language. The API uses those prompts as supplied and localizes follow-ups and feedback.

Send `question_id` and `answer` to `/answers` or just `question_id` to `/skip`. Skipping a main prompt omits its dependent follow-up and counts as one skip. Skipping a follow-up keeps the main answer. `progress.total` is the planned prompt count. `paused_at` records an active pause and `ended_early_at` records early completion. `/pause`, `/resume` and `/complete` accept an empty body. Read `current_question` after resuming. Active AI work can yield a 409 for conflicting changes. DELETE returns 204 and removes the session, transcript and evaluation from history and analytics.

Request `POST /api/interviews/{id}/evaluate` after normal or early completion. The maximum score covers the rubric for the answered main questions, with evidence drawn from those answers and any answered follow-ups. With explicit résumé consent, evaluation can also return résumé guidance for an answered session.

When `evaluation.status` is `unavailable`, keep the saved transcript and use the same endpoint and session ID for a retry. If the endpoint returns 202, poll `GET /api/interviews/{id}` until processing ends. For `daily_limit`, `evaluation.retry_at` can report the earliest account allowance reset in the database time zone. Other AI features share this allowance. Each optional AI follow-up tries at most once. It uses a bank follow-up with reason `interview_feedback_reserved` when the last two account attempts must be left for feedback. Empty transcripts return `no_answers`.

Render strengths, weaknesses and suggestions from `evaluation.strengths`, `evaluation.mistakes`, and `evaluation.suggestions`. Criterion-level feedback and verbatim supporting excerpts are keyed by question in `evaluation.criteria`. If the answer omits or misstates an important concept, the evaluation can include `missing_knowledge` both per criterion and as a summary list. New successful evaluations include `evaluation.improved_answers`, with one `{question_id, example}` per answered main question. Show these as practice examples. Earlier evaluations can omit this field. Successful evaluations are saved and returned on subsequent requests without another provider call.

`GET /api/interviews/analytics` returns `totals` and `by_mode` with session, status, early completion, answer, skip and scored counts, plus `average_percent`. The average uses each available score as a percentage and is null before any evaluations succeed. `recent_scores` returns up to 20 evaluations, with answer coverage and the early-completion flag for interpreting partial scores. Modes appear in `by_mode` once they have sessions.

## Personal progress contracts

- **Career Test.** Send the owner token, including a guest token, to list or resume drafts. `GET /api/assessment/drafts` lists the 20 most recently updated drafts. `GET /api/assessment/{id}` returns the current question or the completed result. After a 409 or a lost response, reload this route before retrying an answer. A process failure during scoring may leave an answer claim active for up to two minutes. `GET /api/assessment/history?before=<session_id>` returns up to 20 completed results in descending session ID order. Pass `next_before` to load another page. Results created before migration 015 can have a null `assessment_id` and only the available saved fields. Drafts created in memory before 015 cannot be recovered. Guest registration preserves drafts. Guest transfer to an existing account continues to move completed assessments only.
- **Dashboard.** `GET /api/dashboard?language=zh-CN` returns `statistics`, `progress`, `recommendations`, and `recent_activity`. Omit the locale to use the account preference. The recommendation section shows up to three saved professions in the assessment's language. Active roadmap and draft progress can be null. Recent activity is derived from existing records and is limited to 10 events. These reads make zero AI requests.
- **AI Assistant.** Create with an optional `title` or patch `{"title":"学习规划","pinned":true}` on the conversation. A null title clears it. Pinned conversations appear first. Metadata changes preserve the message revision. PUT `{"bookmarked":true}` on a turn's bookmark route to save its assistant response and use false to clear it. The bookmark list supports `limit` and `offset`. Deleting a conversation also removes its bookmarks.
- **My Roadmap.** PATCH `{"archived":true}` on the roadmap or send false to restore it. The patch returns `{ "roadmap": { "id": "...", "archived_at": "..." } }` with a null timestamp for active plans. Lists default to active and accept `status=archived` or `status=all`. Archived plans remain readable by ID and are excluded from the dashboard's active progress. DELETE returns 204 and permanently removes the plan and its milestones.
- **Learning Hub.** PATCH `{"bookmarked":true,"completed":true}` on a catalog resource's progress route. Send either field independently and use false to clear it. GET returns `{ language, progress }` and accepts `status=all|bookmarked|completed` and `language=en|zh-CN`. It defaults to the account locale. Completion is self-reported and does not award a credential.

## Dynamic My Roadmap plans

Apply `025_dynamic_roadmap_milestones.sql` with `npm run migrate` from `backend` before starting the new server. The migration increases the supported milestone positions to 1–12 and adds nullable `objective`. Existing rows, completion timestamps, notes and archives are unchanged.

`POST /api/roadmaps` keeps its existing request and response envelope. AI selects 5–12 ordered milestones based on the selected profession, latest Career Test and Career Match signals, profile goals, saved skills, practice history, and weekly study time. Each milestone includes a learning `objective`, practical `action`, measurable completion `outcome`, `skill_keys`, and `estimated_minutes`. Linked `resources` and `challenges` are validated catalog entries; either array may be empty. Legacy milestones have `objective: null`. Milestone editing still uses the existing PATCH fields, including `action` and `outcome`. The frontend already loops over `milestones` and renders the practical task, outcome, and progress; it can display the optional objective separately later.

Use `career_source: "top_match"` without a slug to select the first Career Match result, `"match"` with a slug from those results, or `"catalog"` with any active slug from `GET /api/careers?view=picker`. Catalog mode works without a completed Career Test. It still uses any available assessment signals as background, and the selected profession always controls the target. If no completed assessment is available, the returned `assessment_session_id` is null. Omitting `career_source` preserves the previous behavior: a supplied slug selects a match, and no slug selects the top match.

Explicit `resume_context: {resume_id, consent: true}` allows the roadmap planner to analyze an owned résumé locally. It uses recognized skills and activities in saved fields and extracted PDF or DOCX text. The AI planner receives catalog skill keys, claim classifications and predefined activity labels. It does not receive the résumé text, title, identifiers, or contact values. The API saves the plan and planning labels, and skips the response cache for résumé-informed requests. The existing request-scoped `resume_guidance` is generated by rules without a second provider call. For résumé-informed plans, each of up to three leading focus skills must be assigned a distinct milestone that names it in the title or action. The backend adds a localized objective reflecting the focus. `prioritized_skills` includes optional `focus`, `resume_evidence` (listed or described use), and `transferable_experience`. Existing levels and evidence fields still describe My Skills records. A missing record signals unavailable evidence or a planning gap, not a hiring requirement. The rule-based fallback uses the same focus data. Simple bilingual matching can miss synonyms, proficiency nuances and text absent from scanned documents. Without a usable AI response, the API saves five rule-based milestones and returns `personalization.status: "fallback"` and its reason. The operation retains the shared provider and account quotas with up to two attempts. Longer responses get roadmap-specific default timeouts of 45 seconds per attempt and 65 seconds per task; explicit `AI_ATTEMPT_TIMEOUT_MS` and `AI_TASK_TIMEOUT_MS` still apply.

## Résumé editor and personalization

Use the existing create and patch routes with `contact` (`full_name`, `email`, `phone`, `location`, `website`), `styling` (`template`, `font_family`, `accent_color`, `font_size`), `custom_sections` (an ordered array of `{title, content}`), and `draft_progress` (`current_step` and `completed_steps`). PATCH merges individual contact, styling, and progress fields. Null clears a contact or styling field. Sending an empty custom section array clears the list. Résumé list responses include draft progress.

`POST /api/resumes/upload` and `GET /api/resumes/{id}/extraction` return `extraction: {contact, sections, requires_review}`. The local parser recognizes common English and Simplified Chinese headings and labeled contact fields in the document text layer. Review the suggestions and PATCH the accepted fields. The original file and text remain available to the owner. PDF extraction uses Poppler. Scanned pages require a text layer.

Completed Career Test results feed Career Match, which combines the saved ranking with current skill gaps and practice. My Roadmap uses the selected match, the current active catalog entry, and current skills. Historical plans remain readable when a role is retired. Skills comparison, Career Match refresh, Roadmap creation, Interview evaluation, and Assistant turns accept `resume_context: {resume_id, consent: true}` when résumé guidance is wanted. Direct résumé analysis requires `consent: true`. The service checks ownership and uses bounded excerpts, including custom sections. It excludes structured contact fields from evidence and redacts common contact patterns and exact saved contact values in excerpts. Résumé claims do not change saved skill ratings or deterministic career scores.

Assistant title and bookmark operations use separate metadata from the message revision. Each reply can use the selected account context and up to four previous exchanges. Replies generated with résumé context are omitted from later prompts. Other prior replies can contain information provided in earlier turns. After a 409 or an interrupted request, reload conversation history and use the returned revision before sending again.

## Analyze CV

Send a registered account bearer token. Set `consent: true` to allow the shared AI service to evaluate bounded, redacted excerpts. Otherwise the service runs local checks. The existing `POST /api/resumes/{id}/analyze` continues to return request-scoped résumé guidance.

| Operation | Input and response |
| --- | --- |
| `POST /api/resumes/analyses` | Send `resume_id` and optional settings as JSON. A saved CV with an original file uses that file's extracted text. A CV created in the builder uses its structured sections. |
| `POST /api/resumes/analyses/upload` | Send a raw PDF or DOCX body up to 5 MiB with its document media type. Pass settings as query parameters. The upload is used for analysis without creating a My Resume entry. |
| `POST /api/resumes/analyses/save` | Send `resume_id`, `report`, and `save_token` unchanged from the preview. The token is bound to the account and expires in 30 minutes. Saving a preview uses zero AI requests. |
| `GET /api/resumes/analyses?offset=0` | List summaries with `next_offset` pagination. |
| `GET /api/resumes/analyses/{reportId}` and `DELETE /api/resumes/analyses/{reportId}` | Read or delete an owned report. Deleting its source My Resume record also deletes linked reports. |

The analysis endpoints return HTTP 200 with a preview and `save_token` by default. Pass `save: true` with the initial request for HTTP 201 and immediate persistence. A saved report can generate an in-app notification when `notification_settings.cv_analysis_completed` is enabled.

Optional settings are `language` (`en` or `zh-CN`), `target_job_title`, `industry`, `specialization`, `career_level`, and `target_country`. Career levels are `student`, `fresh_graduate`, `entry_level`, `mid_level`, `senior_level`, and `executive`. The backend accepts the client's industry and specialization labels and an uppercase two-letter country code. The canonical CV Builder catalogs were unavailable in this checkout. The report locale defaults to the saved CV's language or the uploader's account preference. AI evaluates grammar in the language of the excerpts.

The backend applies versioned rubric `1.0.0`. Category weights are ATS compatibility 25%, content quality 20%, structure and formatting 15%, skills and keywords 15%, professional impact 15%, and grammar and language 10%. Each criterion identifies `rule_based` or `ai` as its source and declares `scored`, `not_applicable`, or `unavailable`. The report includes original weights and scored coverage. A partial category score describes its observed criteria. Genuine exclusions are redistributed. A whole unavailable applicable category leaves the overall score null. The display classification uses the rounded overall score. Recommendations can include a redacted excerpt and a labeled template with placeholders for verified facts.

ATS checks cover text extractability, recognized section labels, common contact patterns, and accepted file formats. For DOCX, the parser also checks main-body tables, text boxes, drawings, and multi-column markup. The result is an estimate based on those observations. PDF analysis uses the text layer from up to the first 30 pages. Visual reading order for PDF, visual consistency, page length, and local recruiting conventions remain unscored when they cannot be verified. The rubric and classification thresholds have yet to be empirically calibrated.

## Support and applications

Support requests accept `subject`, `message` and optional `language`, which defaults to the account preference. Ticket states are `open`, `in_progress`, `resolved` and `closed`. The detail route returns an ordered history. The queue and status update routes require membership in `support_staff`, which a database administrator provisions. A status update can include an account-visible message. The service stores tickets in PostgreSQL and exposes them through the queue.

Save an HTTPS vacancy URL with a title and optional employer, location and notes. The same account can save a normalized URL once. Update application status, notes and `applied_on` through PATCH. States are `saved`, `applied`, `interviewing`, `offer`, `rejected` and `withdrawn`. The detail route returns state changes in order. DELETE removes the saved job and its history. Both list routes use `status` and `offset` filters with `next_offset` pagination.

Vacancy search takes either `q` or `profession_slug`, plus `location`, `kind=job|internship`, `language` and an optional provider cursor. Set `createApp(database, { vacancyProvider })` with a server-side adapter exposing `id` and `search({keyword, location, kind, language, cursor, limit, signal})`. The adapter returns `{items, next_cursor}` with stable external IDs, source URLs, titles and vacancy kinds. A valid configured feed returns `availability: "available"` even for zero results. An unconfigured server returns `availability: "not_configured"` and an empty list. Provider failures return HTTP 503. The service sends only search filters to the adapter. Saved jobs are manual tracking records, and the service does not submit applications.

## Shared career discovery

The public careers list returns all active roles in ID order. The compact picker returns `id`, `slug`, `title`, `title_zh`, `category`, and `category_zh`. Clients keep the slug or numeric ID when switching languages. Learning discovery uses the selected profession’s field and prioritizes existing resources that share skills. Challenges prefer curated profession links and otherwise identify related practice through `match_basis: shared_skill|career_field`. These links point to existing resources and practice tasks. The Jobs API passes the localized profession title to the configured provider.

## Database migration compatibility

Start with `database/schema.sql`, then apply `database/seed.sql` and `database/seed-expansion.sql` for a new database. From `backend`, run `npm run migrate` against both fresh databases and databases previously used by `frontend-integration`.

The older branch's `010_career_assistant.sql` and the backend's `008_career_assistant.sql` create the same tables and index. The backend migration tolerates the existing objects, so an upgrade keeps saved turns and applies `011_career_assistant_turn_claim.sql` and subsequent migrations. A database may retain both filenames in `schema_migrations`. `010_configurable_guest_ai_budget.sql` is a separate migration. The backend runs pending migrations and records their filenames in one transaction under a PostgreSQL advisory lock.

Migration `015_personal_progress.sql` adds draft and learning progress tables, optional result snapshots for existing assessment history, and optional title, pin, bookmark and archive fields. It preserves existing rows.

Migration `016_resume_editor_support_jobs.sql` adds résumé editor columns with empty defaults, ticket and status history tables, staff membership, and saved-job and application history tables. Existing résumé files, text, sections, and IDs are preserved.

Migration `017_cv_analysis_reports.sql` adds owned CV analysis reports and extends the accepted in-app notification kinds. It preserves existing resumes, analysis guidance, and notification rows.

Migrations `019_career_catalog_expansion.sql` and `020_mainstream_career_roles.sql` add 60 and 31 bilingual roles to the seeded catalog, preserving existing slugs and IDs. A database with 019 already applied advances from 310 to 341 active roles, including Software Engineer. For an existing database, take a backup and run `npm run migrate` from `backend` with the intended `DATABASE_URL`. Historical assessment, interview, and roadmap snapshots keep their saved content.

Run `RUN_SKILLS_POSTGRES_TEST=1 npm test` on a disposable, migrated and seeded PostgreSQL database to include ownership, persistence, concurrency and localization coverage. Configure `DOTENV_CONFIG_PATH=/dev/null` and an explicit `DATABASE_URL` to target the disposable database.


## Saved careers, learning records, and academic directions

- `GET /api/careers/saved?offset=0` returns `{saved_careers, next_offset}`. Use `PUT /api/careers/saved/{slug}` to save an active role and `DELETE` on the same path to remove it. PUT returns the original save timestamp on retries. The list keeps retired roles visible so owners can remove them. Dashboard statistics include `saved_careers`, `learning_notebooks`, and `learning_certificates`.
- Registered accounts can list and create records at `/api/learning/notebooks`, `/api/learning/notes`, and `/api/learning/certificates`. Use `GET/PATCH/DELETE` on `/{id}`. Lists return 20 records with `next_offset`, and single-record operations return `{item}` except DELETE, which returns 204. Notebooks have a title. Notes have a title, content, an optional owned `notebook_id`, and an optional `resource_id`. Filter notes with `notebook_id=unfiled` or a notebook UUID. Deleting a notebook keeps its notes and moves them to Unfiled. Certificates require a title and issuer and may have `earned_on`, `resource_id`, and a HTTPS `credential_url`. All certificates are self-reported records. The service does not issue or verify credentials.
- Continue using the existing learning progress endpoints for bookmarks and completion. PATCH can also set `remind_at` to a future UTC ISO timestamp or null to cancel it. GET accepts `status=scheduled`. Marking a resource complete clears its reminder.
- Public `GET /api/careers/academic-directions` accepts `q`, `profession_slug`, and `language=en|zh-CN`. Results describe fields of study and link to active careers. `GET /api/career-match` and refresh also return up to five `academic_directions`. `match_basis` distinguishes a linked profession from a broader career-field match. The academic catalog is independent of the 341-profession catalog and does not represent university-specific admissions, degree offerings, or accreditation.

## Opportunity analysis and external search

- Registered accounts can `POST /api/jobs/analyze` with a pasted `description` and either an owned `saved_job_id` or `title` with optional `url`. Optional `profession_slug` uses the catalog, and optional `resume_context: {resume_id, consent: true}` includes bounded excerpts after the ownership check. The response separates recorded skill evidence, skills to verify, career goals, and localized recommendations. At most one AI attempt selects validated actions and evidence IDs. The deterministic fallback returns these same categories when AI is unavailable. The API does not fetch the submitted URL or persist the response.
- Set `VACANCY_PROVIDER=adzuna`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, and `ADZUNA_COUNTRY` to connect the official Adzuna feed to `GET /api/jobs/search`. Internships are classified from listing titles. Provider coverage depends on the configured market and agreement. Results link to the source listing.
- `GET /api/jobs/organizations?q=...` returns public research and educational organization records when `ORGANIZATION_PROVIDER=ror`. ROR is a research-organization registry and its records have limited coverage outside research and education. Missing provider configuration returns `availability=not_configured`. An upstream failure returns HTTP 503. Search providers receive search terms and location filters only.

## Notifications and email

Saved application status changes honor `job_alerts`. Support replies and status changes create a notification for the ticket owner. Due learning reminders and bilingual rows in `platform_announcements` appear on the next first-page inbox request if the matching preference is enabled. Authorized database operators publish announcements by inserting `message_en`, `message_zh`, and an optional future `published_at`.

To enable transactional email, configure `ACCOUNT_EMAIL_PROVIDER=resend`, a verified `ACCOUNT_EMAIL_FROM`, and `RESEND_API_KEY`. Email verification, email changes, and recovery use the existing one-time code endpoints. For verified accounts with `email_notifications` enabled, new notifications also queue generic email notices. Run `npm run notifications:deliver` periodically to send pending notices. The worker checks current consent and the verified destination, uses a provider idempotency key, and retries at most three times with five minutes between attempts.

Migrations 021–024 add the personal library, academic directions, notification workflows, and email delivery queue. Back up the target database and run `npm run migrate` from `backend`. These migrations add no professions and preserve existing data. The frontend at `07e68b0` still presents several of these workflows as previews. The endpoint contracts above and in OpenAPI are ready for frontend wiring.


## Résumé translation and consent controls

`POST /api/resumes/translate` is authenticated and accepts `{text, target_language, consent: true}`. Text is an explicitly submitted excerpt of up to 2,400 characters. The endpoint uses one attempt from the existing shared AI quota and retains one account attempt for a final result. It returns `{status: "ai", target_language, translation, provider}` or `{status: "unavailable", target_language, translation: null, reason}`. The server validates output structure and preservation of numeric tokens. Translation is request-scoped and does not update a résumé or cache the excerpt. The frontend maps the Simplified Chinese document locale to `zh-CN`.

Career Match refresh, Skills comparison with `include_ai: true`, Roadmap creation, and Interview evaluation accept `resume_context: {resume_id, consent: true}`. They return `resume_guidance` in the response containing the relevant result, roadmap, or interview. Resume guidance does not persist with those records. The integration prompts for consent on each request. See [local configuration](../docs/LOCAL_INTEGRATION.md) for external services.

### My Skills workspaces

Run `npm run migrate` in `backend/` before starting this version. Migration
`026_skill_workspaces.sql` adds nullable skill categories, assessment attempts,
and development plans. Existing inventory and ratings keep their IDs and values.

All routes require a signed-in, non-guest user's bearer token.

| Method and route | Request and result |
| --- | --- |
| `POST /api/skills/:id/assessments` | Send `type` (`knowledge`, `practical`, `scenario`, `mixed`), `difficulty` (`Adaptive`, `Beginner`, `Intermediate`, `Advanced`, `Expert`), `count` (3, 5, 8), and `language` (`en` or `zh-CN`). Returns `{ attempt }`. Every attempt includes written practical work. |
| `GET /api/skills/assessments` | Returns `{ attempts }` with the 100 most recent attempts, including incomplete drafts. |
| `GET /api/skills/assessments/:attemptId` | Returns `{ attempt }` with questions, saved answers and evaluation when available. |
| `PATCH /api/skills/assessments/:attemptId` | Save ordered `{ answers }`. Empty strings are permitted for unanswered draft items. |
| `POST /api/skills/assessments/:attemptId/submit` | Evaluate ordered `{ answers }`. Every answer is required. Completed attempts return the saved result on repeat submission. |
| `GET /api/skills/:id/development?language=en` | Returns `{ plan, resources }`. Resources are existing Learning Hub records matched to the skill, and `plan` can be null. |
| `POST /api/skills/:id/development` | Send `{ language }` to generate and save objectives, exercises and completion criteria for this skill. |
| `PATCH /api/skills/:id/development` | Send `{ language, step, done }` with a zero-based step and a Boolean status. Returns the saved plan and resources. |

Skill create and update accept a nullable `category`. Valid values are
`technical`, `soft`, `digital`, `language`, `management`, `creative` and `other`.
Removing a skill also removes its new attempts and development progress.
Development plans and their progress are stored per skill and language.

Evaluation uses rubric scores of 0–4 and requires a verbatim answer excerpt
for positive scores. The assessed proficiency uses practical items and is capped
by the selected difficulty. The app keeps the self-rating separately. A result
with no positive practical evidence does not record a new proficiency.
AI assessment and plan generation use the shared quota. A 429 indicates
account quota exhaustion. An unavailable or invalid provider result returns
503 and supplies no synthetic score or plan. Saved drafts remain available.
