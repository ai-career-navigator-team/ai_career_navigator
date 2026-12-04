# Production deployment

Serve the frontend over HTTPS. Route same-origin `/api` requests to the backend or use a separate HTTPS API hostname. Terminate TLS at the hosting platform or reverse proxy and keep the Express listener behind it.

## Vercel Hobby, Render Free, and Supabase Free

The repository includes `frontend/vercel.json` for React Router deep links and `render.yaml` for the backend service. In Vercel, set the project root directory to `frontend`, use the Vite framework preset, and set `VITE_API_BASE_URL` to the Render service's HTTPS origin, such as `https://ai-career-api.onrender.com`. Use Node.js 22 for the Vercel build. The integration branch `deployment/render-runtime` is excluded from Vercel Git-triggered deployments. The frontend value is public and must not contain backend credentials.

Create an empty Supabase project and use its PostgreSQL connection URI for `DATABASE_URL`. Prefer the Supabase session pooler URI when the Render service cannot reach the project's direct IPv6 endpoint. Use the session pooler on port 5432 with `sslmode=verify-full`. Upload the Supabase CA as a Render secret file named `supabase-ca.crt` and append `sslrootcert=%2Fetc%2Fsecrets%2Fsupabase-ca.crt` to the URI query. Enable SSL enforcement and disable the unused Supabase Data API. Initialize only the new empty database by applying `backend/database/schema.sql`, `backend/database/seed.sql`, and `backend/database/seed-expansion.sql` in that order, then run `npm run migrate` from `backend`. This produces the career catalog and applies all versioned migrations. Do not run the base schema and seeds against an existing database. Import any existing user data as a separate, reviewed migration before directing users to the new database.

Set Render's `CORS_ALLOWED_ORIGINS` to the exact HTTPS Vercel production origin, without a trailing path or slash. Add the Vercel preview origin only if preview deployments should call the production API. Render assigns `PORT` and the Blueprint sets `HOST=0.0.0.0`. Automatic deploys are disabled; the service blueprint preserves the active Groq primary and Gemini fallback and leaves OpenRouter disabled. Supply the database URI, a random `AUTH_TOKEN_SECRET` of at least 32 bytes, and both AI provider keys as Render secrets.

Render Free services sleep when idle and can take time to wake. Supabase Free projects can pause after inactivity and have a limited database allocation. These limits can make the first request slow or temporarily unavailable. Confirm that the intended use complies with Vercel Hobby terms before publishing.

The Render Docker image installs Debian Trixie's ImageMagick 7 with JPEG, PNG, and WebP support, plus Python 3 and Poppler's `pdftotext` and CJK mappings for résumé uploads. The image verifies these binaries and image formats during build. Structured résumé editing does not depend on document extraction.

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

## Railway backend and Cloudflare Pages

- Connect the Railway service to `deployment/render-runtime`. Set Root Directory to `/backend` and use its `Dockerfile` with the default image command. Clear any custom build or start command and leave the pre-deploy command empty. Keep the Render Blueprint for Render services.
- Use `NODE_ENV=production` and `HOST=0.0.0.0` (both have image defaults). Let Railway inject `PORT`. Set the healthcheck to `/api/health` and generate a public HTTPS domain under Networking. If specifying a target port explicitly, match it to `PORT`.
- For Supabase, copy the **session pooler** host and user from Connect, and use port `5432`. Set `DATABASE_URL` to `postgresql://postgres.<project-ref>:<url-encoded-password>@<session-pooler-host>:5432/postgres?sslmode=verify-full`. Set `DATABASE_SSL_CA` to the downloaded CA certificate with actual PEM line breaks. Omit `sslrootcert` and other TLS URL options with this variable. The Render `/etc/secrets/` path is platform-specific. If you already provision a readable CA file on Railway, the existing `sslrootcert` URL option remains supported when `DATABASE_SSL_CA` is unset.
- Set `AUTH_TOKEN_SECRET`, `GROQ_API_KEY`, and `GEMINI_API_KEY` in Railway Variables. Set `AI_PRIMARY_PROVIDER=groq`, `AI_SECONDARY_PROVIDER=gemini`, `AI_LOCAL_UNLIMITED=false`, and `OPENROUTER_ALLOW_PAID_MODELS=false`. Leave live-test flags unset and keep TLS verification enabled.
- Set `CORS_ALLOWED_ORIGINS` to the exact Cloudflare Pages production HTTPS origin. In Pages keep production branch `main`, project root `frontend`, build command `npm run build`, and output `dist`. Set production `VITE_API_BASE_URL` to Railway's HTTPS origin and rebuild Pages after the API is ready.
- Startup checks the current connection and the visibility of both quota tables. If PostgreSQL connects but the tables are reported missing, use the same endpoint, role and database from a trusted shell to check `current_database()`, `current_user`, `current_setting('search_path')`, and `to_regclass('groq_token_reservations')` / `to_regclass('ai_provider_daily_requests')`. Run no migrations if the intended database is already current. After startup, verify both `/api/health` and the database-backed `/api/careers`.
