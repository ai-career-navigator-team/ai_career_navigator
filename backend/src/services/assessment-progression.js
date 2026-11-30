const stages = {
  school: ['hobbies', 'interests'],
  university: ['interests', 'abilities'],
  graduate: ['abilities', 'goals'],
  working: ['values', 'preferences'],
  career_changer: ['goals', 'values'],
};

export const questionPhases = ['getting_to_know_you', 'thinking', 'strengths', 'values', 'next_steps'];
const formats = [
  ['scenario', 'multiple_choice', 'yes_no_unsure', 'preference_scale', 'scenario'],
  ['scenario', 'multiple_choice', 'yes_no_unsure', 'scenario', 'open_ended'],
  ['multiple_choice', 'scenario', 'yes_no_unsure', 'multiple_choice', 'preference_scale'],
  ['scenario', 'preference_scale', 'multiple_choice', 'yes_no_unsure', 'open_ended'],
  ['preference_scale', 'multiple_choice', 'yes_no_unsure', 'scenario', 'open_ended'],
];

export function profileLifeStage(profile) {
  const statuses = {
    'school student': 'school', 'high school student': 'school', '中学生': 'school', '高中生': 'school',
    'university student': 'university', 'college student': 'university', '大学生': 'university',
    'graduate': 'graduate', 'recent graduate': 'graduate', 'fresh graduate': 'graduate', '应届毕业生': 'graduate',
    'working': 'working', 'employed': 'working', 'working professional': 'working', '在职': 'working',
    'career changer': 'career_changer', 'changing careers': 'career_changer', '转行': 'career_changer',
  };
  const status = profile?.current_status?.trim().toLowerCase().replaceAll('_', ' ');
  return Object.hasOwn(statuses, status) ? statuses[status] : undefined;
}

function answerSignals(answers, shown, keywordsFor) {
  const positive = new Set();
  const negative = new Set();
  const uncertain = new Set();
  for (const [index, answer] of answers.entries()) {
    const question = shown[index];
    const selected = answer.option_ids ?? [answer.option_id];
    for (const option of question.options.filter(({ id }) => selected.includes(id))) {
      Object.keys(option.weights ?? {}).filter((tag) => option.weights[tag] > 0).forEach((tag) => positive.add(tag));
    }
    for (const tag of keywordsFor(answer)) positive.add(tag);
    if (answer.option_id === 'no' || answer.option_id === 'low') question.focus.forEach((tag) => negative.add(tag));
    if (answer.option_id === 'unsure') question.focus.forEach((tag) => uncertain.add(tag));
  }
  return { conflicts: new Set([...negative].filter((tag) => positive.has(tag))), uncertain };
}

export function selectProgressiveQuestion(state, questions, questionFor, signals, keywordsFor) {
  const index = state.answers.length;
  const phase = Math.floor(index / 5);
  if (!formats[phase]) return undefined;
  const type = formats[phase][index % 5];
  const shown = state.answers.map(({ question_id }) => questionFor(question_id));
  const seen = new Set(shown.map(({ id }) => id));
  const recent = shown.slice(-2).map(({ focus }) => new Set(focus));
  const fields = new Set(shown.flatMap(({ offeredFields }) => offeredFields ?? []));
  const topics = new Set(shown.flatMap(({ focus }) => focus));
  const { conflicts, uncertain } = answerSignals(state.answers, shown, keywordsFor);
  const addressed = new Set(shown.filter(({ clarifies }) => clarifies).map(({ clarifies }) => clarifies));
  let best;
  let bestScore = -Infinity;
  for (const question of questions) {
    if (question.type !== type || !question.phases.includes(phase + 1) || seen.has(question.id)) continue;
    const { focus, offeredFields, clarifies, category } = question;
    if (clarifies && (addressed.has(clarifies) ||
        (!conflicts.has(clarifies) && (phase < 4 || !uncertain.has(clarifies))))) continue;
    const uncovered = offeredFields.filter((field) => !fields.has(field)).length;
    const novel = focus.filter((tag) => !topics.has(tag)).length / focus.length;
    const repeated = recent.reduce((sum, tags) => sum + focus.filter((tag) => tags.has(tag)).length / focus.length, 0);
    const relevant = focus.map((tag) => Math.min(3, signals.tags[tag] ?? 0)).sort((a, b) => b - a);
    const preference = (stages[state.lifeStage] ?? []).includes(category) ? 0.45 : 0;
    const profile = focus.some((tag) => state.profileTopics?.includes(tag)) ? 0.7 : 0;
    const clarify = clarifies ? (conflicts.has(clarifies) ? 8 : 5) : 0;
    const connect = phase > 0 ? (relevant[0] ?? 0) * 0.65 + (relevant[1] ?? 0) * 0.35 : 0;
    const score = novel + Math.min(3, uncovered) * (phase < 3 ? 0.65 : 0.2) - 2 * repeated +
      preference + profile + clarify + connect + (question.everyday ? 1 : 0);
    if (score > bestScore) {
      best = question;
      bestScore = score;
    }
  }
  return best;
}

// A slot admits only its declared format and pool. The opening and thinking slots
// use reviewed prompt IDs so a scenario cannot enter through a reused bank tag.
const opening = [
  ['multiple_choice', ['about-you']],
  ['multiple_choice', ['free-time-interests']],
  ['yes_no_unsure', ['curious-by-choice', 'curious-about-people', 'curious-about-details']],
  ['preference_scale', ['quiet-by-choice', 'variety-by-choice', 'share-by-choice']],
  ['open_ended', ['comes-naturally']],
];
const thinking = [
  ['multiple_choice', ['learn-comfortably']],
  ['yes_no_unsure', ['creative-start', 'creative-combine']],
  ['preference_scale', ['check-a-pattern', 'check-reasons']],
  ['multiple_choice', ['explaining-your-way', 'talk-through']],
  ['open_ended', ['small-problem', 'adjust-your-approach']],
];
const adaptiveScenarios = [
  ['scenario', 'life_stage'],
  ['scenario', 'everyday'],
  ['yes_no_unsure', ['prefer-making', 'prefer-explaining', 'prefer-comparing']],
  ['scenario', 'everyday'],
  ['scenario', 'everyday'],
];
const values = [
  ['scenario', ['worth-doing', 'group-time']],
  ['preference_scale', 'phase'],
  ['multiple_choice', 'phase'],
  ['yes_no_unsure', 'phase'],
  ['scenario', ['daily-rhythm', 'different-priorities']],
];
const direction = [
  ['preference_scale', 'phase'],
  ['multiple_choice', 'phase'],
  ['yes_no_unsure', ['uncertain-directions', 'room-to-combine', 'try-first']],
  ['scenario', ['two-choices', 'side-by-side']],
  ['open_ended', 'phase'],
];
const structuredPhases = [opening, thinking, adaptiveScenarios, values, direction];

function slotCandidates(type, pool, phase, questions, lifeStage) {
  return questions.filter((question) => {
    if (question.type !== type || !question.phases.includes(phase)) return false;
    if (Array.isArray(pool)) return pool.some((id) => question.id === 'everyday-' + id);
    if (pool === 'life_stage') return question.lifeStage === (lifeStage ?? 'general');
    if (pool === 'everyday') return question.everyday && !question.lifeStage;
    return true;
  });
}

function structuredSignals(answers, shown, keywordsFor) {
  const support = {};
  const latest = new Set();
  for (const [index, answer] of answers.entries()) {
    const selected = answer.option_ids ?? [answer.option_id];
    const tags = new Set(keywordsFor(answer));
    for (const { id, weights } of shown[index].options) {
      if (!selected.includes(id)) continue;
      for (const [tag, weight] of Object.entries(weights ?? {})) {
        if (weight > 0) tags.add(tag);
      }
    }
    for (const tag of tags) {
      support[tag] = (support[tag] ?? 0) + 1;
      if (index >= answers.length - 3) latest.add(tag);
    }
  }
  return { support, latest };
}

export function selectStructuredQuestion(state, previousBank, newBank, questionFor, keywordsFor) {
  const phase = Math.floor(state.answers.length / 5) + 1;
  const slot = structuredPhases[phase - 1]?.[state.answers.length % 5];
  if (!slot) return undefined;

  const shown = state.answers.map(({ question_id }) => questionFor(question_id));
  const seen = new Set(shown.map(({ id }) => id));
  const recent = shown.slice(-2).map(({ focus }) => new Set(focus));
  const coverage = new Set(shown.slice((phase - 1) * 5).flatMap(({ focus }) => focus));
  const { support, latest } = structuredSignals(state.answers, shown, keywordsFor);
  const { conflicts, uncertain } = answerSignals(state.answers, shown, keywordsFor);
  const candidates = slotCandidates(...slot, phase, [...newBank, ...previousBank], state.lifeStage);
  let best;
  let bestScore = -Infinity;
  for (const question of candidates) {
    const { id, focus, clarifies } = question;
    if (seen.has(id) || (clarifies && !conflicts.has(clarifies) && !uncertain.has(clarifies))) continue;
    const topicCount = Math.max(1, focus.length);
    const novelty = focus.filter((tag) => !coverage.has(tag)).length / topicCount;
    const similarity = recent.reduce((sum, topics) =>
      sum + focus.filter((tag) => topics.has(tag)).length / topicCount, 0);
    const relevance = focus.map((tag) => {
      const count = support[tag] ?? 0;
      const evidence = count === 1 ? 0.4 : Math.min(3, count);
      return evidence + (evidence && latest.has(tag) ? 0.25 : 0);
    }).sort((a, b) => b - a);
    const connection = (relevance[0] ?? 0) * 0.65 + (relevance[1] ?? 0) * 0.35;
    const profile = focus.some((tag) => state.profileTopics?.includes(tag)) ? 0.25 : 0;
    const clarification = clarifies ? (conflicts.has(clarifies) ? 5 : 3) : 0;
    const score = 1.25 * novelty - 0.85 * similarity + connection + profile + clarification;
    if (score > bestScore) {
      best = question;
      bestScore = score;
    }
  }
  return best;
}

// Keep the five formats and phases. Give each phase a distinct job in the assessment.
const directionSlots = [
  [['multiple_choice', 'direction-free-time direction-curiosity direction-afternoon'],
    ['multiple_choice', 'everyday-about-you everyday-free-time-interests v2-bank-hob-04 v2-bank-hob-10 v2-bank-hob-14'],
    ['yes_no_unsure', 'phase'], ['preference_scale', 'phase'], ['open_ended', 'everyday-comes-naturally direction-personal-interest direction-curiosity-example']],
  [['multiple_choice', 'everyday-learn-comfortably everyday-rules'],
    ['yes_no_unsure', 'phase'], ['preference_scale', 'phase'],
    ['multiple_choice', 'everyday-explaining-your-way everyday-talk-through'], ['open_ended', 'phase']],
  [['scenario', 'life_stage'], ['scenario', 'field'], ['yes_no_unsure', 'phase'],
    ['scenario', 'everyday'], ['scenario', 'catalog']],
  [['scenario', 'everyday-worth-doing everyday-group-time'], ['preference_scale', 'phase'],
    ['multiple_choice', 'phase'], ['yes_no_unsure', 'phase'], ['scenario', 'everyday-daily-rhythm everyday-different-priorities']],
  [['preference_scale', 'phase'], ['multiple_choice', 'phase'], ['yes_no_unsure', 'phase'],
    ['scenario', 'everyday-two-choices everyday-side-by-side'], ['open_ended', 'phase']],
];

export function selectDirectionQuestion(state, bank, questionFor, signals, keywordsFor) {
  const index = state.answers.length;
  const phase = Math.floor(index / 5) + 1;
  const slot = directionSlots[phase - 1]?.[index % 5];
  if (!slot) return undefined;
  const [type, pool] = slot;
  const shown = state.answers.map(({ question_id }) => questionFor(question_id));
  const seen = new Set(shown.map(({ id }) => id));
  const previous = new Map(Object.entries(state.questionExposure ?? {}));
  const recent = shown.slice(-3);
  const { conflicts, uncertain } = answerSignals(state.answers, shown, keywordsFor);
  const { latest } = structuredSignals(state.answers, shown, keywordsFor);
  const addressed = new Set(shown.map(({ clarifies }) => clarifies));
  const profileFields = new Set(state.profileFields);
  const hasFieldLead = profileFields.size > 0 || Object.values(signals.fields).some((weight) => weight >= 1);
  const candidates = bank.filter((question) => {
    if (question.type !== type || !question.phases.includes(phase) || seen.has(question.id)) return false;
    if (question.clarifies) {
      return pool === 'phase' && !addressed.has(question.clarifies) &&
        (conflicts.has(question.clarifies) || uncertain.has(question.clarifies));
    }
    if (pool === 'field') {
      return hasFieldLead ? Boolean(question.directionField) : offeredCrossFieldScenario(question);
    }
    if (pool === 'catalog') return !question.everyday && !question.directionField;
    if (pool === 'life_stage') return question.lifeStage === (state.lifeStage ?? 'general');
    if (pool === 'everyday') return question.everyday && !question.lifeStage;
    return pool === 'phase' || pool.split(' ').includes(question.id);
  });

  return candidates.map((question) => {
    const { focus, offeredFields, directionField, clarifies } = question;
    const relevance = focus.map((tag) => Math.min(4, Math.max(0, signals.tags[tag] ?? 0)) +
      (latest.has(tag) ? 0.5 : 0)).sort((a, b) => b - a);
    const overlap = recent.reduce((sum, recentQuestion) => sum +
      focus.filter((tag) => recentQuestion.focus.includes(tag)).length / Math.max(1, focus.length), 0);
    const preference = focus.some((tag) => state.profileTopics?.includes(tag)) ? 0.55 : 0;
    const fieldSupport = directionField
      ? Math.max(0, signals.fields[directionField] ?? 0)
      : Math.max(0, ...offeredFields.map((field) => signals.fields[field] ?? 0));
    const pending = focus.some((tag) => uncertain.has(tag) || conflicts.has(tag));
    const score = ((relevance[0] ?? 0) * 0.6 + (relevance[1] ?? 0) * 0.35) * (phase === 1 ? 0.6 : 1) +
      Math.min(6, fieldSupport) * (directionField ? 2 : 0.5) + preference +
      Number(offeredFields.some((field) => profileFields.has(field))) * 0.65 -
      0.9 * overlap - (previous.get(question.id) ?? 0) * 0.8 +
      (clarifies ? 5 : pending ? 0.8 : 0);
    return { question, score };
  }).sort((a, b) => b.score - a.score || a.question.id.localeCompare(b.question.id))[0]?.question;
}

function offeredCrossFieldScenario(question) {
  return !question.everyday && !question.directionField && question.offeredFields.length > 1;
}
