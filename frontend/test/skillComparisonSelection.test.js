import assert from 'node:assert/strict'
import test from 'node:test'
import {
  canContinueComparison, getComparisonType, isComparisonSkillEligible, reconcileComparisonSelection, toggleComparisonSkill,
} from '../src/components/my-skills/comparison/skillComparisonSelection.js'

const rated = { id: 'sql', name: 'SQL', proficiency: 'Intermediate' }
const other = { id: 'python', name: 'Python', proficiency: 'Beginner' }
const assessed = {
  ...rated, assessment: { status: 'completed', proficiency: 'Advanced' },
  assessmentActivity: { status: 'awaiting-evaluation', resultId: 'validated-attempt' },
}

test('only supported comparison types can be selected', () => {
  for (const type of [null, undefined, '__proto__', 'constructor', 'Skill vs Skill', ['skill-vs-skill']]) {
    assert.equal(getComparisonType(type), null)
    assert.equal(canContinueComparison(['sql'], [rated], type), false)
  }
})

test('skill versus skill needs at least two distinct eligible skills', () => {
  const type = 'skill-vs-skill'
  assert.equal(canContinueComparison(['sql'], [rated, other], type), false)
  assert.equal(canContinueComparison(['sql', 'sql'], [rated, other], type), false)
  assert.equal(canContinueComparison(['sql', 'python'], [rated, other], type), true)
  assert.equal(isComparisonSkillEligible({ ...rated, proficiency: 'unsupported' }, type), false)
  assert.equal(isComparisonSkillEligible({ ...rated, name: ' ' }, type), false)
})

test('current versus target replaces the current choice and requires exactly one', () => {
  const type = 'current-vs-target'
  const skills = [rated, other]
  assert.deepEqual(toggleComparisonSkill(['sql'], 'python', skills, type), ['python'])
  assert.equal(canContinueComparison(['sql', 'python'], skills, type), false)
  assert.equal(canContinueComparison(['sql'], skills, type), true)
  assert.equal(canContinueComparison([], skills, type), false)
})

test('self-reported versus assessed requires both levels and a validated evaluation reference', () => {
  const type = 'self-reported-vs-assessed'
  assert.equal(canContinueComparison(['sql'], [assessed], type), true)
  for (const skill of [
    rated, { ...assessed, proficiency: null }, { ...assessed, assessmentActivity: null },
    { ...assessed, assessment: { status: 'completed', proficiency: 'unknown' } },
    { ...assessed, assessmentActivity: { ...assessed.assessmentActivity, status: 'loading' } },
  ]) assert.equal(isComparisonSkillEligible(skill, type), false)
})

test('reconciliation removes duplicates and skills absent or ineligible in the current collection', () => {
  const type = 'skill-vs-skill'
  assert.deepEqual(reconcileComparisonSelection(['sql', 'sql', 'removed', 'other-workspace', 'python'], [rated, other], type), ['sql', 'python'])
  assert.deepEqual(reconcileComparisonSelection(['sql', 'python'], [other], type), ['python'])
  assert.deepEqual(toggleComparisonSkill(['sql'], 'invalid', [other], type), [])
  assert.deepEqual(toggleComparisonSkill(['python'], 'python', [other], type), [])
  assert.deepEqual(reconcileComparisonSelection(['sql'], [rated], 'self-reported-vs-assessed'), [])
})
