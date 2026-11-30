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
| `GEMINI_API_KEY` | Server-side Gemini key |
| `AI_PRIMARY_PROVIDER` | `groq` |
| `AI_SECONDARY_PROVIDER` | `gemini` |
| `AI_LOCAL_UNLIMITED` | `false` |
| `OPENROUTER_ALLOW_PAID_MODELS` | `false` |
| `CORS_ALLOWED_ORIGINS` | Exact comma-separated HTTPS origins such as `https://app.example.com` for a separate frontend. Leave blank for same-origin hosting. |

Leave `OPENROUTER_API_KEY` unset in production. Keep live-smoke flags unset. Keep TLS certificate verification enabled. CORS controls browser access, and API authentication still applies to protected routes. Local development automatically allows browser origins on `localhost`, `127.0.0.1`, and `[::1]`. Configure any additional development origin explicitly.

Never place backend secrets in a `VITE_*` value. Vite embeds those values in the public frontend build. Set `VITE_API_BASE_URL` during the frontend build to the public HTTPS API origin, or to the frontend HTTPS origin for same-origin routing.

## Database and startup

Back up the intended production database, then run `npm run migrate` from `backend`. Migration `027` creates the shared Groq token reservation table. Migration `028` adds a daily request ledger without changing earlier usage records. Start the API with `npm start` after migration. Production startup checks the required provider configuration, verifies the database connection, and checks for the reservation table before listening.

Build the frontend with `npm run build` and deploy `frontend/dist` with SPA routing. Check `GET /api/health` and `GET /api/careers` through the public endpoint. For separate origins, check that browser preflight allows the deployed frontend origin.

## AI budgets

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
