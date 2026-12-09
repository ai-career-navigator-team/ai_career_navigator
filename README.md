# AI Career Navigator

**English** · [简体中文](README.zh-CN.md)

AI Career Navigator helps students and career explorers connect their interests and experience to occupational options, then decide what to learn or practise next. It supports English and Simplified Chinese and keeps assessment results, learning progress, and other saved work in one account.

[Live Demo](#live-demo) · [Demo Video](#demo-video) · [Features](#features) · [Technology and architecture](#technology-and-architecture) · [AI workflow](#ai-workflow) · [Judge installation](#local-installation-for-competition-judges) · [Testing](#testing) · [Reference](#reference)

## Live Demo

AI Career Navigator is a deployed MVP. Judges can try it in a browser without local installation.

| | Public deployment |
| --- | --- |
| Live application | [ai-career-navigator-b7o.pages.dev](https://ai-career-navigator-b7o.pages.dev) |
| Backend health check | [Railway API health](https://aicareernavigator-production.up.railway.app/api/health) |
| Frontend hosting | Cloudflare Pages |
| Backend hosting | Railway |
| Database | Supabase PostgreSQL |
| AI providers | DeepSeek `deepseek-v4.1-flash` via RelayRouter (primary), Groq `openai/gpt-oss-20b` (fallback) |

1. Open the live application and select **Get Started** or **Sign In**.
2. Choose **Create an Account**, complete the registration form, and submit it to open your dashboard.
3. Start with **Career Test** to explore career recommendations. You can also browse the **Learning Hub**, practise with the **Interview Simulator**, or open the **AI Assistant** from the dashboard.

Some workflows depend on provider availability and usage limits. The [local setup](#local-installation-for-competition-judges) is also available.

## Demo Video

Watch the 11-minute project demonstration for a walkthrough of AI Career Navigator and its career guidance workflows.

**[Watch the demo on GitHub Release v1.0.0](https://github.com/ai-career-navigator-team/ai_career_navigator/releases/tag/v1.0.0)**

## Features

| Feature | What you can do |
| --- | --- |
| Career Test and Career Match | Complete the 25-question adaptive Career Test, explore roles from the career catalog, and review recommendations grounded in your answers. |
| My Roadmap | Compare saved skills with role requirements and track milestones in a learning plan. |
| Learning Hub and Practical Challenges | Find resources by skill or profession, save learning progress, and submit practice work for feedback. |
| Interview Simulator | Practise interview questions, answer follow-ups, and review evidence-based evaluations and session history. |
| Job and Internship Finder | Explore opportunities, save postings and track applications, and request guidance based on a job description. |
| My Resume | Create, edit, and import résumés, review analysis, and translate selected text with explicit consent. |
| AI Assistant | Discuss career decisions using selected context and return to saved conversations. |
| Profile and account settings | Manage your profile, language, and account security. Email verification and password recovery require a configured mail service. |

## Technology and architecture

| Layer | Implementation |
| --- | --- |
| Frontend | React, React Router, Vite and Tailwind CSS on Cloudflare Pages |
| Backend | Node.js 24 and Express on Railway, with OpenAPI and local Swagger UI |
| Data | Supabase PostgreSQL via `pg`, with 41 migration files through `040` and a seeded career catalog |
| AI | DeepSeek `deepseek-v4.1-flash` via RelayRouter’s OpenAI-compatible API, Groq `openai/gpt-oss-20b` for fallback, and Ajv for JSON Schema validation |

```mermaid
flowchart LR
    Browser["Cloudflare Pages · React frontend"]
    API["Railway · Express API"]
    DB[("Supabase PostgreSQL · Catalog, records and quotas")]
    AI["AI service · Quotas, routing and validation"]
    DeepSeek["RelayRouter · DeepSeek primary"]
    Groq["Groq · Fallback"]

    Browser <-->|HTTPS JSON| API
    API <-->|Read and save| DB
    API <-->|Generate and validate| AI
    AI <-->|Reserve quota| DB
    AI -->|Primary request| DeepSeek
    AI -->|When fallback is allowed| Groq
```

## AI workflow

1. **Build the request.** The API uses the evidence relevant to the action, such as Career Test answers, catalog requirements, or interview excerpts. Features that use a saved résumé require explicit consent.
2. **Check quotas and route the request.** The production profile calls DeepSeek through RelayRouter first. Eligible timeouts, invalid responses and exhausted provider budgets can fall back to Groq within the task deadline.
3. **Validate and save.** The backend checks the returned JSON against its schema and applies feature-specific checks, such as validating role slugs and evidence citations. It saves results for workflows that have a history, including Career Test, Career Match, and interview evaluations.
4. **Report the outcome.** Career Test can still return rule-based rankings when AI is unavailable. The API reports the ranking source in `personalization.ranking_source`. AI-only actions can report that generation is unavailable.

| Default limit | Scope |
| --- | --- |
| 30 actions per day | Each registered account |
| 1 AI-enabled Career Test per day | Each guest identity, with up to 2 attempts per enabled AI stage |
| Optional RelayRouter daily spend limit | Shared across backend instances using the same database. Configure both token-price ceilings and the limit together. |
| 900 Groq requests per UTC day | Shared quota that counts retries, with 90 requests reserved for priority actions |
| 8,000 tokens per rolling minute | Groq reservation budget |

Career Test, Career Match refresh, and final interview grading can use the reserved capacity. Viewing saved results does not use AI quota. Keep keys in the backend environment. Provider limits and deployment variables are documented in the [deployment guide](docs/DEPLOYMENT.md#ai-budgets).

## Local installation for competition judges

This setup uses a fresh clone, a separate PostgreSQL cluster, and loopback-only web servers. It needs no cloud services or AI credentials.

### 1. Prerequisites

- Linux with Bash. Windows judges can use WSL2 with a Linux distribution and run all commands inside it. The verification below was performed on Linux.
- Git, curl, Node.js 24 LTS and npm. Use the same Node.js major version as the production build.
- PostgreSQL server and client tools, including `initdb`, `pg_ctl`, `createdb`, and `psql`. Use PostgreSQL 18 to match CI. Run the database commands as your normal OS user.
- For résumé imports, install Python 3 and Poppler’s `pdftotext`. For profile photo uploads, install ImageMagick 7 with the `magick` command. ImageMagick 6’s `convert` command does not satisfy this requirement.

Run these commands to check the required tools. On Debian-based systems, if `psql` is available but `initdb` is missing from your PATH, install the server package and run `export PATH="$(pg_config --bindir):$PATH"` when `pg_config` points to the installed server version.

```bash
node --version
npm --version
psql --version
command -v git curl initdb pg_ctl createdb
# Optional upload features
command -v python3 pdftotext magick
```

### 2. Clone and install dependencies

Run in a Bash terminal. Keep it open for the database and backend commands.

```bash
JUDGE_ROOT="$(mktemp -d /tmp/career-judge.XXXXXX)"
git clone --branch main --single-branch \
  https://github.com/ai-career-navigator-team/ai_career_navigator.git "$JUDGE_ROOT/app"
cd "$JUDGE_ROOT/app"
pwd
git rev-parse HEAD
npm --prefix backend ci --no-audit --no-fund
npm --prefix frontend ci --no-audit --no-fund
```

### 3. Initialize the isolated database and configure the backend

Run from the root of the new clone in the same terminal. This creates a private Unix socket and does not start a PostgreSQL TCP listener. Your existing database can stay running.

```bash
JUDGE_PG="$(mktemp -d /tmp/career-judge-pg.XXXXXX)"
initdb -D "$JUDGE_PG/data" --auth-local=trust \
  --auth-host=scram-sha-256 --no-locale -E UTF8
pg_ctl -D "$JUDGE_PG/data" -l "$JUDGE_PG/postgres.log" \
  -o "-h '' -k $JUDGE_PG -p 55478" -w start
createdb -h "$JUDGE_PG" -p 55478 career_judge

export DATABASE_URL="postgresql://$(id -un)@localhost:55478/career_judge?host=$JUDGE_PG"
export DOTENV_CONFIG_PATH=/dev/null NODE_ENV=development HOST=127.0.0.1 PORT=13000
export AI_PRIMARY_PROVIDER=openai-compatible AI_SECONDARY_PROVIDER=groq AI_LOCAL_UNLIMITED=false
export CORS_ALLOWED_ORIGINS=http://127.0.0.1:15173
export AUTH_TOKEN_SECRET="$(node -p "require('node:crypto').randomBytes(32).toString('hex')")"
unset GROQ_API_KEY GEMINI_API_KEY OPENROUTER_API_KEY ARK_API_KEY OLLAMA_MODEL \
  AI_OPENAI_COMPATIBLE_BASE_URL AI_OPENAI_COMPATIBLE_MODEL AI_OPENAI_COMPATIBLE_API_KEY \
  ACCOUNT_EMAIL_PROVIDER RESEND_API_KEY
export RUN_OPENROUTER_LIVE_TEST=0 RUN_ARK_LIVE_TEST=0

psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 \
  -f backend/database/schema.sql \
  -f backend/database/seed.sql \
  -f backend/database/seed-expansion.sql
npm --prefix backend run migrate
psql "$DATABASE_URL" -X -At -c \
  "SELECT count(*), max(version) FROM schema_migrations"
```

Expect `41|040_release_workflows.sql`. The two migrations starting with `008` have different filenames and both run. Use the schema and seed scripts on the fresh database, then use `npm --prefix backend run migrate` to apply any later migrations. Keep the generated signing secret private and retain it when restarting the backend.

### 4. Start and check the application

Start the backend in the first terminal.

```bash
npm --prefix backend start
```

Open a second Bash terminal. Substitute the absolute clone path printed by `pwd` in step 2.

```bash
cd /tmp/career-judge.REPLACE_ME/app
export VITE_API_BASE_URL=http://127.0.0.1:13000
npm --prefix frontend run build
npm --prefix frontend run preview -- --host 127.0.0.1 --port 15173 --strictPort
```

Open [the app](http://127.0.0.1:15173/) or [the Career Test](http://127.0.0.1:15173/career-test). Keep the host as `127.0.0.1` in the browser so it matches the configured origin. From a third terminal, check the API and frontend:

```bash
curl -fsS http://127.0.0.1:13000/api/health
curl -fsS http://127.0.0.1:13000/api/ready
curl -fsS http://127.0.0.1:13000/api/careers |
  node -e 'const roles = JSON.parse(require("node:fs").readFileSync(0, "utf8")); if (!Array.isArray(roles) || !roles.length) process.exit(1); console.log(roles.length)'
curl -fsS -o /dev/null http://127.0.0.1:15173/career-test
curl -fsSi -X OPTIONS \
  -H 'Origin: http://127.0.0.1:15173' \
  -H 'Access-Control-Request-Method: GET' \
  http://127.0.0.1:13000/api/careers
```

Expect `{"status":"ok"}`, `{"status":"ready"}`, a non-empty career catalog, a successful frontend deep link, and HTTP 204 with `Access-Control-Allow-Origin: http://127.0.0.1:15173`.

### 5. Stop the demo

Press **Ctrl+C** in the frontend and backend terminals. In the first terminal, stop the temporary PostgreSQL cluster using the same `JUDGE_PG` variable:

```bash
pg_ctl -D "$JUDGE_PG/data" -m fast -w stop
```

### What judges should expect

- The no-key setup supports the catalog and rule-based Career Test results. AI-only actions can report that the service is unavailable.
- For an authorized live demo, configure RelayRouter and Groq in the backend shell using the [AI configuration below](#deepseek-and-groq).
- If the browser cannot reach the API, check both ports and the exact `VITE_API_BASE_URL`. Rebuild the frontend after changing the URL.

## Testing

Run the frontend and default backend regression suites from the repository root. Keep live provider smoke tests disabled.

```bash
npm --prefix frontend test
DOTENV_CONFIG_PATH=/dev/null RUN_SKILLS_POSTGRES_TEST=0 \
  RUN_OPENROUTER_LIVE_TEST=0 RUN_ARK_LIVE_TEST=0 npm --prefix backend test
```

To include the PostgreSQL regressions, use the seeded and migrated temporary database from the installation section. Run this command in the setup terminal so it inherits the disposable `DATABASE_URL`. The tests use simulated AI responses.

```bash
DOTENV_CONFIG_PATH=/dev/null RUN_SKILLS_POSTGRES_TEST=1 \
  RUN_OPENROUTER_LIVE_TEST=0 RUN_ARK_LIVE_TEST=0 npm --prefix backend test
```

Verify the production frontend build with the judge API URL.

```bash
VITE_API_BASE_URL=http://127.0.0.1:13000 npm --prefix frontend run build
```

## Reference

- [Swagger UI](http://127.0.0.1:13000/api-docs) and [OpenAPI JSON](http://127.0.0.1:13000/api-docs/openapi.json) in the judge environment
- [API integration guide](backend/API_INTEGRATION.md) and [Career Test examples](backend/CAREER_TEST_EXAMPLES.md)
- [Local integration guide](docs/LOCAL_INTEGRATION.md) and [production deployment guide](docs/DEPLOYMENT.md)
- [Backend and provider configuration](#backend-and-local-postgresql) and [API walkthroughs](#interactive-api-documentation) below

## Backend and local PostgreSQL

The Express API lives in `backend`. It reads `DATABASE_URL` from `backend/.env` and exposes active career roles at `GET /api/careers`. Optional query parameters are `cluster`, `category`, and `niche_pivot_friendly=true|false`. `cluster` filters `career_roles.cluster`. `category` filters the `career_field` metadata in `market_pulse`. The response uses the database column names, including `slug`, `title`, `cluster`, `summary`, and `is_active`.

The public frontend runs on Cloudflare Pages and calls the Railway API over HTTPS. The API connects to Supabase PostgreSQL. For backend environment variables and database startup requirements, see the [deployment guide](docs/DEPLOYMENT.md).

### DeepSeek and Groq

For the production AI profile, set `AI_PRIMARY_PROVIDER=openai-compatible`, `AI_SECONDARY_PROVIDER=groq` and `AI_OPENAI_COMPATIBLE_MODEL=deepseek-v4.1-flash`. Set `AI_OPENAI_COMPATIBLE_BASE_URL` to the RelayRouter HTTPS API root supplied for your account, including its version path and omitting `/chat/completions`. Provide `AI_OPENAI_COMPATIBLE_API_KEY` and `GROQ_API_KEY` in the backend environment. The backend requests JSON objects from RelayRouter and validates them against each feature’s schema. See the [deployment guide](docs/DEPLOYMENT.md#railway-api) for production settings and the optional spend cap.

The backend reserves prompt tokens and the full completion allowance against Groq’s 8,000-token minute limit. Processes sharing the database and Groq key share that budget, including in local unlimited mode. Groq applies its own limits across all clients. If Groq has no remaining capacity, Career Test can still return rule-based results.

### Optional development providers

OpenRouter defaults to `nvidia/nemotron-3.5-super-vl:free`, with `baidu/ernie-5.5-flash-preview:free` as the fallback. Set `OPENROUTER_API_KEY` in the ignored `backend/.env` file and run `npm run migrate`. Use `OPENROUTER_MODEL` and `OPENROUTER_FALLBACK_MODEL` to select explicit model IDs that support JSON schemas and reasoning control. Set a model slot to `none` to disable it. Free models request zero-price routes. Paid models require `OPENROUTER_ALLOW_PAID_MODELS=true` and positive token-price ceilings. Normal operation also requires a positive daily spend cap. The backend validates the returned JSON schema and feature evidence. [Historical DeepSeek and MiniMax setup](docs/archive/DEEPSEEK_CAREER_TEST_REPORT.md)

`OPENROUTER_DAILY_REQUEST_LIMIT` defaults to 50 and accepts 0–50. All backend processes sharing the database draw from one UTC daily budget. Each outbound attempt consumes a slot, including failed requests and calls to the fallback model. Cache hits use no slots. OpenRouter also enforces its own account limit across all clients, including calls made outside this backend. `AI_ATTEMPT_TIMEOUT_MS` and `AI_TASK_TIMEOUT_MS` default to 15000 and 34000 milliseconds.

For loopback development, `AI_LOCAL_UNLIMITED=true` with `NODE_ENV=development` and a loopback PostgreSQL URL bypasses internal daily AI quotas for local registered test accounts. Restart the backend after changing the flag. Short-term pacing and provider limits still apply. Set `AI_LOCAL_UNLIMITED=false` and `NODE_ENV=production` before deployment. [Historical development controls and usage accounting](docs/archive/DEEPSEEK_CAREER_TEST_REPORT.md#local-development-mode)

For offline demonstrations, set `AI_PRIMARY_PROVIDER=ollama`, leave `AI_SECONDARY_PROVIDER` empty, and choose an installed `OLLAMA_MODEL`. `OLLAMA_BASE_URL` defaults to `http://127.0.0.1:11434`. Set `AI_SECONDARY_PROVIDER` to a second configured adapter, such as `ollama`, `gemini`, or `ark`, to give it priority after the primary. If an attempt remains, the other configured OpenRouter model follows.

Run `RUN_OPENROUTER_LIVE_TEST=1 npm run test:openrouter-live` from `backend` against a migrated local database when you want to send one live synthetic bilingual request. Paid models also require `RUN_OPENROUTER_PAID_LIVE_TEST=1`. The test checks stored token usage and cost. Ark has a separate opt-in smoke test at `RUN_ARK_LIVE_TEST=1 npm run test:ark-live`.

For another OpenAI-compatible endpoint in development, select `openai-compatible` and set `AI_OPENAI_COMPATIBLE_BASE_URL` to the API root including its version path. Set `AI_OPENAI_COMPATIBLE_MODEL` to a served model and `AI_OPENAI_COMPATIBLE_API_KEY` if the endpoint requires bearer authentication. Use HTTPS for remote endpoints. The endpoint must support Chat Completions with `response_format.type=json_schema` and `max_completion_tokens`.

PostgreSQL must be installed and running locally. First inspect existing databases and tables so you can reuse the intended database without disturbing existing data:

```sh
psql -l
```

If `career_compass` does not exist, create it. `createdb` will fail safely if that database name is already taken:

```sh
createdb career_compass
```

Apply the schema and career seeds to a newly created, empty database. For an existing installation, use the versioned migrations below.

```sh
psql -d career_compass -v ON_ERROR_STOP=1 -f backend/database/schema.sql
psql -d career_compass -v ON_ERROR_STOP=1 -f backend/database/seed.sql
psql -d career_compass -v ON_ERROR_STOP=1 -f backend/database/seed-expansion.sql
```

Copy the sample environment file only if `backend/.env` does not already exist, then set its `DATABASE_URL` to match your local PostgreSQL credentials:

```sh
if [ ! -e backend/.env ]; then
  (umask 077; cp backend/.env.example backend/.env)
fi
```

Generate a private signing secret with `openssl rand -hex 32` and set `AUTH_TOKEN_SECRET` in the ignored backend environment. Back up any existing database before applying versioned migrations.

```sh
cd backend
npm run migrate
```

For a local role named `postgres` with no password, the sample URL is `postgresql://postgres@localhost:5432/career_compass`. Start the API from `backend`. For regression tests, see [Testing](#testing).

```sh
npm start
```

Verify the seeded data with:

```sh
psql -d career_compass -c "SELECT count(*) AS active_careers, count(DISTINCT cluster) AS clusters FROM career_roles WHERE is_active = TRUE;"
```

## Interactive API documentation

The judge setup serves [Swagger UI](http://127.0.0.1:13000/api-docs) and [OpenAPI JSON](http://127.0.0.1:13000/api-docs/openapi.json) on port 13000. The standard local backend serves the same paths on port 3000. Production disables both routes.

The [API integration guide](backend/API_INTEGRATION.md) lists module endpoints, persistence and language behavior. Use the [deployment guide](docs/DEPLOYMENT.md#supabase-postgresql-and-migrations) for the current migration procedure.

To complete an assessment, execute **POST /api/assessment/start** in Swagger UI. For a guest assessment, copy the returned `access_token` into **Authorize**. In **POST /api/assessment/answer**, submit the same assessment ID and the current question ID with an option ID or custom text. Repeat until `complete` is true. The response shows the clarification source and final personalization status, including the fallback reason when applicable.

## Career Match API

After running `npm run migrate`, use the **Career Match** section of Swagger UI.

| Method and path | Purpose |
| --- | --- |
| `GET /api/career-match` | Read the latest owned assessment match and current skill gaps and challenge activity. Accepts an account or guest bearer token and makes zero AI requests. |
| `POST /api/career-match/refresh` | Refresh and save the match for the latest completed assessment. Requires an account bearer token and accepts an optional `language` of `en` or `zh-CN`. |

Assessment completion saves the recommendation response, including the AI guidance or fallback status. New default assessments ask 25 questions across five phases and select follow-ups using answers, uncertainty, profile hints, and recent question exposure. Refresh scores the latest completed assessment against the active catalog using the ranking rules appropriate to its question set. It defaults to the current profile language. Profile context and recorded evidence inform guidance from the configured AI model. Assessment answers determine ranking.

The response includes both self-reported and practically assessed skill records when available. Practical challenge activity reports submissions and evaluations as practice history. Challenge points never change proficiency or rankings. GET shows current skill and challenge data alongside the last saved guidance. Call refresh to regenerate that guidance after profile or evidence changes. A refresh that encounters an AI outage saves the deterministic result and a fallback reason.

## My Roadmap API

Run the backend migrations and authorize in Swagger UI with a registered account token.

| Method and path | Purpose |
| --- | --- |
| `POST /api/roadmaps` | Generate and save a plan for a profession in your latest Career Match. |
| `GET /api/roadmaps` | List your saved plans, newest first. Use `next_offset` to fetch another page. |
| `GET /api/roadmaps/{id}` | Read a saved plan and its milestone progress. |
| `PATCH /api/roadmaps/{id}/milestones/{milestoneId}` | Edit a milestone, add or clear notes, or set `completed` to true or false. |

An empty create request uses the top match, your profile language, and 180 minutes of study per week. Supply `profession_slug`, `language` (`en` or `zh-CN`), or `weekly_study_minutes` (30 to 2400) to override those defaults. Each request saves a separate plan with three milestones for study, practice, and review.

Roadmaps use current skill gaps and practice history to select relevant catalog materials. Resource links include the actual learning language, which can differ from the roadmap language. Milestone estimates cover the suggested activity. Provider estimates, when available, refer to the listed resource. Progress reflects milestones you mark complete.

The configured AI providers personalize the actions and outcomes within the shared account quota and cache. A roadmap using rule-based guidance exposes the reason in `personalization`. Reading a plan and updating a milestone require zero AI calls.

## Career Assistant API

Run `npm run migrate` from `backend`, then open **Career Assistant** in Swagger UI at `/api-docs`. All operations require a registered account bearer token.

| Method and path | Purpose |
| --- | --- |
| `POST /api/career-assistant/conversations` | Create a conversation. Supply `en` or `zh-CN` as `language`, or use the account preference. |
| `GET /api/career-assistant/conversations` | List your conversations. Continue with `next_offset` when present. |
| `GET /api/career-assistant/conversations/{id}` | Read the most recent saved turns in chronological order. Use `next_before` to load the previous page. |
| `POST /api/career-assistant/conversations/{id}/messages` | Send a message with the current `revision` and optional context sources. Saves the message and reply together and returns the next revision. |
| `DELETE /api/career-assistant/conversations/{id}` | Permanently delete the conversation and its saved turns from the application database. |

A new conversation starts at revision `0`. If a message returns HTTP 409, reload the history before retrying. A duplicate submission rejected while the first reply is in progress does not spend another AI attempt. Omit `context` for general guidance. Select any of `profile`, `assessment`, `career_match`, `skills`, `roadmap`, and `practice` per turn. Roadmap context uses your latest saved My Roadmap, with milestone completion and progress totals. If you have no saved roadmap, it uses the learning steps saved in Career Match when available. Practice context includes challenge activity and interview metadata. Assessment context uses trait summaries. Email, raw assessment answers, skill and milestone notes, practice artifacts, and interview transcripts are excluded from the automatic context payload.

The selected context summary, the message, and up to four previous exchanges go to the configured AI providers. To share limited excerpts from a saved résumé, send `"resume_context": {"resume_id": "<uuid>", "consent": true}` on that turn. The backend verifies ownership and filters common contact patterns. Replies generated with résumé context remain visible in saved history and are omitted from future AI prompts. Other prior replies can contain information shared in earlier turns. The application disables AI response caching for these conversations. Deletion removes local history and cannot retract requests already sent to a provider. The assistant uses the shared AI provider configuration. Generated actions count against the account allowance. Provider retries and failover consume the corresponding provider request budgets. The API saves a bilingual local fallback when generation is unavailable, and guidance has no live vacancy or salary source.

Run `RUN_SKILLS_POSTGRES_TEST=1 npm test` against a disposable, migrated and seeded database to include the Assistant's HTTP/PostgreSQL tests.

## Skills API

Run `npm run migrate` from `backend`, then authorize in Swagger UI with a registered account token to use the `/api/skills` endpoints.

| Method and path | Purpose |
| --- | --- |
| `GET /api/skills` | List your skill inventory with self-ratings and practical results |
| `POST /api/skills` | Add a skill, optional notes, and an optional self-rating |
| `PATCH /api/skills/{id}` | Change a skill or set and clear its self-rating |
| `DELETE /api/skills/{id}` | Remove a skill from your inventory |
| `POST /api/skills/compare` | Compare your inventory with one to five active careers |

Proficiency runs from 1 (beginner) to 5 (expert), with 3 representing independent use. Users can write `self_assessed_level`. Trusted backend assessment workflows can write a separate `practical_assessment` through `recordPracticalAssessment` with a result reference. The inventory retains both ratings and the comparison uses the practical rating when available. The existing `/api/profile` skills list remains a separate field.

Comparisons use the career catalog’s `market_pulse.key_skills` and level 3 as a planning target. Missing skills and shortfalls of two or more levels are high priority. A one-level shortfall is medium priority. An unrated skill is flagged for review. Ties favor gaps shared by more selected careers. Skill names are matched by normalized text and selected English–Chinese aliases.

Guidance covers up to five prioritized gaps. It defaults to the account language and accepts an explicit `en` or `zh-CN` override. AI calls share the account’s existing allowance. The response includes rule-based guidance if AI is unavailable, or when `include_ai` is false. Career and skill names retain their stored labels so clients can link to the original records.

Career Match, My Roadmap, Learning Hub, and future Resume integration can reuse `listUserSkills(database, userId)` and `compareSkillsToCareers(skills, careers)` without making AI calls.

Use the disposable database and PostgreSQL test command in [Testing](#testing). They roll back the fixtures and use simulated AI responses to verify the shared account allowance and evaluation handling.

## Practical Challenges and Learning Hub

Run `npm run migrate` from `backend` to add challenge submissions. Discovery supports `language=en` and `language=zh-CN`. A registered account bearer token is required to save work, request evaluation, and read progress.

| Method and path | Purpose |
| --- | --- |
| `GET /api/challenges` | Browse 100 challenges, with optional `career_field`, `profession_slug`, `skill`, and `difficulty` filters |
| `GET /api/challenges/{id}` | Read the scenario, deliverable, and rubric |
| `POST /api/challenges/{id}/submissions` | Save an `artifact` of up to 6000 characters, with an optional `language` |
| `POST /api/challenges/submissions/{id}/evaluate` | Request feedback using the saved rubric and the account's shared AI allowance |
| `GET /api/challenges/submissions/{id}` | Read an owned attempt and its evaluation |
| `GET /api/challenges/progress` | Read attempt counts, evaluation counts, and latest status per challenge |
| `GET /api/learning/resources` | Browse 169 resources, with optional `career_field` and `skill` filters |

Evaluation sends plain text to the configured AI provider. The API sums rubric points from validated criterion results and attaches evidence quoted from the submitted text. Points describe the submitted practice artifact. Matching skills in `GET /api/skills` show a separate `challenge_practice` summary.

DeepSeek feedback for practical submissions uses RelayRouter’s JSON mode with thinking disabled. While another request is evaluating the same submission, the evaluation endpoint returns HTTP 202. If the provider is unavailable, the submission retains its artifact and exposes the failure reason. It can be evaluated again later. Swagger UI includes example requests under **Practical Challenges** and **Learning Hub**.

## Interview Simulator API

Run `npm run migrate` from `backend` to create the interview history table. Sign in with a registered account and use its bearer token in **Interview Simulator** in Swagger UI.

| Method and path | Purpose |
| --- | --- |
| `POST /api/interviews` | Start an interview with an active `profession_slug`, `difficulty` of `beginner`, `intermediate`, or `advanced`, and optional `language` of `en` or `zh-CN` |
| `GET /api/interviews` | List your sessions with answer progress and available scores, 20 per page. Pass `next_offset` as `offset` to continue |
| `GET /api/interviews/{id}` | Read an interview, its transcript and feedback |
| `POST /api/interviews/{id}/answers` | Submit the current `question_id` and up to 1500 characters of `answer` |
| `POST /api/interviews/{id}/evaluate` | Evaluate a completed interview or retry an unavailable evaluation |
| `POST /api/interviews/{id}/{pause,resume,skip,complete}` | Save or restore progress, skip the current question, or finish early |
| `DELETE /api/interviews/{id}` | Delete an owned session and its transcript and evaluation |
| `GET /api/interviews/analytics` | Read your practice activity and recent scores |

Choose a slug returned by `GET /api/careers`. The simulator selects three questions at the chosen difficulty, prioritizing profession tags and filling from the same career field. After each main answer, the AI provider selects a follow-up from the bank and can personalize it with a quote from the answer. A bank follow-up is available when the provider is unavailable. Answer the `current_question` in each response until the session is `completed`.

Request evaluation after the interview completes, including when you finish early. The evaluator applies the 0–2 rubric to answered rounds and returns criterion feedback, strengths, mistakes or omissions, and improvement suggestions. Follow-ups and evaluation share the daily account allowance. While a request is processing, use `GET /api/interviews/{id}` to check progress. See [the API integration guide](backend/API_INTEGRATION.md#interview-simulator) for modes, request fields and analytics.

## My Resume API

Run the backend migrations and use a registered account bearer token. File extraction requires Python 3 and Poppler's `pdftotext` on the backend's PATH. Structured resume creation and editing work independently of the extractors.

| Method and path | Purpose |
| --- | --- |
| `POST /api/resumes` | Create a resume with a title and optional structured sections. |
| `POST /api/resumes/upload` | Send a raw PDF or DOCX body with its document `Content-Type`. Optional query parameters are `title` and `language`. |
| `GET /api/resumes` | List your resume metadata. Use `next_offset` for the next page. |
| `GET /api/resumes/{id}` | Read your resume, including sections and extracted text. |
| `PATCH /api/resumes/{id}` | Edit the title, language, or selected sections. An empty section array clears that section. |
| `GET /api/resumes/{id}/file` | Download the private original document. |
| `POST /api/resumes/{id}/analyze` | Get improvement suggestions with `{"consent":true}` and an optional `target_role`. |
| `DELETE /api/resumes/{id}` | Remove the resume, original bytes, and extracted text from the active database. |

The file limit is 5 MiB. Extraction reads the first 30 PDF pages or the DOCX main document and accepts up to 40,000 characters of extracted text. Image-only documents need a text layer. Uploaded text is available for review before entering structured skills, education, work experience, projects, and certifications. The resume language defaults to the account preference and supports `en` and `zh-CN`.

To opt in for a single request, send `"resume_context": {"resume_id":"<owned resume UUID>","consent":true}` to Career Match refresh, the skills comparison API, My Roadmap create, or Interview Simulator evaluate. The response includes temporary `resume_guidance`. Resume excerpts are labeled as user claims. The AI provider chooses from grounded improvement actions using the shared account quota and uses localized rule-based suggestions when unavailable.

Original files and text are private PostgreSQL data. Resume excerpts and guidance are kept out of saved personalization and the AI result cache. Explicit consent permits the configured provider to receive selected excerpts. Database backups and provider retention follow their own retention policies.

## Profile, account security, and settings

The frontend connects profile edits, photos, and settings to the API. Account settings also call the backend for email verification, email and password changes, and account deletion.

| Client area | Backend contract |
| --- | --- |
| Sign Up | `POST /api/auth/register` accepts optional `username` and `preferred_language` (`en` or `zh-CN`). A guest token still promotes the guest and keeps their assessment history. New email addresses start unverified. |
| My Profile | `GET/PATCH /api/profile` supports `username`, `first_name`, `last_name`, `date_of_birth`, `city`, `current_status`, and `about_me` alongside existing fields. Use `career_goals` for the career goal. Usernames use 3–20 ASCII letters, digits, underscores, or dots and are stored in lowercase. |
| Profile photo | `GET/PUT/DELETE /api/profile/photo` uses an account token. Upload a raw JPEG, PNG, or WebP body up to 5 MiB. ImageMagick 7 (`magick` on PATH) decodes and resizes the image and strips metadata before PostgreSQL stores it. |
| Settings | `GET/PATCH /api/settings` reads or updates `preferred_language`, `privacy_settings`, and `notification_settings`. Send only the fields to change. |
| Public profile | `GET /api/profile/public/{username}` and its `/photo` subresource serve explicitly published fields. The default is private. Email and date of birth stay private. |
| Notifications | `GET /api/notifications` lists the account’s English or Simplified Chinese inbox. Use `next_before` as the next request’s `before` parameter. `PATCH /api/notifications/{id}/read` marks an item as read. |

In-app notifications cover completed assessments, new roadmaps, and completed milestones when their category is enabled. Preferences for job alerts, learning reminders, platform announcements, and optional email notifications are saved for future delivery integrations. Security email is sent separately from optional notification preferences.

| Account operation | Request |
| --- | --- |
| Verify email | Call `POST /api/auth/email-verification/request` with the account token, then `POST /api/auth/email-verification/confirm` with `code`. |
| Change email | Call `POST /api/auth/email-change/request` with the new `email` and `current_password`, then `POST /api/auth/email-change/confirm` with the code sent to the new address. Both calls require the account token. |
| Recover a password | Call `POST /api/auth/password-reset/request` with `email` and optional `language`, then `POST /api/auth/password-reset/confirm` with `email`, `code`, and `new_password`. These calls are public. Passwordless legacy accounts use this flow to prove mailbox ownership and retain their assessment data. |
| Change a password | Call `POST /api/auth/password/change` with the account token, `current_password`, and `new_password`. |
| Delete an account | Call `DELETE /api/auth/account` with the account token, `current_password`, and `confirmation: "DELETE"`. PostgreSQL deletes the account and its linked data from the active database. |

Email codes are eight-digit strings, expire after 10 minutes, and allow five incorrect attempts. Rate limits are stored in PostgreSQL. After an email change, password change, or recovery, discard the old bearer token and sign in again. Verification status is available as `email_verified_at` on the profile and account endpoints.

For transactional email, configure `ACCOUNT_EMAIL_PROVIDER=resend`, `ACCOUNT_EMAIL_FROM` with a verified sender, and `RESEND_API_KEY`. The server chooses the message language from the account preference or recovery request. The integration suite uses an injected test mailer to verify the account flow without sending email.

## Adaptive assessment API

The default version 2 Career Test asks 25 adaptive questions and can use AI to rank catalog candidates and explain the final recommendations. To request the older 18-question flow, send `"assessment_version": 1` when starting an assessment. Version 1 can also use AI to generate clarification questions and uses predefined questions when AI clarification is unavailable.

Start an assessment. When no bearer token is supplied, the API creates a guest in `users` and returns a guest bearer token. A caller cannot select a user by sending `user_id`.

```http
POST /api/assessment/start
Content-Type: application/json

{ "language": "zh-CN" }
```

Set the optional `language` to `en` or `zh-CN`. Registered users default to their saved language and guests default to English. Question and option IDs are stable across languages. The start response contains `assessment_id`, `user_id`, `stage`, `language`, the first question, and progress. A guest start also returns `access_token`. Send the bearer token with each answer.

Submit the displayed `question_id` with either `option_id` or a nonempty `custom_answer`. Custom text and the optional `note` each accept up to 1000 characters.

```http
POST /api/assessment/answer
Content-Type: application/json
Authorization: Bearer <access_token>

{
  "assessment_id": "<assessment_id>",
  "question_id": "q1",
  "custom_answer": "我喜欢用数据分析来验证自己的想法。"
}
```

Each in-progress response gives the next question, its `source`, `allows_custom_answer`, the current `stage`, and `progress`. For version 1, `clarifications.status` can be `ai`, `mixed`, or `fallback`, and `ai_questions` counts the AI-generated clarifications.

The final response has `complete: true` and a `result` containing `trait_scores`, `directions`, `specializations`, and `professions`. PostgreSQL stores the answers, trait scores and ranked professions in `quiz_sessions`. Answer records for clarification questions include the displayed prompt, options, and source. Existing records remain readable.

`custom_analysis` reports matched scoring keywords and any validated AI evidence for custom answers. Deterministic `match_percent` values are relative to the strongest candidate in the relevant set. AI-ranked results use validated catalog roles. Check `personalization.ranking_source` for `ai` or `deterministic`.

For clients that already collect the full answer list, `POST /api/quiz/evaluate` and `/api/assessment/evaluate` accept 15–18 bank answers and an optional `language`. Use the interactive endpoints for the current 25-question Career Test.

Illustrative version 1 start response

```json
{
  "assessment_id": "<assessment_id>",
  "user_id": 7,
  "access_token": "<guest bearer token>",
  "token_type": "Bearer",
  "stage": "general",
  "language": "en",
  "question": {
    "id": "q1",
    "source": "bank",
    "allows_custom_answer": true,
    "dimension": "personality",
    "text": "Which kind of work feels most energising?",
    "options": [
      { "id": "q1-analytical", "label": "Finding patterns, testing ideas, and solving puzzles" },
      { "id": "q1-creative", "label": "Creating concepts, visuals, or new experiences" }
    ]
  },
  "progress": { "answered": 0, "target": 18 }
}
```

Illustrative version 1 answer response while the assessment is in progress

```json
{
  "complete": false,
  "assessment_id": "<assessment_id>",
  "question": {
    "id": "q7",
    "dimension": "skills",
    "text": "Which technology task would you most like to practise?",
    "options": [
      { "id": "q7-software", "label": "Designing and testing software or APIs" }
    ]
  },
  "progress": { "answered": 6, "target": 18 }
}
```

Illustrative version 1 completed response shape

```json
{
  "complete": true,
  "result": {
    "assessment_id": "<assessment_id>",
    "session_id": 123,
    "user_id": 7,
    "trait_scores": {
      "analytics": 74,
      "creativity": 17,
      "people": 17,
      "structure": 100,
      "autonomy": 52
    },
    "directions": [
      {
        "name": "Technology & AI",
        "match_percent": 100,
        "reason": "Your answers point to analytics, structure, and coding, which aligns with Technology & AI roles."
      }
    ],
    "specializations": [
      {
        "name": "Data warehousing",
        "match_percent": 86,
        "reason": "This specialization connects to your strongest matching profession, Data Engineer."
      }
    ],
    "professions": [
      {
        "id": 1,
        "slug": "backend-engineer",
        "title": "Backend Engineer",
        "cluster": "Tech & Data",
        "summary": "Builds APIs, data models, and services that keep applications reliable as usage grows.",
        "niche_pivot_friendly": false,
        "match_percent": 100,
        "reason": "This fits your signals around analytics, structure, and coding and your interest in Technology & AI."
      }
    ]
  }
}
```

Validation returns HTTP 400 for unknown questions, invalid options, duplicate questions, missing required fields, malformed answer arrays, and notes longer than 1000 characters. PostgreSQL stores drafts and completed results. Use the owner token with `GET /api/assessment/{id}` to resume or recover the result and `GET /api/assessment/history` to list saved results.

The default v2 assessment uses AI for final enrichment. Legacy v1 can also use AI for clarification. The additive guest-budget migration creates `guest_assessment_ai_usage`. A guest can use provider attempts in one assessment per UTC start date. `AI_GUEST_STAGE_ATTEMPTS` defaults to two, and the shared service caps each task at three outbound attempts. A direct `/evaluate` request uses the final allowance for its own assessment. The shared registered-account allowance is `AI_ACCOUNT_DAILY_LIMIT` (default 30). Set `AI_GUEST_ASSESSMENTS_PER_DAY=0` to disable guest AI or `AI_ACCOUNT_DAILY_LIMIT=0` to disable registered AI.

Each backend process enforces `AI_MAX_ATTEMPTS_PER_MINUTE` per rolling minute (default 10) and `AI_MAX_ATTEMPTS_PER_DAY` per UTC day (default 1,000) across providers. Initial requests are spaced by `AI_MIN_REQUEST_INTERVAL_MS` (default 3000), and interactive final guidance can briefly wait for that window. Requests use bounded exponential backoff with jitter, honor provider `Retry-After` cooldowns, and have a 15-second attempt timeout within a 34-second task budget. Cache hits for the same user, providers, and request expire after five minutes and leave usage allowances available.

Eligible DeepSeek failures can use a remaining attempt with Groq. If both providers fail or a limit is reached, the API preserves assessment progress and uses predefined clarification questions or deterministic guidance. `personalization.status` and `personalization.reason` describe final guidance independently of `clarifications.status`. A guest who has exhausted the session budget receives `session_limit`.

When the backend removes an unsupported claim from the generated overview or a role explanation, `personalization.filtered_fields` identifies the replaced overview and counts the removed explanations. The response keeps the validated roadmap and rule-based role explanations.

## Authentication and profiles

Device sessions use 15-minute bearer tokens signed with `AUTH_TOKEN_SECRET`. Browser clients renew them with an HttpOnly refresh cookie. Passwords are stored as salted scrypt hashes. Registration requires an email and a 10–128 character password. Login uses the same email and password. Guests can be created explicitly with `POST /api/auth/guest` or when starting an assessment without signing in. [Production cookies and session behavior](docs/DEPLOYMENT.md#device-sessions)

Register with a guest token in the `Authorization` header to promote that guest row to an account. Completed assessments remain attached to the promoted account. To move completed guest assessments to an existing account, sign in to that account and call `POST /api/auth/transfer` with `{ "guest_access_token": "<guest token>" }`. The transfer is transactional. It moves completed assessment history and keeps the source guest row to avoid invalidating an in-progress assessment.

`GET /api/auth/me` returns the authenticated identity. Registered users can read and update optional profile fields at `GET /api/profile` and `PATCH /api/profile`. Supported fields are `display_name`, `country`, `preferred_language` (`en` or `zh-CN`), `age_group`, `education`, `work_experience`, `interests`, `skills`, and `career_goals`. Omit fields that are not being changed. Set a text field to `null` or an empty string to clear it, and use an empty array to clear interests or skills.

The reusable user context service combines profile data and the latest assessment, and accepts future skills and CV data without persisting CV content.

Use `GET /api/auth/sessions` to list devices, `DELETE /api/auth/sessions/{id}` to revoke one and `POST /api/auth/logout` to sign out of the current session. Login, registration and explicit guest sign-in return `access_token`, `token_type`, `session_id`, `expires_in`, and `user`. Profile routes that read or update private data require a registered bearer token.
