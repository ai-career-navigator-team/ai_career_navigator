import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import { buildAIInsightsInput, getAIInsightsState } from '../src/components/my-skills/profile/aiInsightsModel.js'
import { getSkillWorkspace } from '../src/services/skillWorkspace.js'

const profile = { id: 'test-user', workspaceId: 'test-workspace' }
const scope = getSkillWorkspace(profile)
const skill = { id: 'a', name: 'SQL', category: 'Technical Skills', proficiency: 'Advanced' }
const input = buildAIInsightsInput(scope, [skill], 'Reporting')
const item = { title: 'Fixture item', explanation: 'Fixture explanation.' }
const response = {
  id: 'fixture-id',
  scope,
  skillCollectionRevision: input.skillCollectionRevision,
  status: 'succeeded',
  generatedAt: '2025-01-15T12:00:00Z',
  analysisSummary: 'Fixture summary.',
  strengths: [item],
  improvements: [item],
  recommendedSkills: [item],
  learningPriorities: [item],
}

let server
let AIInsights

before(async () => {
  server = await createServer({ server: { middlewareMode: true, ws: false, watch: null } })
  AIInsights = (await server.ssrLoadModule('/src/components/my-skills/profile/AIInsights.jsx')).default
})

after(async () => {
  await server?.close()
})

function render(props) {
  return renderToStaticMarkup(createElement(AIInsights, { scope, skills: [skill], careerGoal: 'Reporting', ...props }))
}

test('empty, incomplete and unavailable profiles render without personalized content or active controls', () => {
  for (const [props, title] of [
    [{ skills: [] }, 'Your skill profile is empty'],
    [{ skills: [{ ...skill, proficiency: null }] }, 'More skill information needed'],
    [{}, 'AI service unavailable'],
    [{ skills: null }, 'Loading skill profile'],
    [{ skills: null, storageError: true }, 'Skill profile unavailable'],
  ]) {
    const page = render(props)
    assert.match(page, new RegExp(title))
    assert.match(page, /<button[^>]* disabled=""[^>]*>Generate AI Insights/)
    assert.match(page, /<button[^>]* disabled=""[^>]*>.*View Skill Development/)
    assert.doesNotMatch(page, /Fixture summary|<time/)
  }
})

test('connected service supports ungenerated, pending and failed responses', () => {
  const service = { generate() { throw new Error('Static rendering must never call generate') } }
  const page = render({ service })
  assert.match(page, /Insights not generated/)
  assert.match(page, /<button type="button" aria-describedby="[^"]+">Generate AI Insights/)
  assert.match(render({ service, savedResponse: { ...response, status: 'pending' } }), /Generating insights/)
  assert.match(render({ service, savedResponse: { ...response, status: 'failed' } }), /Generation failed/)
})

test('successful fixtures populate each section and outdated fixtures retain their timestamp', () => {
  const page = render({ savedResponse: response })
  for (const title of ['Skill Profile Analysis', 'Key Strengths', 'Areas for Improvement', 'Skill Recommendations', 'Learning Priorities']) {
    assert.match(page, new RegExp(`<h3>${title}</h3>`))
  }
  assert.match(page, /Fixture summary/)
  assert.equal([...page.matchAll(/Fixture explanation/g)].length, 4)
  assert.match(page, /<ol>/)
  assert.match(page, /<time dateTime="2025-01-15T12:00:00Z"/i)
  assert.match(page, /Regenerate Insights/)
  assert.match(render({ careerGoal: 'Engineering', savedResponse: response }), /Insights are outdated/)
  const emptied = render({ skills: [], savedResponse: response })
  assert.match(emptied, /Your skill profile is empty/)
  assert.match(emptied, /The results shown are outdated/)
})

test('responses are ignored across user and workspace boundaries', () => {
  for (const other of [{ ...profile, id: 'other' }, { ...profile, workspaceId: 'other' }]) {
    const page = render({ scope: getSkillWorkspace(other), savedResponse: response })
    assert.match(page, /AI service unavailable/)
    assert.doesNotMatch(page, /Fixture|Regenerate Insights|<time/)
  }
})

test('revision accounts for all relevant fields and excludes persistence metadata and array order', () => {
  const revisions = (skills, goal = 'Reporting') => buildAIInsightsInput(scope, skills, goal).skillCollectionRevision
  const second = { ...skill, id: 'b' }
  assert.equal(revisions([skill, second]), revisions([{ ...second, revision: 3 }, { ...skill, category: 'technical' }]))
  for (const change of [
    { name: 'Different name' },
    { category: 'digital' },
    { description: 'Different description' },
    { proficiency: 'Beginner' },
    { assessment: { status: 'in-progress' } },
    { assessment: { status: 'completed', proficiency: 'Beginner' } },
  ]) {
    const changed = buildAIInsightsInput(scope, [{ ...skill, ...change }], 'Reporting')
    assert.equal(getAIInsightsState(changed, response, { available: true }).state, 'outdated')
  }
  assert.notEqual(revisions([skill]), revisions([skill, second]))
  assert.notEqual(revisions([skill]), revisions([skill], 'Different goal'))
  const assessed = buildAIInsightsInput(scope, [{ ...skill, assessment: { status: 'completed', proficiency: 'Beginner' } }])
  assert.equal(assessed.skills[0].assessedProficiency, 'Beginner')
  assert.equal(assessed.skills[0].selfReportedProficiency, 'Advanced')
  assert.equal(input.skills[0].assessedProficiency, null)
})
