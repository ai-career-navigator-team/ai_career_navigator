import { MAX_CAREER_MATCH_PERCENT, roleField } from './assessment.js';

const maxRecommendations = 5;

export function rankingOptions(candidates, language) {
  return candidates.map((profession) => {
    const pulse = profession.market_pulse;
    const translation = pulse?.translations?.[language];
    const direction = roleField(profession);
    const requirements = (pulse?.key_skills ?? []).map((name, index) => ({
      id: 'skill-' + index, name: translation?.key_skills?.[index] ?? name, kind: 'skill',
    }));
    if (pulse?.education_requirements) {
      requirements.push({ id: 'education', kind: 'education',
        name: translation?.education_requirements ?? pulse.education_requirements });
    }
    return {
      slug: profession.slug,
      direction,
      direction_name: translation?.career_field ?? direction,
      requirements,
      specializations: (pulse?.specializations ?? []).map((name, index) => ({
        id: 'specialization-' + index, name: translation?.specializations?.[index] ?? name,
      })),
      skill_gaps: profession.analysis?.skill_gaps ?? [],
    };
  });
}

const ids = (minItems, maxItems) => ({
  type: 'array', minItems, maxItems, uniqueItems: true, items: { type: 'string' },
});

export function rankedProfessionSchema(base, options) {
  const { items } = base;
  const properties = {
    direction: { type: 'string', enum: [...new Set(options.map(({ direction }) => direction))] },
    requirement_ids: ids(1, 3),
    specialization_ids: ids(0, 2),
    skill_gap_keys: ids(0, 3),
    uncertainty: { type: 'string', minLength: 1, maxLength: 350 },
  };
  return {
    ...base,
    maxItems: Math.min(maxRecommendations, options.length),
    items: {
      ...items,
      additionalProperties: false,
      properties: {
        ...items.properties,
        ...properties,
        slug: { type: 'string', enum: options.map(({ slug }) => slug) },
      },
      required: [...items.required, ...Object.keys(properties)],
    },
  };
}

function resolveIds(ids, entries, key = 'id') {
  const matched = ids.map((id) => entries.find((entry) => entry[key] === id));
  return matched.every(Boolean) ? matched : undefined;
}

export function validateRanking(items, options, analysis, validText, reject) {
  const ranking = [];
  for (const item of items) {
    const option = options.find(({ slug }) => slug === item.slug);
    const guidance = analysis[item.slug];
    if (!option) return reject('profession_catalog', { check: 'unknown_profession' });
    if (!guidance) return undefined;
    if (!guidance.evidence.some(({ source }) => source === 'assessment')) {
      return reject('answer_evidence', { check: 'assessment_citation_required' });
    }
    if (!validText(item.uncertainty)) return reject('guidance', { check: 'invalid_uncertainty' });
    if (item.direction !== option.direction) return reject('profession_catalog', { check: 'direction_mismatch' });
    const requirements = resolveIds(item.requirement_ids, option.requirements);
    const specializations = resolveIds(item.specialization_ids, option.specializations);
    const gaps = resolveIds(item.skill_gap_keys, option.skill_gaps, 'key');
    if (!requirements) return reject('profession_catalog', { check: 'unknown_requirement' });
    if (!specializations) return reject('profession_catalog', { check: 'unknown_specialization' });
    if (option.specializations.length && !specializations.length) {
      return reject('profession_catalog', { check: 'required_specialization_missing' });
    }
    if (!gaps) return reject('profession_catalog', { check: 'unknown_skill_gap' });
    ranking.push({
      slug: item.slug, direction: option.direction_name, direction_key: option.direction,
      specializations, requirements, skill_gaps: gaps, uncertainty: item.uncertainty.trim(),
    });
  }
  return ranking;
}

export function alignRecommendationScores(recommendations) {
  if (!recommendations?.professions) return recommendations;
  const aiRanked = recommendations.personalization?.ranking_source === 'ai';
  let previous = MAX_CAREER_MATCH_PERCENT;
  const professions = recommendations.professions.map((role) => {
    if (!Number.isFinite(role.match_percent)) return role;
    const matchPercent = Math.min(role.match_percent, aiRanked ? previous : MAX_CAREER_MATCH_PERCENT);
    previous = matchPercent;
    return matchPercent === role.match_percent ? role : { ...role, match_percent: matchPercent };
  });
  const scoresBySlug = new Map(professions.map(({ slug, match_percent }) => [slug, match_percent]));
  const align = (entries) => entries.map((entry) => {
    const linkedScore = aiRanked ? scoresBySlug.get(entry.profession_slug) : undefined;
    const matchPercent = linkedScore ?? (Number.isFinite(entry.match_percent)
      ? Math.min(entry.match_percent, MAX_CAREER_MATCH_PERCENT) : entry.match_percent);
    return matchPercent === entry.match_percent ? entry : { ...entry, match_percent: matchPercent };
  });
  return {
    ...recommendations, professions,
    ...(recommendations.directions && { directions: align(recommendations.directions) }),
    ...(recommendations.specializations && { specializations: align(recommendations.specializations) }),
  };
}

export function rankedRecommendations(ranking, candidates, language) {
  const chinese = language === 'zh-CN';
  const directions = new Map();
  const specializations = new Map();
  const professions = ranking.map((entry) => {
    const role = candidates.find(({ slug }) => slug === entry.slug);
    const match = { match_percent: role.match_percent, score_basis: role.score_basis, profession_slug: role.slug };
    const title = chinese ? role.market_pulse?.translations?.[language]?.title ?? role.title : role.title;
    if (!directions.has(entry.direction_key)) {
      directions.set(entry.direction_key, { name: entry.direction, ...match,
        reason: chinese ? `所推荐的职业“${title}”属于这一方向。` : `${title} is a recommended profession in this direction.` });
    }
    for (const { name } of entry.specializations) {
      if (specializations.has(name)) continue;
      specializations.set(name, { name, ...match,
        reason: chinese ? `职业目录将此专业方向与“${title}”关联。` : `The catalog lists this specialization under ${title}.` });
    }
    return role;
  });
  return { professions, directions: [...directions.values()].slice(0, 3),
    specializations: [...specializations.values()].slice(0, maxRecommendations) };
}
