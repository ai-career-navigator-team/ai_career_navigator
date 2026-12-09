# Production deployment

Serve the frontend over HTTPS. Route same-origin `/api` requests to the backend or use a separate HTTPS API hostname. Terminate TLS at the hosting platform or reverse proxy and keep the Express listener behind it.

## Backend environment

Set these values in the deployment platform. Inject credentials from its secret store.

| Setting | Production value |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | Port assigned by the hosting platform |
| `DATABASE_URL` | Production PostgreSQL connection string with the database provider’s TLS and CA settings |
| `AUTH_TOKEN_SECRET` | Dedicated random signing secret of at least 32 bytes, shared by backend instances |
| `GROQ_API_KEY` | Server-side Groq key |
| `AI_PRIMARY_PROVIDER` | `openai-compatible` |
| `AI_SECONDARY_PROVIDER` | `groq` |
| `AI_OPENAI_COMPATIBLE_BASE_URL` | HTTPS API root supplied by RelayRouter, including its version path and omitting `/chat/completions` |
| `AI_OPENAI_COMPATIBLE_MODEL` | `deepseek-v4.1-flash` |
| `AI_OPENAI_COMPATIBLE_API_KEY` | Server-side RelayRouter key |
| `AI_OPENAI_COMPATIBLE_MAX_INPUT_COST_MICROS_PER_MILLION` | Positive integer price ceiling for one million input tokens, in USD millionths |
| `AI_OPENAI_COMPATIBLE_MAX_OUTPUT_COST_MICROS_PER_MILLION` | Positive integer price ceiling for one million output tokens, in USD millionths |
| `AI_OPENAI_COMPATIBLE_DAILY_SPEND_LIMIT_MICROS` | Positive integer UTC daily cap for the RelayRouter route, in USD millionths |
| `AI_LOCAL_UNLIMITED` | `false` |
| `OPENROUTER_ALLOW_PAID_MODELS` | `false` |
| `CORS_ALLOWED_ORIGINS` | Exact comma-separated HTTPS origins such as `https://app.example.com` for a separate frontend. Leave blank for same-origin hosting. |

Leave `OPENROUTER_API_KEY` unset in production. Keep live-smoke flags unset. Keep TLS certificate verification enabled. CORS controls browser access, and API authentication still applies to protected routes. Local development automatically allows browser origins on `localhost`, `127.0.0.1`, and `[::1]`. Configure any additional development origin explicitly.

For rollback to the Groq/Gemini profile, set `AI_PRIMARY_PROVIDER=groq` and `AI_SECONDARY_PROVIDER=gemini` and supply `GEMINI_API_KEY`.

Never place backend secrets in a `VITE_*` value. Vite embeds those values in the public frontend build. Set `VITE_API_BASE_URL` during the frontend build to the public HTTPS API origin, or to the frontend HTTPS origin for same-origin routing.

## Database and startup

Back up the intended production database, then run `npm run migrate` from `backend`. Migrations `027` and `028` create the shared provider ledgers, `038` adds the RelayRouter cost ledger, and `039` adds device sessions and retirement records for legacy access tokens. Start the API with `npm start` after migration. Production startup checks provider configuration and the required tables for AI and authentication before listening.

Build the frontend with `npm run build` and deploy `frontend/dist` with SPA routing. Check `GET /api/health` and `GET /api/careers` through the public endpoint. For separate origins, check that browser preflight allows the deployed frontend origin.

## Device sessions

Deploy the matching frontend with the API. Access tokens live in browser memory and expire after 15 minutes. Browser storage holds the device session identifier. The refresh cookie is HttpOnly and production uses Secure, SameSite=None and Partitioned to support HTTPS frontend and API on separate sites. The frontend opts into credentials for session API requests using `X-Career-Session: 1`. Ensure the frontend origin is in `CORS_ALLOWED_ORIGINS` for a separate API host. If a supported browser blocks the cross-site cookie, use same-origin `/api` routing.

Ordinary and guest sessions expire after 14 days on the server and use a browser-session cookie. Remember Me uses a persistent cookie and a 30-day session. Concurrent refreshes within 10 seconds can receive the same rotated cookie. Replay outside that window revokes the device session. Signing out a device prevents its access and refresh tokens from accessing the API. Password or email changes invalidate all sessions for that account. A valid bearer issued before this change is exchanged by the frontend for a device session while retaining the same user and guest assessment data.

## AI budgets

RelayRouter reserves the estimated input cost and the full completion allowance in PostgreSQL before dispatch. Replicas using the same database share the UTC daily cap. Reservations remain charged to the local budget after dispatch, including when usage is missing or the outcome is uncertain. Reported overages increase the accounted amount and the application uses Groq for that request if eligible. Set price ceilings from the contracted route and enforce a spending limit at RelayRouter as well. The backend ledger controls dispatch using estimates and cannot cap the provider's invoice.

Within the existing task and account quotas, the application uses Groq when RelayRouter is unavailable, returns invalid output, or has no remaining budget. An interrupted request keeps its RelayRouter reservation and can use Groq without retrying the paid request. A provider content refusal ends the AI attempt without sending the prompt to Groq.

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
