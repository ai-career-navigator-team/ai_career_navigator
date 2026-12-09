# Production deployment

Serve the frontend over HTTPS. Route same-origin `/api` requests to the backend or use a separate HTTPS API hostname. Terminate TLS at the hosting platform or reverse proxy and keep the Express listener behind it.

## Railway API

Use the `backend` directory as the service root and `npm start` as the API command. Use Node 24 for the tested release. Set `RAILPACK_NODE_VERSION=24` if using Railpack. When building from a Dockerfile, select the Node version in the image and preserve the runtime dependencies `python3`, `pdftotext`, and ImageMagick 7 (`magick`). Confirm private resume extraction and profile photo conversion on staging.

| Required setting | Production value |
|---|---|
| `NODE_ENV` | `production` |
| `HOST` | `0.0.0.0` |
| `PORT` | Railway injects this value. Use its assigned port. |
| `DATABASE_URL` | Production PostgreSQL connection string with `sslmode=verify-full` for remote connections |
| `AUTH_TOKEN_SECRET` | Existing dedicated signing secret, at least 32 bytes, shared by API replicas. For a new environment, generate one with `openssl rand -hex 32` and store it securely. |
| `GROQ_API_KEY` | Server-side Groq key |
| `AI_PRIMARY_PROVIDER` | `openai-compatible` |
| `AI_SECONDARY_PROVIDER` | `groq` |
| `AI_OPENAI_COMPATIBLE_BASE_URL` | HTTPS API root supplied by RelayRouter, including its version path and omitting `/chat/completions` |
| `AI_OPENAI_COMPATIBLE_MODEL` | `deepseek-v4.1-flash` |
| `AI_OPENAI_COMPATIBLE_API_KEY` | Server-side RelayRouter key |
| `AI_OPENAI_COMPATIBLE_MAX_INPUT_COST_MICROS_PER_MILLION` | Optional positive integer price ceiling for one million input tokens, in USD millionths. Configure with both other RelayRouter budget settings or omit all three. |
| `AI_OPENAI_COMPATIBLE_MAX_OUTPUT_COST_MICROS_PER_MILLION` | Optional positive integer price ceiling for one million output tokens, in USD millionths. Configure with both other RelayRouter budget settings or omit all three. |
| `AI_OPENAI_COMPATIBLE_DAILY_SPEND_LIMIT_MICROS` | Optional positive integer UTC daily cap for the RelayRouter route, in USD millionths. Omit all three settings for no internal spend cap. |
| `CORS_ALLOWED_ORIGINS` | Required with separate Pages and Railway origins. Use the exact public frontend HTTPS origin, with comma-separated values only if multiple frontends are intentionally public. |
| `ACCOUNT_EMAIL_PROVIDER` | `resend` for email verification, email changes and password recovery |
| `ACCOUNT_EMAIL_FROM` | Verified sender on the Resend domain |
| `RESEND_API_KEY` | Server-side Resend key for the API and worker |

Set `AI_LOCAL_UNLIMITED=false` and `OPENROUTER_ALLOW_PAID_MODELS=false` explicitly for the release. Leave `OPENROUTER_API_KEY`, `RUN_OPENROUTER_LIVE_TEST`, and `RUN_ARK_LIVE_TEST` unset. Keep certificate verification enabled. Set `DATABASE_SSL_CA` only when the PostgreSQL host requires a custom PEM CA. Set `TRUST_PROXY_CIDRS` only after confirming the exact ingress addresses or narrow ranges and how the proxy handles forwarded headers. Leave it unset until verified. With a same-origin `/api` proxy, `CORS_ALLOWED_ORIGINS` can be blank. The app still authenticates protected requests in both layouts.

For rollback to the Groq/Gemini profile, set `AI_PRIMARY_PROVIDER=groq` and `AI_SECONDARY_PROVIDER=gemini` and supply `GEMINI_API_KEY`.

## Railway notification worker

Use a separate service from the same release with service root `backend` and start command `npm run notifications:worker`. The worker requires `NODE_ENV=production`, `DATABASE_URL`, `ACCOUNT_EMAIL_PROVIDER=resend`, `ACCOUNT_EMAIL_FROM`, and `RESEND_API_KEY`. Set `DATABASE_SSL_CA` if the database requires it and `RAILPACK_NODE_VERSION=24` if using Railpack. The worker has no public listener. Use a distinct database role with access to the migration ledger and notification tables.

## Cloudflare Pages

For the production build use project root `frontend`, command `npm ci --include=dev && npm run build`, and output directory `dist`. Preserve SPA fallback for `/signin`, `/settings`, and the other client routes. Set the following build variables for this build recipe.

| Setting | Production value |
|---|---|
| `NODE_VERSION` | `24` |
| `SKIP_DEPENDENCY_INSTALL` | `1`, because the build command installs the lockfile explicitly |
| `VITE_API_BASE_URL` | Public Railway API HTTPS origin, with no `/api` suffix and no trailing slash. Use `/` only if an HTTPS proxy at the frontend origin already forwards `/api` to Railway. |

Cloudflare needs no backend secret. The `VITE_` value is embedded in the public bundle. Rebuild after changing it. [Cloudflare Pages build image](https://developers.cloudflare.com/pages/configuration/build-image/) · [Railpack Node settings](https://railpack.com/languages/node/)

## Migrate the database through 040

Run from the repository root at the verified release SHA. Point `DATABASE_URL` to the intended database with its migration-role credentials and `sslmode=verify-full`. Use the direct endpoint or a session pooler. Inject `DATABASE_SSL_CA` for Node and set `PGSSLROOTCERT` to a protected PEM file for PostgreSQL CLI tools when a custom CA is required. Back up the database and verify restore on a separate staging database before the maintenance window.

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

Check for 41 applied files through `040`, including `038_relayrouter_ai_usage.sql`, `039_device_sessions.sql` and `040_release_workflows.sql`. The latter adds CV revisions and worker indexes. Use the repository migration runner so it applies missing files in order and updates the ledger in one transaction. The schema and seed scripts are for an empty disposable database. Use the runtime database roles when starting the API and worker after the migration.

## Promotion and rollback

1. Record the source SHA, the previous Railway image and Cloudflare Pages deployment identifiers, the current migration ledger and environment secret versions. Treat GitHub CI and the live staging checks below as release gates. Stage both apps and the worker on separate infrastructure. If Railway continues to follow `deployment/render-runtime` and Cloudflare production follows `main`, promote the tested artifacts to those channels only during the authorized rollout. Preserve the Railway build configuration and OS dependencies when preparing the release image.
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

On staging, confirm RelayRouter's actual DeepSeek JSON responses in both languages, billed usage, and fallback to Groq. Verify Resend's sender, receipt and bounce handling with test mailboxes. Test PostgreSQL TLS and connection limits with the managed provider and exercise backup plus restore. Verify the actual proxy chain, production CORS and browser cookies on the intended hostnames, including browsers that block cross-site cookies.

## AI budgets

When all three RelayRouter budget settings are configured, the backend reserves estimated input cost and the full completion allowance in PostgreSQL before dispatch. Replicas using the same database share the UTC daily cap. Reservations remain charged to the local budget after dispatch, including when usage is missing or the outcome is uncertain. Reported overages increase the accounted amount and the application uses Groq for that request if eligible. When all three settings are omitted, the backend records reported usage without applying an internal spend cap. The backend ledger controls dispatch using estimates and cannot cap the provider's invoice.

Within the existing task and account quotas, the application uses Groq when RelayRouter is unavailable, returns invalid output, or has no remaining budget. An interrupted request keeps its RelayRouter reservation and can use Groq without retrying the paid request. A provider content refusal ends the AI attempt without sending the prompt to Groq.

AI Assistant allows up to 20 seconds for its RelayRouter attempt through `AI_ASSISTANT_RELAY_TIMEOUT_MS`. Groq uses `AI_ATTEMPT_TIMEOUT_MS` (15 seconds by default). The shared task deadline is `AI_TASK_TIMEOUT_MS` (34 seconds by default). When a backup is available, the primary attempt ends early enough to leave up to 8 seconds of the task budget for backup. A slow RelayRouter usage write waits at most 2 seconds and ends its wait by the primary deadline. The reservation stays in PostgreSQL while the usage write completes. `AI_LOG_FAILURES=true` logs the phase, timings and provider failure category without the user prompt or credentials.

Groq uses `openai/gpt-oss-20b`. The backend reserves estimated prompt tokens plus the maximum completion allowance against the 8,000-token limit, retaining each reservation for 65 seconds. Replicas using the same key and database share reservations. Groq applies the upstream limits across all clients, including clients outside this deployment.

| Setting | Initial release default |
|---|---:|
| `AI_ACCOUNT_DAILY_LIMIT` | 30 actions per registered account per database calendar day |
| `AI_GUEST_ASSESSMENTS_PER_DAY` | 1 assessment per guest identity per UTC assessment start date. Set to 0 to disable. |
| `AI_GUEST_STAGE_ATTEMPTS` | 2 attempts per enabled assessment stage |
| `GROQ_DAILY_REQUEST_LIMIT` | 900 provider requests per UTC day |
| `GROQ_DAILY_PRIORITY_RESERVE` | 90 of those requests reserved for priority actions |
| `GEMINI_DAILY_REQUEST_LIMIT` | 100 provider requests per UTC day |
| `GEMINI_DAILY_PRIORITY_RESERVE` | 10 of those requests reserved for priority actions |

Career Test, Career Match refresh, and final interview grading can use the reserved capacity. Shared provider counters include retries and requests with uncertain outcomes. Requests canceled before dispatch release their reservations. Open the saved result to view it without a quota charge. A new anonymous identity receives its own guest allowance.

Each process also enforces 10 attempts per minute and 1,000 per UTC day by default. These limits are configurable through `AI_MAX_ATTEMPTS_PER_MINUTE` and `AI_MAX_ATTEMPTS_PER_DAY`. The two provider limits are shared across processes using the same PostgreSQL database. Confirm upstream provider limits before rollout. The new ledger counts requests from rollout onward.
