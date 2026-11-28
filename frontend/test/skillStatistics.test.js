import assert from 'node:assert/strict'
import { test } from 'node:test'
import { getSkillStatistics } from '../src/components/my-skills/profile/skillModel.js'

function createSkill(id, proficiency, assessment = null) {
  return { id, name: id, category: 'Test category', proficiency, assessment }
}

test('an empty skill collection has zero counts', () => {
  assert.deepEqual(getSkillStatistics([]), { total: 0, assessed: 0, advanced: 0 })
})

test('Advanced and Expert proficiency count without a completed assessment', () => {
  const skills = [
    createSkill('a', 'Beginner'),
    createSkill('b', 'Intermediate'),
    createSkill('c', 'Advanced'),
    createSkill('d', 'Expert', { status: 'in-progress' }),
    createSkill('e', null),
    createSkill('f', 'Elementary'),
  ]

  assert.deepEqual(getSkillStatistics(skills), { total: 6, assessed: 0, advanced: 2 })
})

test('only completed assessments count, regardless of proficiency', () => {
  const skills = [
    createSkill('a', 'Beginner', { status: 'completed' }),
    createSkill('b', null, { status: 'completed' }),
    createSkill('c', 'Expert', { status: 'completed' }),
    createSkill('d', 'Intermediate', { status: 'in-progress' }),
    createSkill('e', 'Advanced'),
  ]

  assert.deepEqual(getSkillStatistics(skills), { total: 5, assessed: 3, advanced: 2 })
})

test('counts follow additions, proficiency edits, assessment completion, and removals', () => {
  const added = [createSkill('a', 'Intermediate', { status: 'in-progress' })]
  const edited = added.map(skill => ({ ...skill, proficiency: 'Expert' }))
  const assessed = edited.map(skill => ({ ...skill, assessment: { status: 'completed' } }))
  const removed = assessed.filter(skill => skill.id !== 'a')

  assert.deepEqual(getSkillStatistics(added), { total: 1, assessed: 0, advanced: 0 })
  assert.deepEqual(getSkillStatistics(edited), { total: 1, assessed: 0, advanced: 1 })
  assert.deepEqual(getSkillStatistics(assessed), { total: 1, assessed: 1, advanced: 1 })
  assert.deepEqual(getSkillStatistics(removed), { total: 0, assessed: 0, advanced: 0 })
})

test('Advanced Skills follows the displayed assessed level when there is a result', () => {
  const skills = [
    createSkill('a', 'Expert', { status: 'completed', proficiency: 'Elementary' }),
    createSkill('b', null, { status: 'completed', proficiency: 'Advanced' }),
    createSkill('c', 'Advanced', { status: 'completed' }),
  ]

  assert.deepEqual(getSkillStatistics(skills), { total: 3, assessed: 3, advanced: 2 })
})
