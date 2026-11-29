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
