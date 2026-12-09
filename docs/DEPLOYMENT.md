# Production deployment

Cloudflare Pages builds the React frontend from `main`. Railway runs the Node.js 24 Express API and notification worker. Supabase hosts PostgreSQL. The production AI profile uses DeepSeek `deepseek-v4.1-flash` via RelayRouter, with Groq `openai/gpt-oss-20b` for eligible fallback requests.

Serve both public endpoints over HTTPS. The frontend can call a separate Railway API origin or use the same origin if a reverse proxy already forwards `/api`. Terminate TLS at the hosting platform or reverse proxy and keep the Express listener behind it.

## Railway API

Set the Railway service root to `backend`. The repository’s `backend/Dockerfile` uses Node.js 24 and starts the API with `node src/server.js`. The image includes Python 3, Poppler’s `pdftotext`, and ImageMagick 7 (`magick`) for uploads. If using Railpack, set `RAILPACK_NODE_VERSION=24` and start with `npm start`. Include the same OS dependencies in the Railpack build. Set the healthcheck path to `/api/ready`. [Railpack Node settings](https://railpack.com/languages/node/)

| Required setting | Production value |
|---|---|
| `NODE_ENV` | `production` |
| `HOST` | `0.0.0.0` |
| `PORT` | Railway injects this value. Use its assigned port. |
| `DATABASE_URL` | Supabase PostgreSQL connection string with `sslmode=verify-full` |
| `AUTH_TOKEN_SECRET` | Existing dedicated signing secret, at least 32 bytes, shared by API replicas. For a new environment, generate one with `openssl rand -hex 32` and store it securely. |
| `GROQ_API_KEY` | Server-side Groq key |
| `AI_PRIMARY_PROVIDER` | `openai-compatible` |
| `AI_SECONDARY_PROVIDER` | `groq` |
| `AI_OPENAI_COMPATIBLE_BASE_URL` | HTTPS API root supplied by RelayRouter, including its version path and omitting `/chat/completions` |
| `AI_OPENAI_COMPATIBLE_MODEL` | `deepseek-v4.1-flash` |
| `AI_OPENAI_COMPATIBLE_API_KEY` | Server-side RelayRouter key |
| `CORS_ALLOWED_ORIGINS` | Required with separate Pages and Railway origins. Use the exact public frontend HTTPS origin, with comma-separated values only if multiple frontends are intentionally public. |

For email verification, email changes and password recovery, configure `ACCOUNT_EMAIL_PROVIDER=resend`, `ACCOUNT_EMAIL_FROM` with a verified sender, and `RESEND_API_KEY` in the API environment. Mail delivery uses the same Resend settings in the worker.

Set `AI_LOCAL_UNLIMITED=false` and `OPENROUTER_ALLOW_PAID_MODELS=false` explicitly for the release. Leave `OPENROUTER_API_KEY`, `RUN_OPENROUTER_LIVE_TEST`, and `RUN_ARK_LIVE_TEST` unset. Set `TRUST_PROXY_CIDRS` only after confirming the ingress addresses or narrow ranges and how the proxy handles forwarded headers. With a same-origin `/api` proxy, `CORS_ALLOWED_ORIGINS` can be blank. Configure the optional RelayRouter spend limit as described under [AI budgets](#ai-budgets).

For a rollback that uses the legacy Groq/Gemini profile, restore `AI_PRIMARY_PROVIDER=groq`, `AI_SECONDARY_PROVIDER=gemini`, and the previous `GEMINI_API_KEY` alongside the other rollback settings.

## Railway notification worker

Use a separate service from the same release with service root `backend` and start command `npm run notifications:worker`. The worker requires `NODE_ENV=production`, `DATABASE_URL`, `ACCOUNT_EMAIL_PROVIDER=resend`, `ACCOUNT_EMAIL_FROM`, and `RESEND_API_KEY`. Set `DATABASE_SSL_CA` if the database requires it and `RAILPACK_NODE_VERSION=24` if using Railpack. The worker has no public listener. Use a distinct database role with access to the migration ledger and notification tables.

## Cloudflare Pages

Set the production branch to `main`, project root to `frontend`, build command to `npm ci --include=dev && npm run build`, and build output directory to `dist`. Preserve SPA fallback for `/signin`, `/career-test`, and the other client routes. Set the following build variables.

| Setting | Production value |
|---|---|
| `NODE_VERSION` | `24` |
| `SKIP_DEPENDENCY_INSTALL` | `1`, because the build command installs the lockfile explicitly |
| `VITE_API_BASE_URL` | Public Railway API HTTPS origin, with no `/api` suffix and no trailing slash. Use `/` only if an HTTPS proxy at the frontend origin already forwards `/api` to Railway. |

Keep backend secrets in Railway. `VITE_API_BASE_URL` is embedded in the public bundle and changing it requires a new frontend build. [Cloudflare Pages build image](https://developers.cloudflare.com/pages/configuration/build-image/)

## Supabase PostgreSQL and migrations

Use the direct Supabase connection if Railway can reach it, or the Supabase session pooler if the network requires IPv4. Set `sslmode=verify-full` and use the exact hostname in the Supabase connection string. If the connection needs Supabase’s CA, set `DATABASE_SSL_CA` to the PEM certificate for Node and `PGSSLROOTCERT` to a protected copy of the certificate for `psql`. Use distinct credentials for migrations and application runtime. [Supabase connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres)

For an existing database, run the upgrade from the repository root at the release SHA with Node.js 24 and `psql` installed. Set `DATABASE_URL` to the intended database using the migration role. Back up the database and verify restoration on staging before the maintenance window. Use the [local installation guide](../README.md#local-installation-for-competition-judges) to initialize a new disposable database.

```sh
git rev-parse HEAD
npm ci --prefix backend --omit=dev
export NODE_ENV=production DOTENV_CONFIG_PATH=/dev/null
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 \
  -c 'SELECT current_database(), current_user;'
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 \
  -c 'SELECT count(*) AS applied, max(version) AS latest FROM schema_migrations;'
PGOPTIONS='-c lock_timeout=5s -c statement_timeout=10min' npm run migrate --prefix backend
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 \
  -c "SELECT version FROM schema_migrations WHERE version >= '038_' AND version < '041_' ORDER BY version;"
psql "$DATABASE_URL" -X -v ON_ERROR_STOP=1 \
  -c "SELECT count(*) AS applied_through_040 FROM schema_migrations WHERE version < '041_';"
```

Expect 41 applied migration files through `040_release_workflows.sql`. Both files numbered `008` count. `038` adds RelayRouter usage tracking, `039` adds device sessions, and `040` adds CV revisions and worker indexes. The migration runner applies pending files in order and updates the ledger in the same transaction. Use the API and worker runtime roles after migration.

## Promotion and rollback

1. Record the source SHA, previous Railway and Cloudflare deployment IDs, current migration ledger and environment secret versions. Confirm Railway’s configured deployment branch and build settings in its dashboard. GitHub CI and the staging checks below are release gates. Stage both apps and the worker on separate infrastructure. Schedule any change to `main` that triggers a Pages production build with the Railway cutover.
2. Rehearse the upgrade from the existing schema, including a backup and restore. Confirm the production ingress and CORS using the intended hostnames. Test whichever frontend/API combination will briefly coexist at cutover. For incompatible combinations, use a maintenance window or a coordinated traffic cutover.
3. During the window, pause the notification worker and writes that could contend with the migration. Take a fresh snapshot and run the commands above. Stop if a migration fails or the ledger is incomplete. Once migrated, bring up the new API. Require `GET /api/ready` to return `200` before routing users to it. `GET /api/health` is the liveness check.
4. Promote the matching Cloudflare Pages build after API readiness. Verify EN/ZH login, reload and refresh, logout, direct routes, Career Test results, CV uploads and replies to support tickets. Check the live RelayRouter and Groq behavior within the approved budget. Resume the worker and verify a test notification through Resend. Watch 5xx, auth errors, quota/fallback events and queued delivery failures.
5. For an application rollback, pause the worker and restore the previous compatible Railway image and Cloudflare Pages deployment as a pair. Keep the signing secret and the migrated database. Migration `040` is additive and retains prior CV and support data. Prefer a rollback pair that already supports device sessions (`039`). A pre-`039` backend does not accept new session tokens. Affected users would need to sign in again, and guest access needs an explicit recovery plan. Resume only the worker compatible with the restored runtime after checking readiness and session behavior.
6. Use database recovery only if the data requires it. Quiesce writers, restore the verified snapshot or point-in-time copy into a separate database, check data and the schema there, reconcile writes made after the recovery point, and switch the connection after approval. There is no automatic down-migration or replay of mail already sent.

## Device sessions

Deploy the matching frontend with the API. Access tokens live in browser memory and expire after 15 minutes. Browser storage holds the device session identifier. The refresh cookie is HttpOnly and production uses Secure, SameSite=None and Partitioned to support HTTPS frontend and API on separate sites. The frontend opts into credentials for session API requests using `X-Career-Session: 1`. Ensure the frontend origin is in `CORS_ALLOWED_ORIGINS` for a separate API host. If a supported browser blocks the cross-site cookie, use same-origin `/api` routing.

Ordinary and guest sessions expire after 14 days on the server and use a browser-session cookie. Remember Me uses a persistent cookie and a 30-day session. Concurrent refreshes within 10 seconds can receive the same rotated cookie. Replay outside that window revokes the device session. Signing out a device prevents its access and refresh tokens from accessing the API. Password or email changes invalidate all sessions for that account. A valid bearer issued before this change is exchanged by the frontend for a device session while retaining the same user and guest assessment data.

## Worker and server operations

Run `npm run notifications:worker` from `backend` as a separate supervised process using the same migrated database and Resend settings. It generates due learning reminders and platform announcements and delivers queued emails in batches, even when users have the app closed. Failed send attempts are retried through the existing PostgreSQL queue. A successful send means Resend accepted the request. Use Resend delivery events or its dashboard for inbox delivery and bounces. `npm run notifications:deliver` runs one pass for manual checks. Monitor `notification_batch_failed` and unsent rows that have exhausted all attempts.

Production disables Swagger and the raw OpenAPI route. The backend emits JSON request logs with a generated request ID, method, route pattern, status and duration. The process-local limiter permits 600 requests, 120 writes and 25 unauthenticated guest starts or evaluations per IP per minute. Keep host-level limits for traffic spread across replicas. Only add proxies that overwrite incoming `X-Forwarded-For` or append a verified hop in a trusted chain. Verify this against the actual ingress. Configure static response security headers on the frontend host as well.

## Release checks

GitHub Actions runs the frontend build and tests, backend tests with PostgreSQL, and Chromium EN/ZH against two local HTTPS sites. To repeat the browser step, prepare a disposable database using `backend/database/schema.sql`, both seed files and `npm run migrate --prefix backend`. Install `playwright==1.62.0` and Chromium, then run `DATABASE_URL=<disposable-url> python scripts/integration/browser.py`. Set `CHROMIUM_PATH` when using an existing Chromium installation. The test requires OpenSSL, Node and both projects' npm dependencies.

On staging, confirm RelayRouter’s DeepSeek JSON responses in both languages, billed usage, and fallback to Groq. Include a practical challenge submission, which uses JSON mode with thinking disabled. Verify Resend’s sender, receipt and bounce handling with test mailboxes. Test PostgreSQL TLS and connection limits with the managed provider and exercise backup plus restore. Verify the actual proxy chain, production CORS and browser cookies on the intended hostnames, including browsers that block cross-site cookies.

## AI budgets

Configure all three RelayRouter budget variables together or omit all three. Each configured value must be a positive integer in millionths of a US dollar.

| Variable | What it limits |
|---|---|
| `AI_OPENAI_COMPATIBLE_MAX_INPUT_COST_MICROS_PER_MILLION` | Price per million input tokens |
| `AI_OPENAI_COMPATIBLE_MAX_OUTPUT_COST_MICROS_PER_MILLION` | Price per million output tokens |
| `AI_OPENAI_COMPATIBLE_DAILY_SPEND_LIMIT_MICROS` | Internal spend per UTC day |

With the budget enabled, the backend reserves estimated input cost and the full completion allowance before dispatch. Replicas using the same PostgreSQL database share the cap. Dispatched reservations count even when usage is missing. Reported overages increase the accounted amount and can trigger Groq fallback. With all three variables omitted, the backend records reported usage without enforcing an internal spend cap. Confirm any invoice limit with RelayRouter.

Within the existing task and account quotas, the application uses Groq when RelayRouter is unavailable, returns invalid output, or has no remaining budget. An interrupted request can use Groq without retrying the paid request. If budget tracking was enabled, the RelayRouter reservation remains charged. A provider content refusal ends the AI attempt without sending the prompt to Groq.

AI Assistant allows up to 20 seconds for its RelayRouter attempt through `AI_ASSISTANT_RELAY_TIMEOUT_MS`. Groq uses `AI_ATTEMPT_TIMEOUT_MS` (15 seconds by default). The shared task deadline is `AI_TASK_TIMEOUT_MS` (34 seconds by default). When a backup is available, the primary attempt ends early enough to leave up to 8 seconds of the task budget for backup. A slow RelayRouter usage write waits at most 2 seconds and ends its wait by the primary deadline. The reservation stays in PostgreSQL while the usage write completes. `AI_LOG_FAILURES=true` logs the phase, timings and provider failure category without the user prompt or credentials.

Groq uses `openai/gpt-oss-20b`. The backend reserves estimated prompt tokens plus the maximum completion allowance against the 8,000-token limit, retaining each reservation for 65 seconds. Replicas using the same key and database share reservations. Groq applies the upstream limits across all clients, including clients outside this deployment.

| Setting | Initial release default |
|---|---:|
| `AI_ACCOUNT_DAILY_LIMIT` | 30 actions per registered account per database calendar day |
| `AI_GUEST_ASSESSMENTS_PER_DAY` | 1 assessment per guest identity per UTC assessment start date. Set to 0 to disable. |
| `AI_GUEST_STAGE_ATTEMPTS` | 2 attempts per enabled assessment stage |
| `GROQ_DAILY_REQUEST_LIMIT` | 900 provider requests per UTC day |
| `GROQ_DAILY_PRIORITY_RESERVE` | 90 of those requests reserved for priority actions |

Career Test, Career Match refresh, and final interview grading can use the reserved capacity. Shared provider counters include retries and requests with uncertain outcomes. Requests canceled before dispatch release their reservations. Open the saved result to view it without a quota charge. A new anonymous identity receives its own guest allowance.

Each process also enforces 10 attempts per minute and 1,000 per UTC day by default. These limits are configurable through `AI_MAX_ATTEMPTS_PER_MINUTE` and `AI_MAX_ATTEMPTS_PER_DAY`. Provider reservations are shared across processes using the same PostgreSQL database. Confirm upstream provider limits before rollout.
