# Scoring rubric v1

The frontend catalog defines category weights and maximum criterion points. Criterion IDs include the category prefix. The experience category uses the implemented UI label “Impact & Achievements” and the stable ID `impact_achievements`.

| Category ID | UI label | Nominal weight |
| --- | --- | ---: |
| `ats_compatibility` | ATS Compatibility | 25% |
| `content_quality` | Content Quality | 20% |
| `structure_formatting` | Structure & Formatting | 15% |
| `skills_relevance` | Skills & Relevance | 15% |
| `impact_achievements` | Impact & Achievements | 15% |
| `grammar_language` | Grammar & Language | 10% |

## Criteria

| Criterion ID | Criterion | Maximum points |
| --- | --- | ---: |
| `ats_compatibility.extractability` | Document extractability | 25 |
| `ats_compatibility.sections` | Section identification | 20 |
| `ats_compatibility.reading_order` | Reading order | 20 |
| `ats_compatibility.contact` | Contact information | 15 |
| `ats_compatibility.graphics` | Graphics and visual elements | 10 |
| `ats_compatibility.format` | File format | 10 |
| `content_quality.clarity` | Clarity | 25 |
| `content_quality.relevance` | Professional relevance | 25 |
| `content_quality.experience` | Experience descriptions | 20 |
| `content_quality.completeness` | Completeness | 20 |
| `content_quality.redundancy` | Redundancy | 10 |
| `structure_formatting.organization` | Organization | 25 |
| `structure_formatting.consistency` | Consistency | 20 |
| `structure_formatting.readability` | Readability | 20 |
| `structure_formatting.dates` | Date formatting | 15 |
| `structure_formatting.length` | CV length | 10 |
| `structure_formatting.market` | Market conventions | 10 |
| `skills_relevance.relevance` | Skill relevance | 30 |
| `skills_relevance.keywords` | Keywords | 25 |
| `skills_relevance.evidence` | Evidence of skills | 20 |
| `skills_relevance.specificity` | Specificity | 15 |
| `skills_relevance.organization` | Skill organization | 10 |
| `impact_achievements.achievements` | Achievements | 30 |
| `impact_achievements.results` | Measurable results | 25 |
| `impact_achievements.verbs` | Action verbs | 20 |
| `impact_achievements.responsibilities` | Responsibilities | 15 |
| `impact_achievements.development` | Professional development | 10 |
| `grammar_language.grammar` | Grammar | 30 |
| `grammar_language.spelling` | Spelling | 25 |
| `grammar_language.professional` | Professional language | 20 |
| `grammar_language.consistency` | Consistency | 15 |
| `grammar_language.clarity` | Clarity | 10 |

## Classifications

| Rounded score | Stable ID | Label |
| --- | --- | --- |
| 90–100 | `excellent` | Excellent |
| 80–89 | `very_good` | Very Good |
| 70–79 | `good` | Good |
| 50–69 | `needs_improvement` | Needs Improvement |
| 0–49 | `significant_improvement_needed` | Significant Improvement Needed |

Classifications use JavaScript `Math.round(score)` over a finite value in 0–100. For example, 89.5 displays as 90 and is Excellent, while 89.49 displays as 89 and is Very Good. Section scores use the same bands. Rounding is a display and classification policy; it does not imply rounding category contributions before aggregation.

## Ownership and weighted scoring

Backend scoring code owns authoritative scores and classifications. AI may evaluate contextual content and supply evidence, explanations and recommendations. The frontend validates shape and bounds, then displays the supplied score and classification. It does not calculate an authoritative overall score. The development fixture's overall score of 78.25, displayed as 78, is synthetic and must not be used to derive a formula from its other fixture values.

For agreement, a possible calculation when all criteria and categories are applicable is to sum awarded criterion points for each category, then sum category scores multiplied by their nominal weights divided by 100. Each catalog category has 100 maximum criterion points, and the nominal category weights sum to 100%. For reduced scope, a proposed approach is to normalize independently over applicable criterion maxima and use effective category weights only where a fair, disclosed denominator is available. The frontend validates supplied points, category and effective-weight bounds, and classifications. It does not enforce criterion totals, score-to-criterion equality, effective weights totaling 100 or a weighted aggregate equation.

## Applicability and open decisions

Missing evidence or omitted content can be a contextual finding, and its score effect needs a documented rule. A legitimate not-applicable criterion/category, pending execution, or technical failure must not be represented as a zero score. Show unavailable categories with the correct availability state. A partial result has no available overall score. An absent section may receive a contextual recommendation without receiving a fabricated score.

Agree on applicability at criterion level, marking skipped criteria in an extended wire shape, the denominator for incomplete checks, weight redistribution, minimum coverage for an authoritative result, fractional scoring and precision, the treatment of insufficient evidence, and how rubric changes are migrated. The current criterion-row shape only has ID and awarded points. Missing rows alone cannot distinguish skipped from unreported work.

ATS Compatibility describes how the document may be read and interpreted by automated systems. It is not empirically validated as a universal ATS standard and does not predict recruitment outcomes.
