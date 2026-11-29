# Mainstream career catalog audit

The 250-role baseline had backend, frontend and mobile engineering roles, but lacked a general Software Engineer role. The earlier expansion supplied 60 additional professions. Migration `020_mainstream_career_roles.sql` fills 31 further gaps, bringing the complete catalog to 341 active professions without changing 310 previously published records.

Specializations are stored on the broader role. Established titles and slugs remain usable. For example, Software Engineer covers application development and maintenance across systems. Backend Engineer and Frontend Engineer retain their narrower remits. Product Manager covers broader product discovery and strategy. Technical Product Manager remains a platform and technical-product path. Librarian covers public and academic services, with school and legal librarian roles preserved under their existing identifiers. News editing and newsroom assignment coordination remain separate responsibilities.

| Career field | Added mainstream roles | Active total |
| --- | --- | ---: |
| Technology & AI | Software Engineer, Systems Administrator, Cybersecurity Analyst | 35 |
| Art & Design | Visual Merchandiser, Sign Maker | 32 |
| Law & Legal | Judge, Court Administrator | 29 |
| Medicine & Healthcare | Nursing Assistant, Medical Assistant, Veterinary Technician, Dispensing Optician | 36 |
| Psychology & Mental Health | Psychiatrist, Community Social Worker | 28 |
| Business & Finance | Product Manager, Sales Representative, Customer Service Representative, Chef, Bank Teller | 41 |
| Education & Research | Librarian, Physicist, Mathematician | 33 |
| Engineering & Architecture | Truck Driver, Airline Pilot, Air Traffic Controller, Construction Laborer | 43 |
| Media & Communication | Translator, News Editor, Actor | 29 |
| Environment & Social Impact | Animal Care Worker, Environmental Health Inspector, Community Health Worker | 35 |
| **Total** | **31** | **341** |

Career fields remain stable direction keys for assessment and related APIs. New scoring tags are drawn from the existing adaptive bank's option weights. Interest keywords and work characteristics remain descriptive metadata. English and Simplified Chinese specializations, skills and education pathways are recorded separately. Qualifications depend on jurisdiction and work setting. The new rows carry no salary, demand or AI-impact estimates.

## Database and API behavior

- Existing seeded installations run `npm run migrate`. From the 250-role baseline this applies migrations 019 and 020. From 310 roles it applies only 020. The expansion refuses to exceed 350 rows. Reapplying the SQL in a transaction preserves IDs, existing records and active flags.
- Career Test ranks active PostgreSQL rows with its existing logic. Career Match stores historical results and recalculates the eligible ranking on refresh.
- My Skills comparison reads the chosen career's skills by PostgreSQL ID. A My Roadmap plan continues to require an eligible profession in the latest Career Match and carries the same ID and ranked skills. Existing roadmaps remain snapshots.
- Interview Simulator validates the active slug and uses the role's specialization for practice questions when the bank has no role-specific prompt. Custom prompts and all modes remain available.
- Practical Challenges validates the supplied active PostgreSQL slug. Explicitly curated tasks take precedence. When none meet the requested filters, the API returns same-field tasks sharing a skill, or broader field practice when no skill overlaps. `match_basis` distinguishes these related suggestions from exact-role links. Difficulty, field and skill filters still apply. Evaluation rubrics and task IDs remain stable.
- Roadmap and Practical Challenges reuse the curated task dataset. Profession records, skills requirements and active status come from PostgreSQL. No role-specific assessment or verified skill outcome is implied by a related challenge.

The regression fixtures exercise programming, community-service and quantitative-research interests. These checks confirm representative ranking and downstream compatibility. They do not measure placement quality for a user population or live AI output.
