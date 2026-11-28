import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  getProficiencyDefinition, getSkillCategory, SKILL_CATEGORIES, SKILL_PROFICIENCY_LEVELS,
} from '../src/components/my-skills/profile/skillDefinitions.js'
import { getEffectiveProficiencyRank, getSkillProficiency, getSkillStatistics, updateSkill } from '../src/components/my-skills/profile/skillModel.js'
import { DEFAULT_SKILL_QUERY, selectVisibleSkills } from '../src/components/my-skills/profile/skillListQuery.js'

test('all category IDs resolve to the same metadata as their legacy display labels', () => {
  assert.deepEqual(SKILL_CATEGORIES.map(({ id }) => id), ['technical', 'soft', 'digital', 'language', 'management', 'creative', 'other'])
  const icons = new Set(SKILL_CATEGORIES.map(({ icon }) => icon))
  assert.equal(icons.size, 7)
  for (const category of SKILL_CATEGORIES) {
    assert.ok(category.description && category.icon)
    assert.equal(getSkillCategory(category.id), category)
    assert.equal(getSkillCategory(category.label), category)
  }
  assert.equal(getSkillCategory('Unknown category'), null)
  assert.equal(getSkillCategory(undefined), null)
})

test('all five proficiency levels have explicit ranks and descriptions', () => {
  assert.deepEqual(SKILL_PROFICIENCY_LEVELS.map(({ label, rank }) => [label, rank]), [
    ['Beginner', 1], ['Elementary', 2], ['Intermediate', 3], ['Advanced', 4], ['Expert', 5],
  ])
  for (const level of SKILL_PROFICIENCY_LEVELS) {
    assert.ok(level.description)
    assert.equal(getProficiencyDefinition(level.label), level)
  }
  for (const value of [null, undefined, 'Unsupported', 0, 100]) {
    assert.equal(getProficiencyDefinition(value), null)
  }
})

test('unsupported proficiency falls back safely while assessment completion remains independent', () => {
  const valid = { id: 'valid', category: 'Technical Skills', name: 'Valid', proficiency: 'Advanced', assessment: { status: 'completed', proficiency: 'Unknown' } }
  const unknown = { id: 'unknown', category: 'Deprecated', name: 'Unknown', proficiency: 'Unsupported', assessment: null }
  assert.deepEqual(getSkillProficiency(valid), { level: 'Advanced', source: 'Self-reported' })
  assert.deepEqual(getSkillProficiency(unknown), { level: null, source: null })
  assert.equal(getEffectiveProficiencyRank(valid), 4)
  assert.equal(getEffectiveProficiencyRank(unknown), 0)
  assert.deepEqual(getSkillStatistics([valid, unknown]), { total: 2, assessed: 1, advanced: 1 })
  assert.deepEqual(selectVisibleSkills([unknown, valid], { ...DEFAULT_SKILL_QUERY, sort: 'proficiency-asc' }), [valid, unknown])
  assert.deepEqual(selectVisibleSkills([unknown, valid], { ...DEFAULT_SKILL_QUERY, category: 'technical' }), [valid])
  assert.deepEqual(selectVisibleSkills([unknown, valid], { ...DEFAULT_SKILL_QUERY, category: 'other' }), [])
})

test('saving with a category ID preserves the skill and its assessed proficiency', () => {
  const skill = {
    id: 'saved-id', name: 'Writing', category: 'Creative Skills', proficiency: 'Beginner',
    assessment: { status: 'completed', proficiency: 'Expert', evidenceId: 'assessment-id' },
  }
  const [updated] = updateSkill([skill], skill.id, { ...skill, category: 'creative', proficiency: 'Advanced' })
  assert.equal(updated.id, skill.id)
  assert.equal(updated.assessment, skill.assessment)
  assert.equal(updated.category, 'creative')
  assert.deepEqual(getSkillProficiency(updated), { level: 'Expert', source: 'Assessed' })
})
