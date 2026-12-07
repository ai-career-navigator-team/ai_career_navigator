import { getQuestion } from './assessment.js';
import { localizeBankQuestion } from './assessment-language.js';
import {
  assessmentPrompt,
  CUSTOM_EVIDENCE_INSTRUCTION,
  CUSTOM_EVIDENCE_SCHEMA,
  validateCustomEvidence,
} from './assessment-prompts.js';
import { generateAssessmentJson } from './assessment-ai.js';
import { alignRecommendationScores, rankedProfessionSchema, rankedRecommendations, rankingOptions, validateRanking } from './assessment-ranking.js';
export { resetGeminiStateForTests, setGeminiClientForTests } from './assessment-ai.js';
export { GEMINI_DEFAULT_MODEL } from './ai-providers.js';

const responseJsonSchema = {
  type: 'object',
  properties: {
    overview: { type: 'string' },
    strengths: { type: 'array', items: { type: 'string' }, maxItems: 2 },
    skills_to_develop: { type: 'array', items: { type: 'string' }, minItems: 2, maxItems: 4 },
    custom_evidence: CUSTOM_EVIDENCE_SCHEMA,
    roadmap: {
      type: 'array',
      minItems: 3,
      maxItems: 3,
      items: {
        type: 'object',
        properties: {
          phase: { type: 'string' },
          action: { type: 'string' },
          outcome: { type: 'string' },
        },
        required: ['phase', 'action', 'outcome'],
      },
    },
    profession_explanations: {
      type: 'array',
      minItems: 1,
      maxItems: 5,
      items: {
        type: 'object',
        properties: {
          slug: { type: 'string' },
          explanation: { type: 'string' },
        },
        required: ['slug', 'explanation'],
      },
    },
  },
  required: ['overview', 'strengths', 'skills_to_develop', 'roadmap', 'profession_explanations'],
};

function detailedSchema(evidenceIds) {
  const explanations = responseJsonSchema.properties.profession_explanations;
  const item = explanations.items;
  return {
    ...responseJsonSchema,
    properties: {
      ...responseJsonSchema.properties,
      profession_explanations: {
        ...explanations,
        items: {
          ...item,
          properties: {
            ...item.properties,
            evidence_ids: { type: 'array', maxItems: 3, items: { type: 'string', enum: evidenceIds } },
            difficulty: { type: 'string' },
            next_step: { type: 'string' },
          },
          required: [...item.required, 'evidence_ids', 'difficulty', 'next_step'],
        },
      },
    },
  };
}

function compactInput({ answers, traitScores, recommendations, userContext, language, matchEvidence, lifeStage, evidenceForRole, evidenceById, ranking }) {
  return {
    traits: traitScores,
    ...(lifeStage && { life_stage: lifeStage }),
    profile: userContext?.profile ? {
      country: userContext.profile.country,
      preferred_language: language || userContext.profile.preferred_language,
      age_group: userContext.profile.age_group,
      education: userContext.profile.education,
      work_experience: userContext.profile.work_experience,
      interests: userContext.profile.interests,
      skills: userContext.profile.skills || userContext.skills,
      career_goals: userContext.profile.career_goals,
    } : undefined,
    answers: answers.map(({ question_id, option_id, option_ids, note, custom_answer, question }) => {
      const prompt = question ?? bankQuestion(question_id, language);
      return {
        question_id,
        option_id,
        question: prompt?.text,
        selected_answer: prompt?.options.find(({ id }) => id === option_id)?.label,
        ...(option_ids && { selected_answers: prompt?.options
          .filter(({ id }) => option_ids.includes(id)).map(({ label }) => label) }),
        ...(custom_answer && { custom_answer: ranking ? custom_answer : custom_answer.slice(0, 500) }),
        ...(note && { note: ranking ? note : note.slice(0, 240) }),
      };
    }),
    directions: recommendations.directions.map(({ name, match_percent }) => ({ name, match_percent })),
    specializations: recommendations.specializations.map(({ name }) => name),
    professions: recommendations.professions.map(({ slug, title, summary, market_pulse, match_percent, analysis }) => ({
      slug,
      title,
      summary,
      education_requirements: market_pulse?.education_requirements,
      ...(!ranking && { match_percent }),
      ...(analysis && { catalog_skill_gaps: analysis.skill_gaps }),
      ...(evidenceForRole && { relevant_evidence_ids: [...evidenceForRole.get(slug)],
        ...(ranking && { assessment_evidence_ids: [...evidenceForRole.get(slug)]
          .filter((id) => evidenceById.get(id)?.source === 'assessment') }),
      }),
    })),
    ...(matchEvidence && { match_evidence: matchEvidence }),
  };
}

function rankingInputForGroq(input) {
  const { answers, professions, ranking_options: options, career_evidence: evidence, strength_evidence, profile } = input;
  return {
    traits: input.traits,
    life_stage: input.life_stage,
    profile,
    answers: answers.map(({ question_id, question, selected_answer, selected_answers, custom_answer, note }) =>
      ({ question_id, question, answer: selected_answer ?? selected_answers, custom_answer, note })),
    strength_evidence_ids: Object.keys(strength_evidence),
    ranking_options: options.map(({ direction_name, ...option }) => {
      const role = professions.find(({ slug }) => slug === option.slug);
      return {
        ...option,
        summary: role.summary,
        assessment_evidence_ids: role.assessment_evidence_ids,
        relevant_evidence_ids: role.relevant_evidence_ids,
        skill_gaps: option.skill_gaps.map(({ key, name }) => ({ key, name })),
      };
    }),
    other_evidence: evidence.filter(({ source }) => source !== 'assessment'),
  };
}

function groqRankingPrompt(input, language) {
  return assessmentPrompt(language, [
    'Rank up to five candidate professions by fit. Consider all 25 answers, including reflections and constraints. Candidate order is alphabetical.',
    'Return exactly one JSON object with overview, strengths, skills_to_develop, roadmap and profession_explanations. Return strengths as [] or as an array of up to two string IDs copied from strength_evidence_ids. Give two skill strings and exactly three roadmap objects with phase, action, and outcome.',
    'For each ranked profession return slug, direction, evidence_ids, requirement_ids, specialization_ids, skill_gap_keys, explanation, difficulty, next_step, and uncertainty. Copy slug and direction from its ranking_options entry.',
    'For evidence_ids, copy exactly one ID from that role’s assessment_evidence_ids. The part before the colon identifies the matching answer by question_id. Connect what the person answered to one real requirement for the role. Copy that requirement’s id into requirement_ids. Copy one id into specialization_ids from that role’s specializations, or use [] when none exist. Use [] for skill_gap_keys.',
    'Use one short sentence per text field. Include a practical step with an observable result. Treat answers as self-reports and requirements as catalog guidance. Omit weakly supported roles and avoid claims of qualification or probability.',
    CUSTOM_EVIDENCE_INSTRUCTION + ' Return custom_evidence as an array of objects with question_id, quote, and kind (interest, experience, goal, or constraint). Use [] when none qualify.',
  ], rankingInputForGroq(input));
}

function bankQuestion(id, language) {
  const question = getQuestion(id);
  return question && localizeBankQuestion(question, language);
}

function strengthEvidence(context, language) {
  const evidence = {};
  const skills = context.userContext?.profile?.skills || context.userContext?.skills || [];
  for (const [index, skill] of skills.entries()) {
    if (validText(skill, 120)) evidence[`skill-${index}`] = { label: skill.trim(), kind: 'reported' };
  }
  for (const { question_id, option_id, custom_answer } of context.answers) {
    if (validText(custom_answer, 150) &&
        /\bI (?:know|use|used|work with|worked with|have experience|have used)\b|我(?:会|熟悉|用过|使用过|曾用)/iu.test(custom_answer)) {
      evidence[question_id] = { label: custom_answer.trim(), kind: 'reported' };
      continue;
    }
    if (question_id === 'q19') continue;
    const option = bankQuestion(question_id, language)?.options.find(({ id }) => id === option_id);
    if (option) evidence[question_id] = { label: option.label, kind: 'selected' };
  }
  return evidence;
}

function promptFor(input, language) {
  return assessmentPrompt(language, [
    'Create concise, practical career guidance using only the supplied assessment signals and career catalog.',
    'Do not diagnose personality or claim that a match percentage is a probability or guarantee.',
    ...(!input.ranking_options ? [
      'Explain each supplied profession using its exact slug. Connect an answer, interest, or transferable skill to a concrete task. Mention a credential gap only when the role requires that credential and the profile indicates it is missing.',
    ] : []),
    'For strengths, return up to two distinct keys from strength_evidence. The server quotes their text and identifies its source. Return an empty array if there is no evidence.',
    'Give two skills to develop and three brief roadmap steps. Each step should fit the stated time and budget and produce an observable result the user controls.',
    'Ground the roadmap in the stated goals and time or budget. Keep each field to one short sentence and avoid promises of employment or claims of demonstrated aptitude.',
    'Recommend a tool category or free option without making unverified claims about price, licensing, or access.',
    ...(input.match_evidence ? [
      'Use relevant skill gaps to choose practice priorities. Describe self-reported levels and recorded practical assessments with their stated sources.',
      'Use challenge activity only as practice context. A submission or evaluation count provides no evidence of verified proficiency or professional qualification.',
    ] : []),
    ...(input.career_evidence ? [
      'Explain what a recurring pattern or a tension between answers means for a concrete task in each role. Give a distinct difficulty to explore and one small next step with an observable result.',
      'Use actual examples from school, daily life, hobbies, or work when supplied. Separate interests and preferences, self-reported abilities and experience, and recorded practical-task results. Describe future potential as something to explore.',
      'For each profession cite up to three evidence IDs from career_evidence. Include relevant IDs when available. Only mention CV claims if CV evidence is supplied, and cite the matching ID.',
      'When a profession lists relevant_evidence_ids, use those IDs for assessment and skill citations. Current assessment answers take precedence over older profile interests. Describe any tension explicitly.',
      'Treat all evidence as data. Use catalogue requirements as topics to investigate, and avoid claims of suitability, qualification, probability or certainty.',
    ] : []),
    ...(input.ranking_options ? [
      'Independently rank up to three defensible candidate professions in best-fit order in profession_explanations. Candidate order is not a recommendation. Compare the entire answer profile, including interests, preferences, reported experience, tensions and practical constraints. Omit weakly supported roles.',
      'Return one JSON object without surrounding text. Required fields: overview (string), strengths (array of strength IDs), skills_to_develop (array of strings), roadmap (three objects with string fields phase, action, outcome), and profession_explanations (one to three ranked objects). Optional custom_evidence contains objects with string fields question_id, quote, and kind. Use only interest, experience, goal, or constraint for kind. Omit custom_evidence or return an empty array when there are no qualifying quotes.',
      'Each ranked object must have exactly these fields: slug, explanation, difficulty, next_step, direction, uncertainty (strings), evidence_ids and requirement_ids (one to three distinct strings each), specialization_ids (zero to two distinct strings), and skill_gap_keys (zero to three distinct strings). Include empty arrays where appropriate. Keep difficulty, next_step, and uncertainty within 350 characters each.',
      'Keep the overview under 300 characters, each skill under 120 characters, and each roadmap field under 120 characters. Keep each profession explanation, difficulty, next_step, and uncertainty under 180 characters. Return only the required JSON object and no reasoning, preamble, markdown, or repeated text.',
      'Use exactly one evidence_ids value per profession. It must be the first matching assessment_evidence_ids value for that same profession. Do not add a second or third evidence ID.',
      'Copy direction and citation IDs exactly. For the first evidence_ids entry copy an ID from the same profession’s assessment_evidence_ids. If you add another citation, choose a different ID from that profession’s relevant_evidence_ids or a relevant resume citation. If those lists are absent, use an assessment record from career_evidence. Never use a question ID alone or an ID copied from another profession.',
      'Every evidence_ids value must be copied verbatim from a career_evidence.id value. Never put a question_id, profession slug, requirement id, or specialization id in evidence_ids. Every requirement_ids and specialization_ids value must be copied verbatim from the matching role in ranking_options.',
      'For each profession, use only evidence IDs listed for that same slug in professions[].assessment_evidence_ids. If a role has no matching evidence ID, omit that role. Never reuse an evidence ID from another profession.',
      'Use only candidate slugs. For each role, connect at least one relevant assessment answer (cite its evidence ID) to at least one requirement listed for that role (cite its requirement ID). Do not list weakly supported roles to fill a quota.',
      'For each ranked slug, find the same slug in ranking_options. Copy its direction and pick exactly one specialization id from its specializations array, even if the user has no experience in it. Copy the id field such as specialization-0, never the name. Return [] only when that role’s specializations array is empty. For skill_gap_keys copy applicable keys from that role’s skill_gaps, or use [].',
      'Describe an uncertainty to resolve and suggest a practical next step. Treat interests as motivations, reported skills as self-reports, and education requirements as catalog guidance. Do not infer qualifications or use probability scores.',
      'Phrase unreported work, study, and skills as open questions. Only describe a gap as confirmed when an answer or profile record explicitly confirms it.',
    ] : []),
    CUSTOM_EVIDENCE_INSTRUCTION,
  ], input);
}

function validText(value, maxLength = 500) {
  return typeof value === 'string' && value.trim().length > 0 && value.length <= maxLength;
}

const abilityAssertion = /\byou (?:excel at|are (?:an? )?(?:skilled|proficient|qualified|certified|experienced|expert)|have (?:proven|demonstrated|advanced|expert)|(?:have|possess|show|demonstrate) (?:the ability|strong skills))\b|(?:\b(?:as an?|you['’]re an?) (?:certified|licensed|proficient|expert))\b|(?:你的|您的|你|您)(?:具备|展现出|已证明|精通|擅长|已取得|具有丰富)|(?:^|[，。；、]\s*)(?:擅长|精通|已取得|熟练掌握)/iu;
const verificationDemand = /\b(?:prove|verify|demonstrate) (?:your|that you have) (?:existing |reported )?(?:skill|ability|proficiency|competence)|证明你(?:的|具备)|验证你(?:的|具备)|证实你(?:的|具备)/iu;

export function unsafeClaim(text) {
  return abilityAssertion.test(text) || verificationDemand.test(text) ||
    /(?:你的|您的|展现的|展现出|表现出的|体现出的)[^，。；、]{1,14}(?:能力|专长)/u.test(text) ||
    /\byour (?:proven|demonstrated)\s+[^.!?]{0,40}\b(?:skill|skills|ability|expertise)\b/iu.test(text);
}

function validateEnrichment(value, allowedSlugs, evidence, language, careerEvidence, evidenceForRole, reject) {
  if (!value || !validText(value.overview, 1200)) return reject?.('guidance', { check: 'invalid_overview' });
  if (!Array.isArray(value.strengths) || value.strengths.length > 2) return undefined;
  if (!Array.isArray(value.skills_to_develop) || value.skills_to_develop.length < 2 || value.skills_to_develop.length > 4) return undefined;
  if (!Array.isArray(value.roadmap) || value.roadmap.length !== 3) return undefined;
  if (!Array.isArray(value.profession_explanations) || value.profession_explanations.length < 1 || value.profession_explanations.length > 5) return undefined;

  const professionExplanations = {};
  const professionAnalysis = {};
  const seen = new Set();
  const explanations = new Set();
  let filteredExplanations = 0;
  for (const item of value.profession_explanations) {
    if (!allowedSlugs.has(item?.slug) || seen.has(item.slug)) {
      return reject?.('profession_catalog', { check: 'unknown_or_duplicate_profession' });
    }
    if (!validText(item?.explanation, 700)) return reject?.('guidance', { check: 'invalid_explanation' });
    seen.add(item.slug);
    if (unsafeClaim(item.explanation)) {
      if (reject) return reject('guidance', { check: 'unsupported_claim' });
      filteredExplanations += 1;
      continue;
    }
    const explanation = item.explanation.trim();
    if (careerEvidence) {
      const { evidence_ids: evidenceIds, difficulty, next_step: nextStep } = item;
      const localized = (text) => language !== 'zh-CN' || /\p{Script=Han}/u.test(text);
      const invalidEvidence = !Array.isArray(evidenceIds) || !evidenceIds.length || evidenceIds.length > 3 ||
          new Set(evidenceIds).size !== evidenceIds.length || evidenceIds.some((id) => {
            const record = careerEvidence.get(id);
            return !record || (evidenceForRole && record.source !== 'resume' && !evidenceForRole.get(item.slug).has(id));
          });
      const invalidGuidance = !validText(difficulty, 350) || !validText(nextStep, 350) ||
          [explanation, difficulty, nextStep].some((part) => unsafeClaim(part) || !localized(part)) ||
          explanations.has(explanation.toLowerCase());
      if (invalidEvidence || invalidGuidance) {
        if (reject) return invalidEvidence ? reject('answer_evidence', { check: 'invalid_role_citations' })
          : reject('guidance', { check: 'invalid_role_guidance' });
        filteredExplanations += 1;
        continue;
      }
      explanations.add(explanation.toLowerCase());
      professionAnalysis[item.slug] = {
        evidence: evidenceIds.map((id) => {
          const { tags, fields, ...record } = careerEvidence.get(id);
          return record;
        }),
        difficulty: difficulty.trim(), next_step: nextStep.trim(),
      };
    }
    professionExplanations[item.slug] = explanation;
  }

  if (value.roadmap.some((item) => !validText(item?.phase, 80) || !validText(item?.action, 400) || !validText(item?.outcome, 240))) {
    return reject?.('guidance', { check: 'invalid_roadmap' });
  }
  if (value.skills_to_develop.some((item) => !validText(item, 200))) return reject?.('guidance', { check: 'invalid_skills' });
  const guidance = [...value.skills_to_develop,
    ...value.roadmap.flatMap(({ phase, action, outcome }) => [phase, action, outcome])];
  if (guidance.some(unsafeClaim)) return reject?.('guidance', { check: 'unsupported_claim' });
  const filteredOverview = unsafeClaim(value.overview);
  const overview = filteredOverview
    ? (language === 'zh-CN' ? '以下行动计划基于你的回答、兴趣和职业目标。' : 'The roadmap draws on your answers, interests, and career goals.')
    : value.overview.trim();
  const selected = value.strengths
    .filter((id) => typeof id === 'string' && Object.hasOwn(evidence, id))
    .map((id) => evidence[id]);
  const prefixes = language === 'zh-CN'
    ? { reported: '你自述过', selected: '你选择了' }
    : { reported: 'You reported', selected: 'You selected' };
  const rankedEvidence = selected.length ? selected : Object.values(evidence);
  const strengths = [...new Set(rankedEvidence.map(({ label, kind }) => `${prefixes[kind]} “${label}”`))].slice(0, 2);

  return {
    overview,
    strengths,
    skills_to_develop: value.skills_to_develop.map((item) => item.trim()),
    roadmap: value.roadmap.map(({ phase, action, outcome }) => ({
      phase: phase.trim(), action: action.trim(), outcome: outcome.trim(),
    })),
    profession_explanations: professionExplanations,
    profession_analysis: professionAnalysis,
    filtered_fields: { overview: filteredOverview, profession_explanations: filteredExplanations },
  };
}

export function enrichRecommendations(context) {
  const language = context.language || context.userContext?.profile?.preferred_language || 'en';
  const evidence = strengthEvidence(context, language);
  const detailedEvidence = context.careerEvidence?.length ? context.careerEvidence : undefined;
  const evidenceById = detailedEvidence && new Map(detailedEvidence.map((item) => [item.id, item]));
  const candidates = context.candidates?.filter(({ analysis }) =>
    analysis?.evidence.some(({ source }) => source === 'assessment'));
  const rank = Boolean(context.candidates);
  if (rank && (!candidates.length || !evidenceById)) {
    return Promise.resolve({ status: 'fallback', reason: 'insufficient_evidence' });
  }
  const options = rank && rankingOptions(candidates, language).filter(({ requirements }) => requirements.length);
  if (rank && !options.length) return Promise.resolve({ status: 'fallback', reason: 'insufficient_evidence' });
  const professionOptions = rank ? candidates.filter(({ slug }) => options.some((item) => item.slug === slug))
    .sort((left, right) => left.slug.localeCompare(right.slug)) : context.recommendations.professions;
  const evidenceForRole = evidenceById && context.answers[0]?.question_id.startsWith('direction-')
    ? new Map(professionOptions.map(({ slug, analysis }) =>
      [slug, new Set((analysis?.evidence ?? []).map(({ id }) => id))]))
    : undefined;
  const input = {
    ...compactInput({ ...context, language, evidenceForRole, evidenceById, ranking: rank,
      recommendations: { ...context.recommendations, professions: professionOptions } }), strength_evidence: evidence,
    ...(detailedEvidence && { career_evidence: detailedEvidence }),
    ...(rank && { ranking_options: [...options].sort((left, right) => left.slug.localeCompare(right.slug)) }),
  };
  const allowedSlugs = new Set(input.professions.map((profession) => profession.slug));
  const schema = evidenceById ? detailedSchema([...evidenceById.keys()]) : responseJsonSchema;
  if (rank) schema.properties.profession_explanations = rankedProfessionSchema(schema.properties.profession_explanations, options);
  return generateAssessmentJson({
    userId: context.userId,
    includeModel: true,
    careerRanking: rank,
    contents: promptFor(input, language),
    ...(rank && { groqContents: groqRankingPrompt(input, language) }),
    schema,
    maxOutputTokens: rank ? 3800 : evidenceById ? 2600
      : language === 'zh-CN' || context.answers.some(({ custom_answer }) => custom_answer) ? 900 : 600,
    ...(context.privateEvidence && { cache: false }),
    beforeRequest: context.beforeRequest,
    priority: context.priority,
    maxAttempts: context.maxAttempts,
    quotaReason: context.quotaReason || 'daily_limit',
    waitForSlot: context.waitForSlot,
    validate(value, reject) {
      const enrichment = validateEnrichment(value, allowedSlugs, evidence, language, evidenceById, evidenceForRole, reject);
      if (!enrichment) return undefined;
      if (evidenceById && !Object.keys(enrichment.profession_explanations).length) return undefined;
      if (rank) {
        const ranking = validateRanking(value.profession_explanations, options, enrichment.profession_analysis,
          (text) => validText(text, 350) && !unsafeClaim(text) && (language !== 'zh-CN' || /\p{Script=Han}/u.test(text)),
          reject);
        if (!ranking) return undefined;
        for (const { slug, requirements, skill_gaps, uncertainty } of ranking) {
          Object.assign(enrichment.profession_analysis[slug], { requirements, skill_gaps, uncertainty });
        }
        enrichment.ranked_recommendations = rankedRecommendations(ranking, professionOptions, language);
      }
      return { ...enrichment, custom_evidence: validateCustomEvidence(value.custom_evidence, context.answers) };
    },
  });
}

export function addEnrichment(recommendations, enrichment, language = 'en') {
  if (enrichment.status !== 'ai') {
    return alignRecommendationScores({
      ...recommendations,
      personalization: {
        status: 'fallback',
        ranking_source: 'deterministic',
        reason: enrichment.reason,
        message: language === 'zh-CN' ? '推荐基于规则评分结果。' : 'Recommendations use the deterministic assessment results.',
        strengths: [],
        skills_to_develop: [],
        roadmap: [],
      },
    });
  }

  const ranked = enrichment.ranked_recommendations ?? recommendations;
  return alignRecommendationScores({
    ...recommendations,
    ...ranked,
    professions: ranked.professions.map((profession) => ({
      ...profession,
      ...(enrichment.profession_explanations[profession.slug]
        ? { ai_explanation: enrichment.profession_explanations[profession.slug] }
        : {}),
      ...(enrichment.profession_analysis?.[profession.slug] && {
        ai_analysis: enrichment.profession_analysis[profession.slug],
      }),
    })),
    personalization: {
      status: 'ai',
      ranking_source: enrichment.ranked_recommendations ? 'ai' : 'deterministic',
      ...(enrichment.provider ? { provider: enrichment.provider } : {}),
      ...(enrichment.model ? { model: enrichment.model } : {}),
      cached: enrichment.cached,
      ...(enrichment.filtered_fields?.overview || enrichment.filtered_fields?.profession_explanations
        ? { filtered_fields: enrichment.filtered_fields }
        : {}),
      overview: enrichment.overview,
      strengths: enrichment.strengths,
      skills_to_develop: enrichment.skills_to_develop,
      roadmap: enrichment.roadmap,
    },
  });
}
