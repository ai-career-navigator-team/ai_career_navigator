import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getSkillProficiency, getSkillStatistics, updateSkill, validateSkillForm } from '../src/components/my-skills/profile/skillModel.js'

const fields = { name: 'Writing', category: 'Creative Skills', proficiency: 'Intermediate', description: 'Original note' }
const first = { ...fields, id: 'one', assessment: null }
const second = { ...first, name: 'Research', id: 'two' }

test('editing updates all supported fields in place and preserves identifiers', () => {
  const original = [first, second]
  const result = updateSkill(original, first.id, {
    name: '  Public   speaking ', category: 'Soft Skills', proficiency: 'Advanced', description: ' New note ',
  })
  assert.deepEqual(result[0], {
    id: 'one', name: 'Public speaking', category: 'Soft Skills', proficiency: 'Advanced', description: 'New note', assessment: null,
  })
  assert.equal(result[1], second)
  assert.equal(original[0], first)
  assert.deepEqual(getSkillStatistics(result), { total: 2, assessed: 0, advanced: 1 })
})

test('editing excludes its own ID from duplicate checks and validates required fields', () => {
  const skills = [first, second]
  assert.deepEqual(validateSkillForm({ ...fields, name: ' wRITING ' }, skills, first).errors, {})
  assert.match(validateSkillForm({ ...fields, name: ' RESEARCH ' }, skills, first).errors.name, /already/)
  assert.deepEqual(Object.keys(validateSkillForm({ ...fields, name: '', category: '', proficiency: '' }, skills, first).errors),
    ['name', 'category', 'proficiency'])
  assert.equal(updateSkill(skills, first.id, { ...fields, name: 'RESEARCH' }), skills)
  assert.equal(updateSkill(skills, 'unknown', fields), skills)
})

test('completed and in-progress assessments stay attached to the original skill', () => {
  for (const assessment of [
    { status: 'completed', proficiency: 'Expert', recordId: 'assessment-record' },
    { status: 'in-progress', recordId: 'assessment-record' },
  ]) {
    const original = { ...first, assessment }
    const skills = [original]
    const unrelated = { ...fields, name: 'Python', proficiency: 'Beginner' }
    assert.match(validateSkillForm(unrelated, skills, original).errors.name, /original skill name/)
    assert.equal(updateSkill(skills, original.id, unrelated), skills)

    const [updated] = updateSkill(skills, original.id, { ...fields, name: ' WRITING ', proficiency: 'Beginner' })
    assert.equal(updated.id, original.id)
    assert.equal(updated.assessment, assessment)
    assert.equal(updated.proficiency, 'Beginner')
    assert.deepEqual(getSkillProficiency(updated), assessment.status === 'completed'
      ? { level: 'Expert', source: 'Assessed' }
      : { level: 'Beginner', source: 'Self-reported' })
  }
})
