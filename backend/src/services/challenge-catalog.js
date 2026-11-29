import catalog from '../../database/skill-challenges.json' with { type: 'json' };
import learningHub from '../../database/learning-hub-resources.json' with { type: 'json' };
import { skillKey, skillsError } from './user-skills.js';

const challenges = new Map(catalog.challenges.map((challenge) => [challenge.id, challenge]));
const resourcesById = new Map(learningHub.resources.map((resource) => [resource.id, resource]));
export const challengeSkillKey = (name) => skillKey(name.replace(/-/g, ' '));

export function catalogLanguage(language) {
  if (language === undefined) return 'en';
  if (language !== 'en' && language !== 'zh-CN') throw skillsError(400, 'language must be en or zh-CN');
  return language;
}

function localizedChallenge(challenge, language) {
  return {
    id: challenge.id,
    career_field: challenge.careerField,
    profession_slugs: challenge.professionSlugs,
    skills: challenge.skills,
    difficulty: challenge.difficulty,
    estimated_minutes: challenge.estimatedMinutes,
    title: challenge.title[language],
    description: challenge.description[language],
    instructions: challenge.instructions[language],
    expected_deliverable: challenge.expectedDeliverable[language],
    rubric: {
      max_points: challenge.rubric.maxPoints,
      criteria: challenge.rubric.criteria.map(({ id, points, fullCreditWhen }) =>
        ({ id, points, full_credit_when: fullCreditWhen[language] })),
    },
  };
}

export function challengeById(id, language) {
  const challenge = challenges.get(id);
  if (!challenge) throw skillsError(404, 'Challenge not found');
  return localizedChallenge(challenge, language);
}

export function challengePracticeDetails(id, language) {
  const challenge = challenges.get(id);
  return {
    title: challenge?.title[language] ?? null,
    skill_keys: challenge ? [...new Set(challenge.skills.map(challengeSkillKey))] : [],
  };
}

function filterText(value, field) {
  if (value !== undefined && (typeof value !== 'string' || !value.trim() || value.length > 120)) {
    throw skillsError(400, `${field} must be a nonempty string of at most 120 characters`);
  }
  return value?.trim();
}

export function discoverChallenges(query, career) {
  const language = catalogLanguage(query.language);
  const profession = filterText(query.profession_slug, 'profession_slug');
  const field = filterText(query.career_field, 'career_field');
  const skill = filterText(query.skill, 'skill');
  const difficulty = filterText(query.difficulty, 'difficulty');
  if (difficulty && !['beginner', 'intermediate', 'advanced'].includes(difficulty)) {
    throw skillsError(400, 'difficulty must be beginner, intermediate, or advanced');
  }
  const key = skill && challengeSkillKey(skill);
  const matches = catalog.challenges.filter((challenge) =>
    (!field || challenge.careerField === field) &&
    (!key || challenge.skills.some((name) => challengeSkillKey(name) === key)) &&
    (!difficulty || challenge.difficulty === difficulty));
  const direct = matches.filter((challenge) => !profession || challenge.professionSlugs.includes(profession));
  if (!career || direct.length) {
    return { language, challenges: direct.map((challenge) => localizedChallenge(challenge, language)) };
  }

  const { career_field: roleField, key_skills: roleSkills } = career.market_pulse;
  const sameField = matches.filter((challenge) => challenge.careerField === roleField);
  const skills = new Set(Array.isArray(roleSkills) ? roleSkills.map(challengeSkillKey) : []);
  const sharedSkills = sameField.filter((challenge) =>
    challenge.skills.some((name) => skills.has(challengeSkillKey(name))));
  const related = sharedSkills.length ? sharedSkills : sameField;
  return {
    language,
    challenges: related.map((challenge) => ({
      ...localizedChallenge(challenge, language),
      match_basis: sharedSkills.length ? 'shared_skill' : 'career_field',
    })),
  };
}

export function challengeDetail(id, language) {
  return {
    language,
    challenge: challengeById(id, language),
    execution_guidance: catalog.executionGuidance[language],
    rubric_interpretation: catalog.rubricPolicy.interpretation[language],
  };
}

function localizedResource(resource, language) {
  return { ...resource, title: resource.title[language], description: resource.description[language] };
}

export function learningResource(id, language) {
  const resource = resourcesById.get(id);
  return resource && localizedResource(resource, language);
}

export function discoverResources(query, suggestedSkills = []) {
  const language = catalogLanguage(query.language);
  const field = filterText(query.career_field, 'career_field');
  const skill = filterText(query.skill, 'skill');
  const key = skill && challengeSkillKey(skill);
  const resources = learningHub.resources.filter((resource) =>
    (!field || resource.careerFields.includes(field)) &&
    (!key || [...resource.skills, ...resource.catalogSkillMatches].some((name) => challengeSkillKey(name) === key)));
  if (Array.isArray(suggestedSkills) && suggestedSkills.length) {
    const preferences = new Set(suggestedSkills.map(challengeSkillKey));
    const coverage = (resource) => new Set([...resource.skills, ...resource.catalogSkillMatches]
      .map(challengeSkillKey).filter((tag) => preferences.has(tag))).size;
    resources.sort((left, right) => coverage(right) - coverage(left));
  }
  return {
    language,
    resources: resources.map((resource) => localizedResource(resource, language)),
  };
}
