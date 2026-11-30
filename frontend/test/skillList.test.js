import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

let server
let SkillList
let SkillFormModal
let RemoveSkillModal

before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, watch: null } })
  const module = await server.ssrLoadModule('/src/components/my-skills/profile/SkillList.jsx')
  SkillList = module.default
  SkillFormModal = (await server.ssrLoadModule('/src/components/my-skills/profile/SkillFormModal.jsx')).default
  RemoveSkillModal = (await server.ssrLoadModule('/src/components/my-skills/profile/RemoveSkillModal.jsx')).default
})

after(async () => {
  await server?.close()
})

function renderList(skills) {
  return renderToStaticMarkup(createElement(SkillList, { skills }))
}

function skill(proficiency, assessment = null) {
  return { id: 'test-skill', name: 'Test skill', category: 'Creative Skills', proficiency, assessment }
}

test('an empty collection preserves the empty state with Add Skill enabled', () => {
  const page = renderList([])
  assert.match(page, /No skills added yet/)
  assert.match(page, /0 matching skills/)
  assert.match(page, /Your skills and proficiency levels will appear here./)
  assert.match(page, /<button[^>]* aria-haspopup="dialog">.*Add Skill/)
  assert.match(page, /<input[^>]*type="search"/)
  assert.match(page, /<select name="category"><option value="" selected="">All Skills<\/option>/)
  assert.match(page, /<select name="proficiency"><option value="" selected="">All Levels<\/option>/)
  assert.match(page, /<select name="assessment"><option value="" selected="">All Statuses<\/option>/)
  assert.match(page, /<select name="sort"><option value="" selected="">Default order<\/option>/)
  assert.doesNotMatch(page, /<input[^>]*disabled|<select[^>]*disabled/)
  assert.doesNotMatch(page, /skill-profile__skill-card/)
})

test('each proficiency renders five segments, the correct fill, and a readable label', () => {
  const levels = ['Beginner', 'Elementary', 'Intermediate', 'Advanced', 'Expert']

  for (const [index, level] of levels.entries()) {
    const page = renderList([skill(level)])
    const score = index + 1
    assert.match(page, /<h3>Test skill<\/h3>/)
    assert.match(page, /Creative Skills/)
    assert.match(page, /<svg[^>]*class="lucide lucide-palette"/)
    assert.match(page, new RegExp(`aria-valuenow="${score}" aria-valuetext="${level}, level ${score} of 5"`))
    assert.equal([...page.matchAll(/data-filled=/g)].length, 5)
    assert.equal([...page.matchAll(/data-filled="true"/g)].length, score)
    assert.match(page, /Self-reported/)
    assert.match(page, /Not assessed/)
    assert.match(page, /aria-label="Actions for Test skill" aria-haspopup="menu" aria-expanded="false"/)
    assert.doesNotMatch(page, /role="menuitem"/)
    assert.doesNotMatch(page, /No skills added yet/)
  }
})

test('the edit form prepopulates self-reported fields and labels the separate assessment result', () => {
  const selected = { ...skill('Beginner', { status: 'completed', proficiency: 'Expert' }), description: 'A note' }
  const page = renderToStaticMarkup(createElement(SkillFormModal, { skill: selected, skills: [selected] }))

  assert.match(page, />Edit Skill<\/h2>/)
  assert.match(page, /value="Test skill"/)
  assert.match(page, /<option value="creative" selected="">Creative Skills<\/option>/)
  assert.match(page, /<option selected="">Beginner<\/option>/)
  assert.match(page, />A note<\/textarea>/)
  assert.match(page, /Assessed level: Expert\. This field edits your self-reported level\./)
  assert.match(page, /Basic knowledge and limited practical experience\./)
  assert.match(page, /Only capitalization or spacing can change/)
  assert.match(page, />Save Changes<\/button>/)
})

test('unsupported values render safe fallbacks and are left unselected in Edit', () => {
  const unknown = { ...skill('Unknown', { status: 'completed', proficiency: 'Unsupported' }), category: 'Unknown' }
  const list = renderList([unknown])
  assert.match(list, /Uncategorized/)
  assert.match(list, /Proficiency not set/)
  assert.match(list, /Assessment completed/)
  assert.doesNotMatch(list, /role="meter"|Unsupported/)
  const form = renderToStaticMarkup(createElement(SkillFormModal, { skill: unknown, skills: [unknown] }))
  assert.match(form, /<option value="" selected="">Choose a category<\/option>/)
  assert.match(form, /<option value="" selected="">Choose a level<\/option>/)
  assert.doesNotMatch(form, /Assessed level: Unsupported/)
})

test('removal discloses the selected record and the relevant assessment impact', () => {
  const render = assessment => renderToStaticMarkup(createElement(RemoveSkillModal, { skill: skill('Expert', assessment) }))
  const completed = render({ status: 'completed', proficiency: 'Expert' })
  assert.match(completed, />Remove Skill\?<\/h2>/)
  assert.match(completed, /remove <strong>Test skill<\/strong> from your skill profile/)
  assert.match(completed, /The completed assessment record for this skill will also be removed\./)
  assert.match(completed, /This action cannot be undone\./)
  assert.match(render({ status: 'in-progress' }), /The in-progress assessment for this skill will also be removed\./)
  assert.doesNotMatch(render(null), /assessment.*also be removed/)
})

test('assessment status and proficiency provenance render independently', () => {
  const pending = renderList([skill('Expert', { status: 'in-progress' })])
  assert.match(pending, /Assessment in progress/)
  assert.match(pending, /Self-reported/)

  const completed = renderList([skill('Expert', { status: 'completed', proficiency: 'Elementary' })])
  assert.match(completed, /Assessment completed/)
  assert.match(completed, />Assessed<\/span>/)
  assert.match(completed, /Elementary, level 2 of 5/)
  assert.doesNotMatch(completed, /Self-reported/)

  const completedWithoutLevel = renderList([skill('Advanced', { status: 'completed' })])
  assert.match(completedWithoutLevel, /Assessment completed/)
  assert.match(completedWithoutLevel, /Self-reported/)

  const unset = renderList([skill(null)])
  assert.match(unset, /Proficiency not set/)
  assert.doesNotMatch(unset, /role="meter"/)
})
