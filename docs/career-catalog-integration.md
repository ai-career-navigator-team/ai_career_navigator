# Career catalog expansion

Migration `019_career_catalog_expansion.sql` adds 60 bilingual professions to the existing 250. A fresh installation loads `database/schema.sql`, `database/seed.sql`, and `database/seed-expansion.sql`, in that order, before `npm run migrate`. On an existing seeded database, run the migration through the normal runner. The migration inserts by slug, preserves existing rows and IDs, and rolls back if the total catalog would exceed 350. No salary, demand, or AI-impact estimates are supplied for the new rows. Credential and education fields describe typical pathways.

| Existing career field | Active professions |
| --- | ---: |
| Art & Design | 30 |
| Business & Finance | 36 |
| Education & Research | 30 |
| Engineering & Architecture | 39 |
| Environment & Social Impact | 32 |
| Law & Legal | 27 |
| Media & Communication | 26 |
| Medicine & Healthcare | 32 |
| Psychology & Mental Health | 26 |
| Technology & AI | 32 |
| **Total** | **310** |

Agriculture, logistics, tourism, science, and skilled trades are represented by individual professions and specializations under the existing ten career fields. Existing scoring and dataset keys remain stable.

## Catalog consumers

PostgreSQL's `career_roles` table is the source of truth for professions. Saved assessments, matches, interviews, and roadmaps retain historical snapshots. The Learning Hub resource inventory and the curated interview and challenge banks retain their shipped datasets. These contain resources and questions, with optional profession references. Vacancy listings come from the configured provider.

| Page | Current status |
| --- | --- |
| Dashboard | The connected dashboard reads `GET /api/dashboard` and displays recommendations from the saved assessment. New professions appear when included in a newly saved match. Historical dashboard summaries retain their original recommendations. |
| Career Test | The connected assessment ranks active PostgreSQL professions. This branch leaves the question bank, sequencing, and scoring unchanged. |
| AI Career Match | The connected page reads `GET /api/career-match`. Refresh ranks the current catalog, then enriches only the selected candidates. The stored result remains available without a provider. |
| My Skills | The connected frontend persists skills with `/api/skills`. The comparison API accepts selected catalog IDs and derives gaps from their catalog skill entries. A comparison selector is pending in the frontend. |
| My Roadmap | The backend plans from an eligible profession in the latest match and its skills. The current integration frontend has no roadmap screen. |
| Learning Hub | `GET /api/learning/resources?profession_slug=precision-agriculture-specialist` uses the active profession's field and orders existing resources by exact normalized skill overlap. Field matches may include resources with no direct skill overlap. The current integration frontend has no Learning Hub screen. |
| Job and Internship Finder | `GET /api/jobs/search?profession_slug=freight-forwarder` resolves the active catalog title in the requested locale and passes it to the configured vacancy provider. Use the slug in place of `q`. The integration frontend has no connected job search screen. |
| Interview Simulator | The connected frontend reads the catalog from PostgreSQL and can select all 310 professions. The role lookup derives a bilingual focus question from its specialization when a profession-specific bank entry is missing. Field-level questions and localized fallbacks cover other rounds. Custom prompts and existing evaluation and follow-up providers retain their behavior. The current dropdown can use native option navigation. A dedicated search and category UI still needs frontend wiring. |
| My Resume | Résumé creation and Analyze CV are connected. Target job, industry, and specialization remain optional user-entered analysis context. Connecting a catalog picker is pending. |
| AI Assistant | The connected assistant can use saved career matches with the selected context. It does not need a second profession inventory. |
| My Profile | The connected profile persists the user's career goals as text. A catalog picker for goals is pending. |

This branch is based on `origin/backend`, which has no frontend source. Frontend status refers to the existing `frontend-integration` checkout and does not imply that frontend commits are included here.

## Interview and other profession pickers

Use `GET /api/careers?view=picker` for one compact, ID-ordered array. Both full and compact responses are unpaginated, and both filter inactive rows. Derive category options from the unfiltered response, using `category` as the filter key and `category_zh` for a Chinese label. Send `q` and `category` together when needed. Search is a case-insensitive literal substring against English and Chinese titles, fields, specializations and skills, plus stable slugs. A saved selection should use its slug rather than a localized title.

```text
GET /api/careers?view=picker&category=Engineering%20%26%20Architecture&q=HVAC
POST /api/interviews
{"profession_slug":"hvac-technician","difficulty":"beginner","language":"en","mode":"technical"}
```

Newly generated local focus prompts use the stored specialization as context. These are practice questions, and do not assess legal eligibility or authorize regulated work.

## Performance and evidence

A disposable PostgreSQL 16 comparison used the same 25-answer fixture for both catalog sizes and 150 measured iterations per size, after 20 warm-up iterations. These are local database-load plus deterministic ranking timings.

| Catalog | Median | p95 | Profession candidates sent to enrichment |
| --- | ---: | ---: | ---: |
| 250 | 5.46 ms | 9.54 ms | 5 |
| 310 | 6.58 ms | 9.28 ms | 5 |

The locally measured full 310-role response was 374,759 bytes versus 52,540 bytes for the compact picker. Median local request plus body-read times were 8.27 ms and 1.95 ms respectively. A filtered HVAC picker request returned 170 bytes with a median of 1.19 ms. These timings are directional and exclude browser rendering and external provider calls.

The matcher ranks the in-database active catalog and passes at most five selected profession summaries to AI enrichment. In the measured fixture, four prior top-five roles remained and Psychology Research Coordinator entered the list. No live AI calls were made. This checks candidate bounds and one sample ranking. Actual provider token use, latency, and recommendation quality across a representative user cohort still require measurement.
