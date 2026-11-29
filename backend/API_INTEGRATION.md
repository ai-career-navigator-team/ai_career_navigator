# Frontend API integration

Use the operation schemas at `/api-docs/openapi.json`. In development, `/api-docs` exposes the same contract in Swagger UI. Unless a route is public or explicitly accepts a guest, send the registered account's `Authorization: Bearer <access_token>` header.

| Module | Backend operations | Integration state |
| --- | --- | --- |
| Authentication | `POST /api/auth/{guest,register,login,transfer}`, `GET /api/auth/me`, email verification and change, password reset and change, `DELETE /api/auth/account` | Guest registration keeps the original user ID. Transfer moves completed assessments to an existing account. Change and reset invalidate existing sessions. Account mail requires the configured email service. Sign-out clears the client token. |
| Profile and Settings | `GET/PATCH /api/profile`, `GET/PUT/DELETE /api/profile/photo`, `GET /api/profile/public/{username}` and its `/photo`, `GET/PATCH /api/settings`, `GET /api/notifications`, `PATCH /api/notifications/{id}/read` | PostgreSQL stores account preferences, profiles, photos and notification state. Photo uploads require ImageMagick 7. In-app delivery covers assessment and roadmap events. Job alerts, learning reminders, platform updates and optional notification email are preferences only. |
| Dashboard | `GET /api/dashboard` | Returns account statistics, current assessment and roadmap progress, saved career recommendations, and up to 10 recent events. |
| Career catalog | `GET /api/careers`, `GET /api/careers/{id}` | Public. List returns an array, detail returns a role object. Match filters against original catalog labels. Use `market_pulse.translations["zh-CN"]` for display after applying `seed-expansion.sql`. |
| Career Test | `POST /api/assessment/{start,answer,evaluate}` and `GET /api/assessment/drafts`, `GET /api/assessment/history` and `GET /api/assessment/{id}`. The same operations are available under `/api/quiz`. | PostgreSQL stores drafts and completed results. Owners can resume on any server instance. |
| My Skills | `GET/POST /api/skills`, `PATCH/DELETE /api/skills/{id}`, `POST /api/skills/compare` | The structured inventory persists independently of the profile's legacy skills list. A trusted backend workflow can record practical ratings. Challenge completion itself does not award a proficiency rating. |
| AI Career Match | `GET /api/career-match`, `POST /api/career-match/refresh` | The authenticated owner can read the latest completed assessment, including a guest. Refresh requires an account. GET uses stored results and current skill gaps with zero AI attempts. |
| My Roadmap | `GET/POST /api/roadmaps`, `GET/PATCH/DELETE /api/roadmaps/{id}`, `PATCH /api/roadmaps/{id}/milestones/{milestoneId}` | Archiving preserves milestones. Deletion removes the roadmap and milestones. |
| My Resume | `GET/POST /api/resumes`, `POST /api/resumes/upload`, `GET/PATCH/DELETE /api/resumes/{id}`, `GET /api/resumes/{id}/{file,extraction}`, `POST /api/resumes/{id}/analyze` | PostgreSQL saves editor fields, draft progress, and original files. Upload accepts a raw PDF or DOCX up to 5 MiB and returns local extraction suggestions. Analysis guidance is request-scoped. |
| Analyze CV | `GET/POST /api/resumes/analyses`, `POST /api/resumes/analyses/{upload,save}`, `GET/DELETE /api/resumes/analyses/{reportId}` | Evaluate an uploaded or saved CV and optionally save an account-owned report. |
| Learning Hub | `GET /api/learning/resources`, `GET /api/learning/progress`, `PATCH /api/learning/progress/{resourceId}`, plus challenge discovery and submission APIs | Catalog discovery is public. Accounts can save resource bookmarks and report completion. |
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
| 1–5 | `getting_to_know_you` | Free time, everyday interests and curiosity |
| 6–10 | `thinking` | How the person approaches problems and learns |
| 11–15 | `strengths` | Contributions they feel ready to try and activities to explore |
| 16–20 | `values` | Motivation, values and working preferences |
| 21–25 | `next_steps` | Clarification and low-commitment experiments |

The server selects prompts locally from 130 bilingual questions. It uses answers, unexplored topics and a small preference for topics from the registered user's interests and goals. Explicit `life_stage` takes precedence over recognized profile status. Otherwise selection works without a life stage. Late clarifications can ask when a preference changes across situations after an uncertain or mixed response. Existing drafts keep their original question set and response fields. The change uses the existing draft JSON and requires no database migration.

Multi-select answers divide their scoring weight across selections. New everyday prompts use a bounded keyword match for text answers and pass the original answer to final enrichment. Keyword matches indicate topics, and the scoring does not infer a trait or aptitude from them. All active careers are ranked. For version 2, tag overlap is normalized by tag count and repeated field signals contribute with diminishing weight. Display `match_percent` and `score_basis` as relative ranking scores.

Profession `analysis` can include assessment evidence, recorded skill sources, catalog gaps, difficulties and a practice step. Validated AI guidance adds `ai_explanation` and `ai_analysis` with cited evidence, a difficulty and a next step. The adaptive question flow uses no provider calls until completion. Refresh can include a consented résumé in the same enrichment operation using `resume_context: {resume_id, consent: true}`. CV context and any resulting AI prose appear only in that response. The saved snapshot contains the CV-independent analysis. The response also retains the existing rule-based `resume_guidance`. Provider failure leaves the rule-based ranking and evidence available.

## Interview Simulator

Apply migration `018_interview_modes_and_controls.sql` before deploying the updated API. Existing sessions retain their transcript and evaluation and appear as `mixed`. Start an interview with an active `profession_slug`, `difficulty` of `beginner`, `intermediate` or `advanced`, and optional `language` and `mode`. Omit `mode` for mixed practice. Technical selects technical and problem-solving questions. Behavioral selects behavioral and situational questions. A sparse bank is supplemented with localized questions marked `general`. In custom mode send `custom_questions` with one to three prompts of at most 500 characters each in the desired language. The API uses those prompts as supplied and localizes follow-ups and feedback.

Send `question_id` and `answer` to `/answers` or just `question_id` to `/skip`. Skipping a main prompt omits its dependent follow-up and counts as one skip. Skipping a follow-up keeps the main answer. `progress.total` is the planned prompt count. `paused_at` records an active pause and `ended_early_at` records early completion. `/pause`, `/resume` and `/complete` accept an empty body. Read `current_question` after resuming. Active AI work can yield a 409 for conflicting changes. DELETE returns 204 and removes the session, transcript and evaluation from history and analytics.

Request `POST /api/interviews/{id}/evaluate` after normal or early completion. The maximum score covers the rubric for the answered main questions, with evidence drawn from those answers and any answered follow-ups. With explicit résumé consent, evaluation can also return résumé guidance for an answered session.

When `evaluation.status` is `unavailable`, keep the saved transcript and use the same endpoint and session ID for a retry. If the endpoint returns 202, poll `GET /api/interviews/{id}` until processing ends. For `daily_limit`, `evaluation.retry_at` can report the earliest account allowance reset in the database time zone. Other AI features share this allowance. Each optional AI follow-up tries at most once. It uses a bank follow-up with reason `interview_feedback_reserved` when the last two account attempts must be left for feedback. Empty transcripts return `no_answers`.

Render strengths, weaknesses and suggestions from `evaluation.strengths`, `evaluation.mistakes`, and `evaluation.suggestions`. Criterion-level feedback and supporting quotes are keyed by question in `evaluation.criteria`. New successful evaluations include `evaluation.improved_answers`, with one `{question_id, example}` per answered main question. Show these as practice examples. Earlier evaluations can omit this field. Successful evaluations are saved and returned on subsequent requests without another provider call.

`GET /api/interviews/analytics` returns `totals` and `by_mode` with session, status, early completion, answer, skip and scored counts, plus `average_percent`. The average uses each available score as a percentage and is null before any evaluations succeed. `recent_scores` returns up to 20 evaluations, with answer coverage and the early-completion flag for interpreting partial scores. Modes appear in `by_mode` once they have sessions.

## Personal progress contracts

- **Career Test.** Send the owner token, including a guest token, to list or resume drafts. `GET /api/assessment/drafts` lists the 20 most recently updated drafts. `GET /api/assessment/{id}` returns the current question or the completed result. After a 409 or a lost response, reload this route before retrying an answer. A process failure during scoring may leave an answer claim active for up to two minutes. `GET /api/assessment/history?before=<session_id>` returns up to 20 completed results in descending session ID order. Pass `next_before` to load another page. Results created before migration 015 can have a null `assessment_id` and only the available saved fields. Drafts created in memory before 015 cannot be recovered. Guest registration preserves drafts. Guest transfer to an existing account continues to move completed assessments only.
- **Dashboard.** `GET /api/dashboard?language=zh-CN` returns `statistics`, `progress`, `recommendations`, and `recent_activity`. Omit the locale to use the account preference. The recommendation section shows up to three saved professions in the assessment's language. Active roadmap and draft progress can be null. Recent activity is derived from existing records and is limited to 10 events. These reads make zero AI requests.
- **AI Assistant.** Create with an optional `title` or patch `{"title":"学习规划","pinned":true}` on the conversation. A null title clears it. Pinned conversations appear first. Metadata changes preserve the message revision. PUT `{"bookmarked":true}` on a turn's bookmark route to save its assistant response and use false to clear it. The bookmark list supports `limit` and `offset`. Deleting a conversation also removes its bookmarks.
- **My Roadmap.** PATCH `{"archived":true}` on the roadmap or send false to restore it. The patch returns `{ "roadmap": { "id": "...", "archived_at": "..." } }` with a null timestamp for active plans. Lists default to active and accept `status=archived` or `status=all`. Archived plans remain readable by ID and are excluded from the dashboard's active progress. DELETE returns 204 and permanently removes the plan and its milestones.
- **Learning Hub.** PATCH `{"bookmarked":true,"completed":true}` on a catalog resource's progress route. Send either field independently and use false to clear it. GET returns `{ language, progress }` and accepts `status=all|bookmarked|completed` and `language=en|zh-CN`. It defaults to the account locale. Completion is self-reported and does not award a credential.

## Résumé editor and personalization

Use the existing create and patch routes with `contact` (`full_name`, `email`, `phone`, `location`, `website`), `styling` (`template`, `font_family`, `accent_color`, `font_size`), `custom_sections` (an ordered array of `{title, content}`), and `draft_progress` (`current_step` and `completed_steps`). PATCH merges individual contact, styling, and progress fields. Null clears a contact or styling field. Sending an empty custom section array clears the list. Résumé list responses include draft progress.

`POST /api/resumes/upload` and `GET /api/resumes/{id}/extraction` return `extraction: {contact, sections, requires_review}`. The local parser recognizes common English and Simplified Chinese headings and labeled contact fields in the document text layer. Review the suggestions and PATCH the accepted fields. The original file and text remain available to the owner. PDF extraction uses Poppler. Scanned pages require a text layer.

Completed Career Test results feed Career Match, which combines the saved ranking with current skill gaps and practice. My Roadmap uses the selected match and current skills. Skills comparison, Career Match refresh, Roadmap creation, Interview evaluation, and Assistant turns accept `resume_context: {resume_id, consent: true}` when résumé guidance is wanted. Direct résumé analysis requires `consent: true`. The service checks ownership and uses bounded excerpts, including custom sections. It excludes structured contact fields from evidence and redacts common contact patterns and exact saved contact values in excerpts. Résumé claims do not change saved skill ratings or deterministic career scores.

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

Vacancy search takes `q`, `location`, `kind=job|internship`, `language` and an optional provider cursor. Set `createApp(database, { vacancyProvider })` with a server-side adapter exposing `id` and `search({keyword, location, kind, language, cursor, limit, signal})`. The adapter returns `{items, next_cursor}` with stable external IDs, source URLs, titles and vacancy kinds. A valid configured feed returns `availability: "available"` even for zero results. An unconfigured server returns `availability: "not_configured"` and an empty list. Provider failures return HTTP 503. The service sends only search filters to the adapter. Saved jobs are manual tracking records, and the service does not submit applications.

## Database migration compatibility

Start with `database/schema.sql`, then apply `database/seed.sql` and `database/seed-expansion.sql` for a new database. From `backend`, run `npm run migrate` against both fresh databases and databases previously used by `frontend-integration`.

The older branch's `010_career_assistant.sql` and the backend's `008_career_assistant.sql` create the same tables and index. The backend migration tolerates the existing objects, so an upgrade keeps saved turns and applies `011_career_assistant_turn_claim.sql` and subsequent migrations. A database may retain both filenames in `schema_migrations`. `010_configurable_guest_ai_budget.sql` is a separate migration. The backend runs pending migrations and records their filenames in one transaction under a PostgreSQL advisory lock.

Migration `015_personal_progress.sql` adds draft and learning progress tables, optional result snapshots for existing assessment history, and optional title, pin, bookmark and archive fields. It preserves existing rows.

Migration `016_resume_editor_support_jobs.sql` adds résumé editor columns with empty defaults, ticket and status history tables, staff membership, and saved-job and application history tables. Existing résumé files, text, sections, and IDs are preserved.

Migration `017_cv_analysis_reports.sql` adds owned CV analysis reports and extends the accepted in-app notification kinds. It preserves existing resumes, analysis guidance, and notification rows.

Run `RUN_SKILLS_POSTGRES_TEST=1 npm test` on a disposable, migrated and seeded PostgreSQL database to include ownership, persistence, concurrency and localization coverage. Configure `DOTENV_CONFIG_PATH=/dev/null` and an explicit `DATABASE_URL` to target the disposable database.
