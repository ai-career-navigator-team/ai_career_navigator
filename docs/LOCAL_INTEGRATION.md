# Local integration configuration

The integration runs on [http://localhost:5173](http://localhost:5173) with the API on [http://localhost:3000](http://localhost:3000). Use Node.js 22+ and PostgreSQL. Run `npm ci` in both packages. Keep credentials in the ignored `backend/.env` or inject them into the backend process. The browser only needs `VITE_API_BASE_URL=http://localhost:3000` before building. Back up the intended database, run `npm run migrate` in `backend`, then restart the backend. Build the frontend with `npm run build` and serve it locally with `npm run preview -- --host localhost --port 5173`.

## Start and stop the demo

From the repository root on the `frontend-integration` worktree, run:

```sh
bash scripts/local-app.sh start
bash scripts/local-app.sh stop
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). The API listens on [http://127.0.0.1:3000](http://127.0.0.1:3000). Startup checks the local PostgreSQL connection, the migration ledger, the Groq and Gemini configuration, and the HTTP endpoints. The checks send no AI requests and apply no migrations. If a migration is pending, back up the database and run `npm run migrate` from `backend`, then start again.

The launcher writes logs under `.local-app/` and stops only the servers it started. Stop and start again to load backend code changes. PostgreSQL runs independently.

## ROR organizations

Set `ORGANIZATION_PROVIDER=ror` and restart the API. Search through `GET /api/jobs/organizations?q=University%20of%20Oxford&language=en`. The adapter searches the Research Organization Registry, which covers universities, research institutions, laboratories, funders and some research-active companies. It is not a comprehensive employer or vacancy directory. Search returns up to 20 provider-ranked records. Chinese display names depend on the registry metadata.

## Adzuna vacancies

Create an application in the [Adzuna API developer portal](https://developer.adzuna.com/) and obtain its application ID and key. Confirm your plan permits the planned use and your intended market is supported. Set `VACANCY_PROVIDER=adzuna`, `ADZUNA_APP_ID`, `ADZUNA_APP_KEY`, and `ADZUNA_COUNTRY` to the two-letter market code (for example `gb` or `us`). Restart the API and open `GET /api/jobs/search?q=software%20engineer`. Add `kind=internship` for internship listings. Results retain provider attribution and destination links. Coverage and request limits are set by Adzuna.

## Resend transactional email

Add and verify a sending domain in [Resend Domains](https://resend.com/domains). Publish the DNS records shown by Resend and wait for verification. Create a sending API key for the verified domain. In the backend set `ACCOUNT_EMAIL_PROVIDER=resend`, `ACCOUNT_EMAIL_FROM` to a sender on that domain, and `RESEND_API_KEY`. Restart and test verification and recovery with a mailbox you control. Run `npm run notifications:deliver` from `backend` to send queued opt-in notifications. Schedule it periodically if continuous delivery is needed.

## Google and Apple sign-in

The current application exposes password sign-in and recovery. The social buttons remain disabled placeholders. Provider registration prepares the credentials for future callback and account-linking work. The redirect paths below are proposed exact values for that implementation and currently have no route.

**Google OAuth.** In [Google Auth Platform](https://console.cloud.google.com/auth), configure Branding, Audience, and test users. Create a Web application client under Clients. Register `http://localhost:3000/api/auth/oauth/google/callback` as the authorized redirect URI and `http://localhost:5173` as the JavaScript origin if using browser-initiated Google Identity Services. Retain the client ID and client secret on the server. A server authorization-code flow would request `openid email profile`, verify state, nonce, token signature, issuer, audience and expiry, and link accounts by the verified Google subject.

**Sign in with Apple.** In [Apple Developer Certificates, Identifiers & Profiles](https://developer.apple.com/account/resources/identifiers/list), enable Sign in with Apple on a primary App ID, then create and associate a Services ID. Register an owned HTTPS domain and the exact return URL `https://<verified-domain>/api/auth/oauth/apple/callback`. Apple web callbacks cannot use localhost or an IP address. Create a Sign in with Apple key and retain the team ID, Services ID, key ID and private key server-side. These inputs are used to sign Apple's client-secret JWT. The callback must accept Apple's form POST and verify state, nonce, token signature, issuer, audience and expiry before linking by Apple subject. Apple developer access and the verified HTTPS callback remain external prerequisites. No enrollment or deployment is needed for password-based local testing.

## Profile photos and AI

The API calls the ImageMagick 7 `magick` executable on its PATH. Run `magick -version` to confirm. The API accepts JPEG, PNG, and WebP up to 5 MiB and saves sanitized JPEG thumbnails. Profile-photo operation also requires the authenticated account routes and their migrations.

Résumé translation is a request-scoped preview. Select the target language in International Format, review the excerpt, explicitly consent, and request translation. The panel keeps the source text on provider failure and never overwrites the saved résumé. Career Match, Skills, Roadmap, and Interview evaluation accept an independently consented saved résumé and display request-scoped guidance. The local integration uses Groq with Gemini as the backup. See the backend API guide for quotas and failure responses.
