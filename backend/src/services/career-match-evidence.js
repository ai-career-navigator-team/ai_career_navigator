import { getQuestion, roleEvidenceTags, scoringKeywords } from './assessment.js';
import { reflectionDirectionFields } from './assessment-directions.js';
import { localizeBankQuestion } from './assessment-language.js';
import { compareSkillsToCareers } from './skill-comparison.js';

export function careerEvidence(answers, skills, language) {
  const entries = [];
  for (const answer of answers) {
    const question = getQuestion(answer.question_id);
    if (!question) continue;
    const selected = answer.option_ids ?? [answer.option_id];
    const localized = localizeBankQuestion(question, language);
    for (const option of localized.options.filter(({ id }) => selected.includes(id))) {
      const tags = Object.keys(option.weights ?? {}).filter((tag) => option.weights[tag] > 0);
      const fields = Object.keys(option.fieldWeights ?? {});
      if (!tags.length && !fields.length) continue;
      // Typed scenarios describe hypothetical choices, even in an abilities phase.
      const kind = ['hobbies', 'interests'].includes(question.dimension) ? 'interest'
        : question.dimension === 'abilities' && !question.type ? 'self_reported_ability' : 'preference';
      entries.push({ id: answer.question_id + ':' + option.id, source: 'assessment', kind,
        prompt: localized.text, text: option.label, tags, fields });
    }
    if (answer.custom_answer) {
      entries.push({ id: answer.question_id + ':text', source: 'assessment', kind: 'reflection',
        prompt: localized.text, text: answer.custom_answer.slice(0, 240),
        tags: scoringKeywords(answer), fields: reflectionDirectionFields(answer.custom_answer) });
    }
  }
  for (const skill of skills.slice(0, 20)) {
    if (skill.practical_assessment) {
      entries.push({ id: 'practical:' + skill.id, source: 'skills', kind: 'recorded_practice',
        text: skill.name, level: skill.practical_assessment.level });
    }
    if (skill.self_assessment) {
      entries.push({ id: 'self:' + skill.id, source: 'skills', kind: 'self_reported_skill',
        text: skill.name, level: skill.self_assessment.level });
    }
  }
  return entries;
}

export function addCareerEvidence(recommendations, entries, skills, language, roles) {
  const byId = new Map(roles.map((role) => [role.id, role]));
  const chinese = language === 'zh-CN';
  const comparisons = compareSkillsToCareers(skills, recommendations.professions, language);
  return {
    ...recommendations,
    professions: recommendations.professions.map((profession, index) => {
      const field = profession.market_pulse?.career_field;
      const catalogRole = byId.get(profession.id);
      const tags = new Set(catalogRole ? roleEvidenceTags(catalogRole) : []);
      const requirements = comparisons.careers[index].requirements;
      const relevantSkills = new Set(requirements.map(({ skill_id }) => skill_id).filter(Boolean).map(String));
      const relevant = entries.map((entry) => ({
        entry, weight: entry.source === 'skills' ? Number(relevantSkills.has(entry.id.split(':')[1])) * 3
          : Number(entry.fields.includes(field)) * (entry.id.startsWith('direction-try-') ? 4 : 3) +
            entry.tags.filter((tag) => tags.has(tag)).length,
      })).filter(({ weight }) => weight > 0).sort((a, b) => b.weight - a.weight);
      const used = new Set();
      const evidence = [];
      for (const { entry: { tags: _tags, fields: _fields, ...entry } } of relevant) {
        const key = entry.kind + ':' + entry.text.trim().toLowerCase();
        if (used.has(key)) continue;
        used.add(key);
        evidence.push(entry);
        if (evidence.length === 3) break;
      }
      const skillGaps = requirements.filter(({ status }) => status !== 'meets_target').slice(0, 3);
      const first = skillGaps[0]?.name;
      const requirement = profession.market_pulse?.education_requirements;
      const difficulty = first
        ? (chinese ? `可以先了解这项技能在实际任务中的要求：${first}。` : `A useful difficulty to explore is how this role applies ${first} in practice.`)
        : (chinese ? '了解入门任务和日常工作节奏。' : 'Check the demands and pace of typical entry tasks.');
      const nextStep = first
        ? (chinese ? `找一个与${first}有关的入门任务，做一个小样并记下自己的感受。` : `Try one introductory task using ${first} and note which parts you would like to repeat.`)
        : (chinese ? '查看一个该职业的典型任务，写下想尝试的部分。' : 'Review a typical task for this role and identify one part you would like to try.');
      return {
        ...profession,
        analysis: {
          evidence, skill_gaps: skillGaps.map(({ key, name, status }) => ({ key, name, status })),
          difficulty, next_step: nextStep,
          ...(typeof requirement === 'string' && requirement && { catalog_education: requirement }),
        },
      };
    }),
  };
}
