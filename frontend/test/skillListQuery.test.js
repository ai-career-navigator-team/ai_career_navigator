import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_SKILL_QUERY, selectVisibleSkills } from '../src/components/my-skills/profile/skillListQuery.js'
import { SKILL_CATEGORIES, SKILL_PROFICIENCY_LEVELS } from '../src/components/my-skills/profile/skillDefinitions.js'
import { getSkillStatistics } from '../src/components/my-skills/profile/skillModel.js'

const skills = Object.freeze([
  { id: 'sql', name: 'SQL', category: 'Technical Skills', proficiency: 'Intermediate', assessment: null },
  { id: 'writing', name: 'Technical Writing', category: 'Technical Skills', proficiency: 'Beginner', assessment: { status: 'completed', proficiency: 'Expert' } },
  { id: 'sheets', name: 'Spreadsheet Analysis', category: 'Digital Skills', proficiency: 'Advanced', assessment: { status: 'in-progress' } },
  { id: 'speaking', name: 'Public   Speaking', category: 'Soft Skills', proficiency: 'Elementary', assessment: null },
  { id: 'research', name: 'Research', category: 'Other', proficiency: null, assessment: { status: 'completed' } },
])

function ids(query, collection = skills) {
  return selectVisibleSkills(collection, { ...DEFAULT_SKILL_QUERY, ...query }).map(skill => skill.id)
}

test('search matches names partially and ignores case and extra whitespace', () => {
  assert.deepEqual(ids({ search: '  LiC   spEAK  ' }), ['speaking'])
  assert.deepEqual(ids({ search: 'wriT' }), ['writing'])
  assert.deepEqual(ids({ search: 'Digital Skills' }), [])
  assert.deepEqual(ids({ search: '   ' }), ids())
})

test('every shared category and proficiency option can be filtered', () => {
  for (const { id: category } of SKILL_CATEGORIES) {
    const fixture = { ...skills[0], category }
    assert.deepEqual(ids({ category }, [fixture]), ['sql'])
  }
  for (const { label: proficiency } of SKILL_PROFICIENCY_LEVELS) {
    const fixture = { ...skills[0], proficiency }
    assert.deepEqual(ids({ proficiency }, [fixture]), ['sql'])
  }
  assert.deepEqual(ids({ category: 'Technical Skills' }), ['sql', 'writing'])
  assert.deepEqual(ids({ proficiency: 'Expert' }), ['writing'])
  assert.deepEqual(ids({ proficiency: 'Beginner' }), [])
})

test('only completed assessments count as assessed, including assessments without a level', () => {
  assert.deepEqual(ids({ assessment: 'assessed' }), ['writing', 'research'])
  assert.deepEqual(ids({ assessment: 'not-assessed' }), ['sql', 'sheets', 'speaking'])
})

test('filters combine and reset without affecting overview statistics', () => {
  const query = { search: 'wri', category: 'Technical Skills', proficiency: 'Expert', assessment: 'assessed' }
  assert.deepEqual(ids(query), ['writing'])
  assert.deepEqual(ids({ ...query, assessment: 'not-assessed' }), [])
  assert.equal(selectVisibleSkills([], query).length, 0)
  assert.deepEqual(ids(DEFAULT_SKILL_QUERY), ['sql', 'writing', 'sheets', 'speaking', 'research'])
  assert.deepEqual(getSkillStatistics(skills), { total: 5, assessed: 2, advanced: 2 })
})

test('all sorting options preserve collection order and place missing proficiency last', () => {
  assert.deepEqual(ids({ sort: 'name-asc' }), ['speaking', 'research', 'sheets', 'sql', 'writing'])
  assert.deepEqual(ids({ sort: 'name-desc' }), ['writing', 'sql', 'sheets', 'research', 'speaking'])
  assert.deepEqual(ids({ sort: 'proficiency-desc' }), ['writing', 'sheets', 'sql', 'speaking', 'research'])
  assert.deepEqual(ids({ sort: 'proficiency-asc' }), ['speaking', 'sql', 'sheets', 'writing', 'research'])
  assert.deepEqual(ids({ sort: '' }), ['sql', 'writing', 'sheets', 'speaking', 'research'])
  const tied = [{ ...skills[0], proficiency: 'Elementary' }, skills[3]]
  assert.deepEqual(ids({ sort: 'proficiency-desc' }, tied), ['sql', 'speaking'])
})

test('results recalculate as skills are added, edited, and removed', () => {
  const query = { search: 'sql', category: 'Technical Skills' }
  const added = [...skills, { ...skills[0], id: 'new', name: 'SQL tuning' }]
  const edited = added.map(skill => skill.id === 'sql' ? { ...skill, name: 'Database design' } : skill)
  const removed = edited.filter(skill => skill.id !== 'new')
  assert.deepEqual(ids(query), ['sql'])
  assert.deepEqual(ids(query, added), ['sql', 'new'])
  assert.deepEqual(ids(query, edited), ['new'])
  assert.deepEqual(ids(query, removed), [])
})
