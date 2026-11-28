import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  createSelfReportedSkill, getSkillProficiency, getSkillStatistics,
  validateSkillForm,
} from '../src/components/my-skills/profile/skillModel.js'
import { SKILL_CATEGORIES, SKILL_PROFICIENCY_LEVELS } from '../src/components/my-skills/profile/skillDefinitions.js'
import { findSkillSuggestions } from '../src/components/my-skills/profile/skillSuggestions.js'

const fields = { name: 'Custom skill', category: 'Other', proficiency: 'Advanced', description: '' }

test('requires a name, supported category and supported level', () => {
  const { errors } = validateSkillForm({ name: ' \t ', category: '', proficiency: '', description: '' }, [])
  assert.deepEqual(Object.keys(errors), ['name', 'category', 'proficiency'])
  assert.deepEqual(Object.keys(validateSkillForm({ ...fields, category: 'Unknown', proficiency: 'Unknown' }, []).errors),
    ['category', 'proficiency'])
})

test('accepts custom names, trims fields, and preserves interior description text', () => {
  const result = validateSkillForm({
    name: '  Customer   Discovery  ',
    category: ' Soft Skills ',
    proficiency: ' Expert ',
    description: '  First line\nSecond line  ',
  }, [])

  assert.deepEqual(result, { values: {
    name: 'Customer Discovery', category: 'soft', proficiency: 'Expert',
    description: 'First line\nSecond line',
  }, errors: {} })
})

test('prevents duplicates across categories, casing and extra spaces', () => {
  const existing = [{ ...fields, name: 'Custom  Skill' }]
  const { errors } = validateSkillForm({ ...fields, name: ' cUsToM skill ', category: 'Creative Skills' }, existing)
  assert.deepEqual(Object.keys(errors), ['name'])
})

test('accepts the supported categories and all five proficiency levels', () => {
  assert.equal(SKILL_CATEGORIES.length, 7)
  assert.equal(SKILL_PROFICIENCY_LEVELS.length, 5)
  for (const { id: category } of SKILL_CATEGORIES) {
    for (const { label: proficiency } of SKILL_PROFICIENCY_LEVELS) {
      assert.deepEqual(validateSkillForm({ ...fields, category, proficiency }, []).errors, {})
    }
  }
})

test('new skills have distinct stable IDs and update counts as self-reported skills', () => {
  const skill = createSelfReportedSkill(fields)
  const second = createSelfReportedSkill({ ...fields, name: 'Another skill', proficiency: 'Beginner' })
  assert.ok(skill.id)
  assert.notEqual(skill.id, second.id)
  assert.equal(skill.assessment, null)
  assert.deepEqual(getSkillProficiency(skill), { level: 'Advanced', source: 'Self-reported' })
  assert.deepEqual(getSkillStatistics([skill, second]), { total: 2, assessed: 0, advanced: 1 })
})

test('searches the local suggestions by name or category', () => {
  assert.deepEqual(findSkillSuggestions('  PROJECT manageMENT '), [{ name: 'Project management', category: 'management' }])
  assert.ok(findSkillSuggestions('language skills').every(skill => skill.category === 'language'))
  assert.equal(findSkillSuggestions('language skills').length, 2)
  assert.deepEqual(findSkillSuggestions('not in the local catalog'), [])
})
