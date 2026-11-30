# AI Career Navigator AI stabilization

**Baseline** `frontend-integration` at `b5f3aba`, with the backend changes described below.

**OpenRouter metadata checked** 30 November 2026 UTC. Public catalog and endpoint metadata and authenticated account metadata were retrieved with GET requests. All generation during this review used synthetic fixtures.

## 1. Failure audit

| Failure | What the source or evidence established |
| --- | --- |
| Provider HTTP 503 | The service classified 5xx as `service_unavailable`. OpenRouter requested schema and reasoning support, set zero price ceilings, and disabled its own provider failover. Each default free model has one structured-output endpoint in the public inventory. Capacity or the absence of an eligible route can prevent a completion. The public status snapshot cannot identify which cause applied to a specific past request. |
| Provider HTTP 429 | OpenRouter and Gemini can rate-limit independently of the application. The shared service also has process spacing and rolling limits, PostgreSQL account/guest limits, and an OpenRouter UTC daily request cap. These have distinct fallback reasons. Git history shows that three interview follow-ups once risked consuming allowance needed for final feedback. The existing two-attempt headroom was preserved. Commits `c586dfb` and `1ccdcb9` added headroom and grounded feedback validation. |
| Timeout and connectivity | The original request timer aborted generation, while a slow provider or user quota reservation could outlast the task deadline or leave too little time to send. Gemini uses the installed SDK’s custom fetch and a server-configured Undici HTTP(S) proxy when set. The SDK is configured for one attempt. Malformed proxy URLs, unreachable proxy/DNS, and provider failures are different conditions. No live Gemini or proxy generation was performed, and the available evidence does not tie a specific past failure to an address, proxy configuration, or regional rule. |
| Invalid or incomplete output | Providers received schemas and feature validators checked evidence and localized data. The shared service parsed JSON but had no uniform schema gate. Gemini and Ollama could return valid-looking content after length termination. A Chat Completions error envelope could lose its usage metadata. |
| Retry and fallback | The OpenRouter branch filtered out Gemini, Ark, and generic secondaries whenever OpenRouter appeared in the configuration. Permanent HTTP failures could advance to another provider. A short upstream cooldown could still trigger a retry within that cooldown’s request loop. The guest configuration could also raise a single task’s attempt limit far above the intended small default. |
| Spending and reservations | OpenRouter supported only explicit zero-price variants. Its ledger already stored request counts, token usage, and reported cost. Missing usage could obscure what was billed. The existing account and guest ledgers reserve attempts, while the provider ledger independently reserves the ability to send. If the database finishes an account reservation after the task expires, keeping the user’s attempt charged is conservative. |
| Availability and region | The authenticated key and user-model endpoints both responded. The candidates below appeared in the user-model list. The key reported free-tier status, a configured key limit, and positive remaining key allowance. Catalog visibility and remaining key allowance do not establish paid billing eligibility or inference availability in the deployment region. No billing region or inference acceptance was confirmed. |

Most provider failures surface as feature-level `fallback` or `unavailable` results. An HTTP 503 sent by the application can have other causes, such as missing configuration or migrations. The review verified the source paths and reproduced failure classes with mocks. Historical upstream response bodies were unavailable. [AI service](../../backend/src/services/ai-service.js) · [Provider adapters](../../backend/src/services/ai-providers.js) · [OpenRouter routing documentation](https://openrouter.ai/docs/guides/routing/provider-selection)

## 2. Architecture and changes

The shared service still coordinates provider selection, per-attempt reservations, timeouts, and caching. It serves Career Test enrichment and Career Match explanations, résumé guidance and translation, scored CV evidence, Roadmap milestones, skills and challenge guidance, interview follow-ups and evaluation, opportunity analysis, and the Assistant. Deterministic ranking, adaptive questions, profession and specialization matching, account ownership, résumé consent, Roadmap persistence, the database schema, and public API contracts remain in their existing modules.

- Centralized OpenRouter model IDs and pricing policy in `ai-config.js`. The primary provider runs first, the explicit secondary provider runs next, and the remaining OpenRouter model follows if there is an attempt left. Without an explicit secondary, the two OpenRouter model entries keep their existing order. Explicit `none` disables the corresponding slot.
- The shared service caps each task at three outbound attempts, with smaller limits for feature calls that already specify them. OpenRouter has one attempt per model. Retryable conditions include network failures, timeouts, 429s, 5xx responses, and malformed or invalid output. If a backup is available, rejected output proceeds to the next eligible provider. Permanent HTTP failures and content blocks stop the task. Provider cooldowns honor a supplied `Retry-After` and use the existing default for 429 without a header.
- Every accepted provider response passes JSON parsing, Ajv schema validation, and its feature-specific validator. Truncation and provider refusals are handled before accepting output. Existing validators still enforce evidence references, known careers and catalog items, rubric constraints, and consented input. Product-level prose checks reduce unsupported claims. They cannot prove every free-text statement is grounded.
- Added optional sanitized failure logging with provider type, failure category, and HTTP status. No prompt, reply, provider error body, user ID, URL, or secret is printed.
- Free routes retain a zero price ceiling. Paid OpenRouter routes require explicit opt-in, positive input/output ceilings, and a positive UTC daily spend cap. Atomic PostgreSQL reservations use the existing OpenRouter ledger and the same daily request cap across free and paid models. Missing billing data retains the conservative reservation. A reported charge above its reservation is recorded and the result is discarded. The backend cap is a reservation guard. OpenRouter’s key spend limit is the upstream protection for unexpected billing and requests made outside this backend.
- Added a second, explicit opt-in for a paid smoke test. The repository defaults stay on the existing free models. Current credentials and live configuration were left untouched.

## 3. OpenRouter model evaluation

Catalog prices are standard USD per million input/output tokens. Actual eligible endpoint prices vary, with some time-based rates and cache discounts. Context is the model-level advertised limit. Endpoint counts below are entries advertising both structured outputs and reasoning control, including provider variants. Public last-30-minute uptime is a snapshot.

| Candidate | Input / output | Context | Routing and quality evidence |
| --- | --- | --- | --- |
| **Primary candidate** `deepseek/deepseek-v4.1-flash` | $0.051 / $0.567 | 1,048,576 | 33 matching endpoint entries, with 32 reporting 100% recent uptime and one without a measurement. Many distinct hosts give operational options. The model is a reasonable candidate for bilingual explanations and evidence-grounded guidance. Career Navigator response quality has not been measured with this model. |
| **Backup candidate** `minimax/minimax-m3.1-flash` | $0.15 / $0.60 | 1,048,576 | 11 matching entries. Eight reported 100%, Fireworks reported about 90.5%, and two had no measurement. A different model family reduces model-specific failure correlation. The catalog describes task capability. English and Chinese quality on our schemas remains untested. |
| `deepseek/deepseek-v4.1-flash-1017` | $0.30 / $1.20 | 1,048,576 | Explicit dated snapshot with broad routing, including one entry reporting about 43.3% uptime. It costs more at catalog rates and shares the primary’s model family. |
| `google/gemini-3.1-flash-lite` | $0.25 / $1.50 | 1,048,576 | Six matching entries all reported 100% in the window, across Google and Google AI Studio. An independent model family with fewer host choices than DeepSeek. This is the OpenRouter model ID. The direct Gemini adapter uses `gemini-3.1-flash-lite`. |
| Current free defaults | $0 / $0 | NVIDIA 1,000,000 and Baidu 1,024,000 | Each showed one matching endpoint and 100% in the snapshot. Useful for zero-credit operation, with limited host diversity and free-tier quota exposure. |

**Recommendation.** Keep the free configuration for the current key. If paid access is enabled, pilot DeepSeek V4.1 Flash as primary and MiniMax M3.1 Flash as backup. The recommendation prioritizes structured-output eligibility, public endpoint diversity, and separate model families. Both models still share OpenRouter and the same key, so a router outage or account-wide limit can affect both. A configured Ollama, Gemini, Ark, or compatible endpoint can provide a second transport. Confirm that deployment’s billing access, region and data-handling rules, and sample both languages before serving real user data. [DeepSeek V4.1 Flash](https://openrouter.ai/deepseek/deepseek-v4.1-flash) · [MiniMax M3.1 Flash](https://openrouter.ai/minimax/minimax-m3.1-flash) · [DeepSeek 1017](https://openrouter.ai/deepseek/deepseek-v4.1-flash-1017) · [Gemini 3.1 Flash Lite](https://openrouter.ai/google/gemini-3.1-flash-lite)

## 4. Career Test token and cost estimate

Two complete 25-question v2 guest Career Tests ran through the actual Express assessment flow with PostgreSQL and a controlled synthetic provider. Both produced validated enrichment. Each used one final enrichment request and no AI calls for adaptive question selection. The measurement used the offline `o200k_base` tokenizer on the actual serialized messages and response schema, and on the matching synthetic JSON completion. Provider tokenizer and message/schema accounting will differ. These are measured proxy counts and estimated costs, with no charge incurred.

| Test | Input / output tokens | DeepSeek at catalog price | MiniMax at catalog price |
| --- | --- | --- | --- |
| English v2 | 4,885 / 412 | $0.000483 | $0.000980 |
| Simplified Chinese v2 | 5,196 / 431 | $0.000509 | $0.001038 |

At the example routing ceilings of $0.20 input and $0.80 output per million tokens, using the 2,600-token completion limit and the measured prompt counts gives about **$0.00306 to $0.00312 for one attempt**, or **$0.00611 to $0.00624 for two attempts**. The database reserves with a more conservative UTF-8 byte estimate plus overhead. Actual billing can vary with prompt length, endpoint and tokenizer. V1 can also use a clarification request. Career Match refresh and other features are separate. No live provider token totals are available for these candidate models.

## 5. Configure and verify

Install dependencies and apply the existing migrations before restarting the backend. Use a populated development database for deterministic assessment and personal data workflows. [Database setup](../../README.md#backend-and-local-postgresql)

### Current zero-credit mode

Set the following in the ignored `backend/.env` and set `OPENROUTER_API_KEY` there using the local credential. Keep `DATABASE_URL` and `AUTH_TOKEN_SECRET` configured as usual.

```dotenv
AI_PRIMARY_PROVIDER=openrouter
AI_SECONDARY_PROVIDER=none
OPENROUTER_MODEL=nvidia/nemotron-3.5-super-vl:free
OPENROUTER_FALLBACK_MODEL=baidu/ernie-5.5-flash-preview:free
OPENROUTER_DAILY_REQUEST_LIMIT=50
OPENROUTER_ALLOW_PAID_MODELS=false
```

### Paid pilot configuration

Use this only after enabling paid billing for the intended OpenRouter account and setting a low spending limit on its key. `200000` and `800000` correspond to $0.20 and $0.80 per million tokens. `100000` is $0.10 of reserved or reported spend per UTC day across backend instances sharing the database.

```dotenv
AI_PRIMARY_PROVIDER=openrouter
AI_SECONDARY_PROVIDER=none
OPENROUTER_MODEL=deepseek/deepseek-v4.1-flash
OPENROUTER_FALLBACK_MODEL=minimax/minimax-m3.1-flash
OPENROUTER_ALLOW_PAID_MODELS=true
OPENROUTER_MAX_INPUT_COST_MICROS_PER_MILLION=200000
OPENROUTER_MAX_OUTPUT_COST_MICROS_PER_MILLION=800000
OPENROUTER_DAILY_SPEND_LIMIT_MICROS=100000
OPENROUTER_DAILY_REQUEST_LIMIT=20
```

To select another transport, set `AI_PRIMARY_PROVIDER` or `AI_SECONDARY_PROVIDER` to `gemini`, `ollama`, `ark`, or `openai-compatible` and supply the corresponding environment-template settings. Direct Gemini uses `GEMINI_API_KEY`, optional `GEMINI_MODEL`, and optional `GEMINI_HTTP_PROXY`. Ark has its own spend settings. External billing for direct Gemini or a generic endpoint is governed by those services and key settings. The OpenRouter spend cap covers OpenRouter. Optional operational knobs include `AI_ACCOUNT_DAILY_LIMIT`, `AI_GUEST_STAGE_ATTEMPTS`, `AI_MAX_ATTEMPTS_PER_MINUTE`, `AI_MAX_ATTEMPTS_PER_DAY`, `AI_MIN_REQUEST_INTERVAL_MS`, `AI_ATTEMPT_TIMEOUT_MS`, `AI_TASK_TIMEOUT_MS`, and `AI_LOG_FAILURES`. [Environment template](../../backend/.env.example)

From the repository root, use separate terminals for the server and frontend.

```sh
cd backend
npm ci
npm run migrate
npm start
```

```sh
cd frontend
npm ci
VITE_API_BASE_URL=http://localhost:3000 npm run dev
```

For regression tests, export `DATABASE_URL` for a disposable migrated and seeded database. Clear live-test flags before running the tests below.

```sh
cd backend
env -u RUN_OPENROUTER_LIVE_TEST -u RUN_OPENROUTER_PAID_LIVE_TEST -u RUN_ARK_LIVE_TEST \
  DOTENV_CONFIG_PATH=/dev/null RUN_SKILLS_POSTGRES_TEST=1 npm test -- --test-concurrency=1
```

```sh
cd frontend
npm test
npm run build
```

From `backend`, run `RUN_OPENROUTER_LIVE_TEST=1 npm run test:openrouter-live` only when intentionally checking the configured free primary. The paid primary also requires `RUN_OPENROUTER_PAID_LIVE_TEST=1` on the same command. The smoke script sends one synthetic bilingual JSON request with fallback disabled and verifies recorded tokens and cost. To verify the backup independently, set `OPENROUTER_MODEL` to that model for the smoke command. Test full Career Tests in both languages, then check Roadmap, résumé consent, Interview, and Assistant responses before deploying to users. Use `AI_LOG_FAILURES=true` temporarily to distinguish HTTP, transport, and validation failures. [Smoke script](../../backend/scripts/openrouter-live-test.js)

## 6. Verification and remaining limitations

- Backend tests passed **103**, failed **0**, skipped **0** with disposable PostgreSQL and mocked providers. The suite includes the two opt-in smoke entry points, which printed opt-in instructions and made no inference requests. An earlier run exposed two fixture assumptions, a microtask timing assertion and a quota test that omitted its validator. Both were corrected.
- Frontend tests passed **23**, failed **0**, skipped **0**. Production build passed with the existing My Profile bundle-size warning.
- Real inference, paid billing, deployment-region acceptance, and candidate-model bilingual quality remain open. This task sent zero inference requests. The provider checkout uses free catalog/account metadata and offline fixtures.
- Provider cooldowns and cache live per process. Spending reservations use the shared database. A reservation is retained after an ambiguous timeout, missing billing, or failed settlement. A new UTC day opens the next ledger budget. Provider-side key limits should cover cross-process and outside traffic.
- Browser UI and business logic were left unchanged. Validation changes can raise fallback frequency if an upstream route routinely returns nonconforming JSON. Feature responses continue to distinguish fallback and unavailable data.

## Follow-up

For the current DeepSeek and MiniMax settings, local testing mode, and Career Test verification, see the [DeepSeek and Career Test report](DEEPSEEK_CAREER_TEST_REPORT.md).

## Follow-up verification on frontend-integration

The backend now loads its own `backend/.env` regardless of the launch directory.
An exported variable still takes precedence. `DOTENV_CONFIG_PATH` can select a
different file. The committed free defaults and paid-model safeguards are unchanged.

A model-route HTTP 404 can advance to the next configured model. Authentication and
billing failures have distinct reasons and stop the request. The account quota now
reserves one unit per user action, including actions that need a backup model. Guest
and upstream attempt limits still apply per attempt. Interrupted paid requests
remain charged to the local budget if their outcome is unknown, and a paid timeout
or network failure does not automatically trigger another potentially billable
completion. OpenRouter still enforces price ceilings on every outbound request.

Run the following from the checkout with the backend's existing credentials and
PostgreSQL configuration. Each command sends at most one live completion. The
fallback test simulates the initial 503 locally and sends the backup completion
through OpenRouter. A fallback smoke test also independently exercises the backup
model, so running both backup commands is optional when minimizing spend.

```sh
cd backend
RUN_OPENROUTER_LIVE_TEST=1 RUN_OPENROUTER_PAID_LIVE_TEST=1 OPENROUTER_SMOKE_MODE=primary npm run test:openrouter-live
RUN_OPENROUTER_LIVE_TEST=1 RUN_OPENROUTER_PAID_LIVE_TEST=1 OPENROUTER_SMOKE_MODE=backup npm run test:openrouter-live
RUN_OPENROUTER_LIVE_TEST=1 RUN_OPENROUTER_PAID_LIVE_TEST=1 OPENROUTER_SMOKE_MODE=fallback npm run test:openrouter-live
```

This checkout did not have an OpenRouter key, and a public API request from the
workspace failed at the outbound CONNECT proxy with HTTP 403. All three smoke
modes stopped at the missing-key check. Upstream inference HTTP statuses, model
access, billing eligibility, and live output quality remain unverified. The model
IDs in the earlier catalog audit are candidates, subject to the current account's
routing and billing access.

Career Test and Career Match use AI to enrich deterministic rankings. My Skills,
Skill Development, Interview Simulator, Roadmap, Assistant and résumé guidance,
translation and CV analysis already invoke the shared provider service for
their AI paths. Learning Hub's existing resource recommendations use catalog
skills and profession filters. There is no AI generation path to restore there.
