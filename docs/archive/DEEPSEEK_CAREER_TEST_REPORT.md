# DeepSeek integration and Career Test verification

Reviewed 30 November 2026 on `frontend-integration` at `b5f3aba`, with the prior stabilization changes present in the working tree. The active local configuration uses the existing free OpenRouter models. Model and account checks used GET requests. Generation tests used fixtures. Paid inference requests and credit top-ups were zero. [Prior AI stabilization report](AI_STABILIZATION_REPORT.md)

## OpenRouter model preparation

| Role | Model ID | Lowest active structured endpoint seen, USD per million input / output tokens | Advertised context and routing |
| --- | --- | --- | --- |
| Primary | `deepseek/deepseek-v4.1-flash` | Wafer, **$0.051 / $0.567** | Up to 1,048,576 tokens. Several active endpoints advertise structured output and reasoning controls. |
| Backup | `minimax/minimax-m3.1-flash` | Inferact vLLM, **$0.075 / $0.30** | Up to 1,048,576 tokens. The $0.15 / $0.60 tier also had several active endpoints. One listed endpoint showed degraded status. |

The authenticated model list included both IDs, and the key metadata identified the account as free tier. The public endpoint list describes advertised capabilities and spot prices. Paid billing eligibility, actual regional routing, latency and bilingual output quality still require an authorized inference check. DeepSeek has several routing options under the sample ceilings. MiniMax supplies a different model and multiple eligible routes when the primary fails transiently. [DeepSeek endpoint metadata](https://openrouter.ai/api/v1/models/deepseek/deepseek-v4.1-flash/endpoints) · [MiniMax endpoint metadata](https://openrouter.ai/api/v1/models/minimax/minimax-m3.1-flash/endpoints)

The backend requests JSON Schema output, reasoning disabled, required parameter support, and an explicit ceiling for input, output and request prices. Each OpenRouter model gets at most one attempt per task. The application can try MiniMax after a transient failure or invalid response, within the shared task timeout. Credential, permission and other non-transient failures return the applicable fallback. A mocked HTTP 503 on DeepSeek exercised the MiniMax route and returned valid bilingual JSON under the same schema and ceilings. [Configuration](../../backend/src/services/ai-config.js) · [OpenRouter adapter](../../backend/src/services/openai-compatible.js) · [Failover test](../../backend/test/openrouter.test.js)

### Activate paid access after authorization

1. In OpenRouter, confirm that paid inference is available for the account and billing location. Use a capped test key and a manually funded balance. Leave automatic top-ups off.
2. Stop the local backend. Set `OPENROUTER_API_KEY` in the ignored `backend/.env`. Put the following settings in that file, replacing any existing values for the same keys. The example turns the quota bypass off for the initial paid verification.

```dotenv
NODE_ENV=development
AI_LOCAL_UNLIMITED=false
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

3. From the repository root, apply the existing migrations and restart the backend. Start the frontend in another terminal. The default frontend API URL is `http://localhost:3000`. If the backend port differs, set `VITE_API_BASE_URL` in the frontend environment to the matching URL.

```sh
npm --prefix backend run migrate
npm --prefix backend run dev
```

```sh
npm --prefix frontend run dev
```

4. With authorization for paid inference, run the following from `backend`. Each command makes at most one synthetic bilingual request. The smoke script isolates the chosen model and checks the recorded usage. Finish an English and a Simplified Chinese Career Test with synthetic answers after both smoke tests pass. Inspect `personalization.status`, `provider`, `model`, `cached` and any fallback reason.

```sh
AI_LOCAL_UNLIMITED=false OPENROUTER_MODEL=deepseek/deepseek-v4.1-flash \
  RUN_OPENROUTER_LIVE_TEST=1 RUN_OPENROUTER_PAID_LIVE_TEST=1 npm run test:openrouter-live

AI_LOCAL_UNLIMITED=false OPENROUTER_MODEL=minimax/minimax-m3.1-flash \
  RUN_OPENROUTER_LIVE_TEST=1 RUN_OPENROUTER_PAID_LIVE_TEST=1 npm run test:openrouter-live
```

5. To return to free local testing, set `OPENROUTER_ALLOW_PAID_MODELS=false`, restore `nvidia/nemotron-3.5-super-vl:free` as primary and `baidu/ernie-5.5-flash-preview:free` as backup, and restart the backend. Use `AI_LOCAL_UNLIMITED=true` for free local testing as needed. An empty `AI_SECONDARY_PROVIDER` or `none` leaves OpenRouter’s model backup next in the application routing order. [Environment template](../../backend/.env.example) · [Smoke script](../../backend/scripts/openrouter-live-test.js)

### Estimated cost per complete Career Test

One English and one Simplified Chinese 25-answer synthetic assessment each sent one request to an offline fixture. Counting the captured messages and response schema with a local reference tokenizer gave **4,909 input / 417 output** tokens for English and **5,174 input / 436 output** for Chinese. The fixture completion illustrates size. Provider tokenizers, endpoint selection and actual completion lengths will determine the bill.

| Rates used | English | Simplified Chinese |
| --- | ---: | ---: |
| DeepSeek at $0.051 / $0.567 per million | $0.000487 | $0.000511 |
| MiniMax at $0.075 / $0.30 per million | $0.000493 | $0.000519 |
| MiniMax at $0.15 / $0.60 per million | $0.000987 | $0.001038 |
| Example price ceilings, using the full 2,600-token completion allowance | $0.003062 | $0.003115 |

At the example ceilings, two maximum-length attempts for these prompts would cost about **$0.0061–$0.0062**. The production ledger reserves from a conservative UTF-8 byte estimate. Career Match refresh and AI use on other pages have separate costs. [Spending ledger](../../backend/src/services/ai-usage.js) · [Assessment prompt assembly](../../backend/src/services/gemini.js)

## Assessment and Career Match findings

| Area | Confirmed cause or behavior |
| --- | --- |
| Sessions | Start created a new UUID, and answers were scoped to the owner and current question. The repeated content came from the same bank and selection rules. The old selector had no per-owner exposure history. |
| Question choice | The old default used fixed opening prompts, several single-candidate slots, capped positive tag counts and bank-order tie-breaking. Profile preferences and uncertainty could alter relatively few branches. |
| Ranking | The previous ranker rewarded accumulated overlap with generic tags across unrelated roles. Most everyday options supplied little direct field evidence. The constant base score also gave low-evidence roles a positive relative score. Legal research and spatial design fixtures exposed this directly. |
| Cache and saved matches | The frontend reads the latest completed assessment match. Starting a new draft leaves that saved match current until completion. Refresh reranks the latest saved answers against the catalog and generates fresh guidance when applicable. The five-minute AI cache keys successful enrichment by user, provider/model and full request payload. The reproduced overlap and ranking failures occurred with providers disabled. |
| AI context and fallback | Default v2 questions are authored bank questions. AI describes the deterministic shortlist at completion or refresh. The previous citation check allowed an explanation to reference any supplied assessment evidence ID. The new flow checks assessment and skill citations against each role’s evidence. The API reports `personalization.status: fallback` and a reason when AI is unavailable, and `status: ai` with the provider and model for accepted enrichment. The interface already distinguishes those statuses. |

New drafts retain 25 questions across five phases and use the same mix of seven scenarios, six multiple-choice questions, five yes/no/unsure prompts, four preference scales and three open-ended questions. The opening covers personal activities across the ten catalog fields. Later prompts use earlier choices, profile hints, uncertainty and conflicting answers. A supported field gets a concrete task comparison. An undecided path retains a broader comparison. Recent question exposure influences retakes without random selection. Older drafts keep their original progression and completed assessments keep their stored results. [Draft routes](../../backend/src/routes/assessment.js) · [Adaptive selection](../../backend/src/services/assessment-progression.js) · [Bilingual question bank](../../backend/src/services/assessment-directions.js)

The ranker evaluates every active profession. Confirmed field interests and selected tasks help separate roles inside and across fields. Shared catalog tags carry less weight, and missing positive evidence can produce a zero score. The response includes catalog directions and specializations, professions, source-labeled evidence, skill gaps and a practical first step. Match percentages and trait scores are relative indicators. Skill gaps distinguish missing records from below-target recorded levels. Catalog education and credentials remain separate from what a user has reported. [Scoring](../../backend/src/services/assessment.js) · [Evidence and next steps](../../backend/src/services/career-match-evidence.js) · [Career Match](../../backend/src/services/career-match.js)

## Verification

Ten synthetic profiles completed the default flow through the actual HTTP API against a fresh PostgreSQL catalog with **341 active professions**. Five used authenticated accounts in English and five used guest sessions in Simplified Chinese. The comparison ran the same profile response strategy through the previous selector and ranking rules. All ten revised results placed the intended field first. Each profile had a different first-ranked profession, and each shortlist contained a profile-relevant role in the top three.

Average question overlap across the 45 pairs dropped from **18.60 to 13.13 of 25**. The evaluation checks question IDs. Related questions can still cover the same topic. It also checks phase order, bilingual options, mid-test resume, fresh drafts on retake, deterministic output, and evidence, skill gaps and next steps. A finished same-account retake changed the latest match from software to legal research and preserved the earlier saved result. A separate mocked refresh accepted a role-specific citation, filtered a mismatched citation, and preserved profession order.

Trait values appear as analytics, creativity, people, structure and autonomy, in that order. Each value is relative to the strongest signal within that assessment.

| Profile | Language | Previous top profession | Updated top profession | Top specialization as returned | Traits before → after |
| --- | --- | --- | --- | --- | --- |
| Software | en | Data Scientist | Software Engineer | Application development | 0/0/0/0/100 → 0/20/0/10/100 |
| Visual design | zh-CN | Visual Merchandiser | Graphic Designer | 品牌识别 | 0/100/0/0/0 → 0/100/0/0/0 |
| Legal research | en | Librarian | Paralegal | Corporate filings | 100/0/0/0/0 → 100/0/0/0/0 |
| Health education | zh-CN | Physicist | Clinical Research Coordinator | 临床试验运营 | 100/0/0/0/0 → 100/0/13/0/0 |
| Mental health | en | Community Health Worker | Peer Support Specialist | Recovery support | 0/0/100/0/0 → 0/0/100/0/0 |
| Financial planning | zh-CN | Bank Teller | Financial Analyst | 企业财务规划 | 100/0/0/17/0 → 100/0/0/27/0 |
| Teaching | en | Customer Service Representative | Elementary School Teacher | Early grades | 0/0/100/18/0 → 0/17/100/24/0 |
| Spatial engineering | zh-CN | Animal Care Worker | Architect | 商业建筑 | 0/0/0/0/0 → 100/100/0/0/0 |
| Journalism | en | Actor | Journalist | Investigative reporting | 0/100/6/0/0 → 0/100/13/0/0 |
| Conservation | zh-CN | Fisheries Manager | Fisheries Manager | 渔业资源管理 | 0/0/0/0/0 → 100/0/0/0/0 |

The public health educator appeared third for the health education fixture. The conservation fixture ranked fisheries manager first, with environmental scientist also in the top three. These placements expose where further catalog task detail or user evidence could refine ordering. The fixtures exercise behavior and relevance against declared interests. They do not establish predictive validity with real users. [Assessment profile tests](../../backend/test/assessment-directions.test.js)

| Verification | Passed | Failed | Skipped |
| --- | ---: | ---: | ---: |
| Backend with disposable PostgreSQL and mocked providers | 109 | 0 | 0 |
| Frontend automated tests | 23 | 0 | 0 |
| Frontend production build | 1 | 0 | 0 |

The automated backend set covered existing assessment flows, authentication and guest isolation, quota and spend accounting, résumé, Roadmap, Interview Simulator and Assistant. The opt-in smoke entry points ran in their inactive mode. There was no paid or free provider inference and no browser testing. The frontend build retained the existing large My Profile bundle warning.

With a disposable database initialized using `schema.sql`, `seed.sql` and `seed-expansion.sql`, and its connection URL exported as `DATABASE_URL`, reproduce the tests from the repository root. Masking dotenv prevents loading live keys from `backend/.env`.

```sh
env -i PATH="$PATH" DOTENV_CONFIG_PATH=/dev/null DATABASE_URL="$DATABASE_URL" \
  npm --prefix backend run migrate
env -i PATH="$PATH" DOTENV_CONFIG_PATH=/dev/null DATABASE_URL="$DATABASE_URL" \
  RUN_SKILLS_POSTGRES_TEST=1 npm --prefix backend test -- --test-concurrency=1 --test-reporter=tap
npm --prefix frontend test -- --test-isolation=none
npm --prefix frontend run build
```

## Local development mode

The ignored `backend/.env` now has `NODE_ENV=development`, `AI_LOCAL_UNLIMITED=true` and `OPENROUTER_ALLOW_PAID_MODELS=false`. The retired single-account variable was removed. The settings take effect at backend startup. The bypass requires a loopback PostgreSQL URL and binds the API server to `127.0.0.1`. Remote database URLs and production mode keep normal limits even if the bypass flag is set.

- Local registered accounts and guests skip the application’s daily user/session counters, process-wide daily attempt ceiling, OpenRouter database request cap and OpenRouter or Ark daily spending cap. Existing feature permissions, retries, timeouts, short-term pacing, duplicate-request protections, schema checks and price ceilings still apply. Free OpenRouter accounts can still receive upstream 429s. A configured local Ollama model can exercise the same application paths without hosted provider quotas.
- OpenRouter continues to write every attempted model, available token counts and provider-reported costs to its PostgreSQL attempt ledger. Local requests bypass the capped daily request counter. Accounted cost still reflects settled charges and outstanding reservations. Ark records usage and estimates cost when rates are configured. Sanitized local server logs capture model, outcome, HTTP status, available tokens and reported cost across adapters. Cost and tokens depend on what each provider returns.
- Before deployment, set `NODE_ENV=production` and `AI_LOCAL_UNLIMITED=false`, then restart. Keep or explicitly configure `AI_ACCOUNT_DAILY_LIMIT=5`, `AI_GUEST_STAGE_ATTEMPTS=2`, `AI_MAX_ATTEMPTS_PER_DAY=450` and `OPENROUTER_DAILY_REQUEST_LIMIT=50` as appropriate. For paid OpenRouter, provide positive price ceilings and `OPENROUTER_DAILY_SPEND_LIMIT_MICROS`. Use provider-side key caps for spending across clients. A current database ledger accumulates cost through the UTC day, so restored spend enforcement sees the day’s existing OpenRouter accounting. [Quota guard](../../backend/src/services/ai-config.js) · [Account limits](../../backend/src/services/ai-limits.js) · [Usage settlement](../../backend/src/services/ai-usage.js) · [Environment template](../../backend/.env.example)

## Changed files

| Area | Files |
| --- | --- |
| Assessment progression, ranking and evidence | [assessment-directions.js](../../backend/src/services/assessment-directions.js), [adaptive-assessment.js](../../backend/src/services/adaptive-assessment.js), [assessment-progression.js](../../backend/src/services/assessment-progression.js), [assessment.js](../../backend/src/services/assessment.js), [assessment routes](../../backend/src/routes/assessment.js), [career-match-evidence.js](../../backend/src/services/career-match-evidence.js), [Career Match routes](../../backend/src/routes/career-match.js), [gemini.js](../../backend/src/services/gemini.js), [API response schemas](../../backend/src/docs/schemas.js) |
| Local AI controls and usage | [server.js](../../backend/src/server.js), [ai-config.js](../../backend/src/services/ai-config.js), [ai-limits.js](../../backend/src/services/ai-limits.js), [ai-service.js](../../backend/src/services/ai-service.js), [ai-usage.js](../../backend/src/services/ai-usage.js), [ai-providers.js](../../backend/src/services/ai-providers.js), [openai-compatible.js](../../backend/src/services/openai-compatible.js), [interview-ai.js](../../backend/src/services/interview-ai.js), [OpenRouter smoke script](../../backend/scripts/openrouter-live-test.js) |
| Configuration, docs and tests | Ignored `backend/.env`, [environment template](../../backend/.env.example), [README](../../README.md), [stabilization report](AI_STABILIZATION_REPORT.md), this report, [assessment profile tests](../../backend/test/assessment-directions.test.js), [OpenRouter tests](../../backend/test/openrouter.test.js), [progress persistence test](../../backend/test/personal-progress-postgres.test.js) |

The work used the current integration branch and existing schema. Frontend design and source were preserved. The regression run used a disposable database and synthetic accounts.

## Remaining verification

- Paid model billing, region-specific routing, latency and bilingual usefulness require the separately authorized paid smoke and task tests above.
- Bilingual free-text scoring uses bounded keyword and phrase matching. Subtle or unfamiliar interests may need stronger signals from subsequent answers. Retakes reuse some prompts where a slot has few suitable candidates or users repeatedly show the same interests.
- Citation and claim filters reduce unsupported AI text. An allowed citation can still accompany prose whose interpretation needs review. The deterministic recommendation and evidence remain available for that assessment.
