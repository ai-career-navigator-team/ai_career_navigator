import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import react from '@vitejs/plugin-react'
import { createServer } from 'vite'

const server = await createServer({ configFile: false, plugins: [react()], server: { middlewareMode: true, ws: false } })
after(() => server.close())
const [{ validateCareerGuidance, createCareerGuidanceViewModel }, { createCareerGuidanceService },
  { createCareerGuidancePreview }, { default: Home }, { default: GuidanceView }] = await Promise.all([
  server.ssrLoadModule('/src/services/careerGuidance/careerGuidanceData.js'),
  server.ssrLoadModule('/src/services/careerGuidance/careerGuidanceService.js'),
  server.ssrLoadModule('/src/services/careerGuidance/careerGuidancePreviewAdapter.js'),
  server.ssrLoadModule('/src/components/career-test/home/CareerTestHome.jsx'),
  server.ssrLoadModule('/src/components/career-test/guidance/CareerGuidanceView.jsx')
])

const workspace = 'guidance-test-workspace'
const versions = { methodology: 'verified-analysis-method', framework: 'framework-1', questions: 'questions-1' }
const createdAt = '2026-09-30T12:00:00Z'
const identity = { sessionId: 'latest', methodologyVersion: versions.methodology }
const readyPayload = (sourceAssessmentId = identity.sessionId) => ({
  schemaVersion: '1', status: 'ready', sourceAssessmentId, analysisMethodologyVersion: versions.methodology,
  guidanceId: 'plan-1', createdAt, sections: { summary: 'Explore role options.', goals: [] }
})
const entries = [
  { sessionId: 'latest', completedAt: createdAt }, { sessionId: 'earlier', completedAt: '2026-09-29T12:00:00Z' }
]
const source = {
  isAuthorized: id => id === workspace,
  history: async () => ({ status: 'ready', entries }),
  retrieve: async (_workspaceId, sessionId) => ({ status: 'ready', profile: { sessionId, versions } })
}
const neverDeleted = async () => false
const serviceFor = options => createCareerGuidanceService({ source, isDeleted: neverDeleted, ...options })
const render = (Component, props, path = '/career-test/guidance') => renderToStaticMarkup(
  createElement(MemoryRouter, { initialEntries: [path] }, createElement(Component, props))
)

test('guidance uses a versioned, source-bound contract and preserves omitted and empty sections', () => {
  const payload = readyPayload()
  payload.sections.skills = [{ id: 'skill', title: '<Plain text>', description: 'Practice a skill.' }]
  const model = createCareerGuidanceViewModel(validateCareerGuidance(payload, identity))
  assert.equal(model.status, 'partial')
  assert.equal(model.sourceAssessmentId, 'latest')
  assert.deepEqual(model.cards.goals, { availability: 'empty', entries: [] })
  assert.deepEqual(model.cards.savedPlans, { availability: 'unavailable' })
  assert.deepEqual(model.cards.skills, { availability: 'available', entries: payload.sections.skills })
  assert.notEqual(model.cards.skills.entries[0], payload.sections.skills[0])
  assert.match(render(GuidanceView, { guidance: model }), /&lt;Plain text&gt;/)
  for (const replacement of [
    { sourceAssessmentId: 'earlier' }, { schemaVersion: '2' }, { analysisMethodologyVersion: 'unknown' },
    { guidanceId: undefined }, { createdAt: '2026-02-30T12:00:00Z' }, { updatedAt: '2025-09-30T12:00:00Z' },
    { rawAnswers: ['private'] }, { status: 'pending' }, { sections: { summary: '' } },
    { sections: { goals: Array(1) } }, { sections: { skills: [{ id: 'a', title: 'A', compatibility: 90 }] } },
    { sections: { goals: [{ id: 'a', title: 'A' }, { id: 'a', title: 'B' }] } }
  ]) assert.throws(() => validateCareerGuidance({ ...payload, ...replacement }, identity), /Invalid career guidance/)
})

test('production availability reads verified history without generating or projecting guidance', async () => {
  const service = serviceFor({ source: { ...source, retrieve: () => assert.fail('No provider should require an analysis read') } })
  assert.deepEqual(await service.retrieve(workspace), { status: 'unavailable', reason: 'provider-unavailable', sourceAssessmentId: 'latest' })
  assert.equal((await service.retrieve(workspace, 'earlier')).sourceAssessmentId, 'earlier')
  assert.equal((await service.retrieve(workspace, 'missing')).reason, 'missing-source')
  for (const [history, expected] of [
    [{ status: 'empty', entries: [] }, { status: 'empty' }],
    [{ status: 'incompatible' }, { status: 'unavailable', reason: 'incompatible-source' }],
    [{ status: 'failed' }, { status: 'failed', reason: 'storage-failure' }]
  ]) {
    const service = serviceFor({ source: { ...source, history: async () => history } })
    assert.deepEqual(await service.retrieve(workspace), expected)
  }
  const html = render(GuidanceView, { guidance: await service.retrieve(workspace, 'earlier') })
  assert.match(html, /currently unavailable/)
  assert.match(html, /href="\/career-test\/profile\?assessment=earlier"/)
  assert.doesNotMatch(html, /View My Guidance|synthetic guidance data|Explore role options/)
  const empty = render(GuidanceView, { guidance: { status: 'empty' } })
  assert.match(empty, /href="\/career-test\/assessment"/)
  assert.doesNotMatch(empty, /<button/)
})

test('the provider receives only the exact validated source identity and request signal', async () => {
  const { signal } = new AbortController()
  const provider = { async retrieve(owner, request, receivedSignal) {
    assert.equal(owner, workspace)
    assert.deepEqual(request, { sessionId: 'earlier', frameworkVersion: versions.framework,
      questionSetVersion: versions.questions, methodologyVersion: versions.methodology })
    assert.equal(receivedSignal, signal)
    return readyPayload('earlier')
  } }
  assert.equal((await serviceFor({ provider }).retrieve(workspace, 'earlier', signal)).sourceAssessmentId, 'earlier')
  const mismatch = serviceFor({ provider: { retrieve: async () => readyPayload('earlier') } })
  assert.deepEqual(await mismatch.retrieve(workspace), { status: 'failed', reason: 'invalid-guidance' })
  const wrongAnalysis = serviceFor({ provider, source: { ...source, retrieve: async () => ({
    status: 'ready', profile: { sessionId: 'different', versions }
  }) } })
  assert.equal((await wrongAnalysis.retrieve(workspace)).reason, 'incompatible-source')
})

test('analysis availability gates provider reads and guidance lifecycle statuses retain no section content', async () => {
  for (const status of ['pending', 'processing', 'unavailable', 'failed']) {
    const service = serviceFor({
      source: { ...source, retrieve: async () => ({ status }) },
      provider: { retrieve: () => assert.fail('Analysis is not ready') }
    })
    assert.deepEqual(await service.retrieve(workspace), { status, reason: 'source-analysis', sourceAssessmentId: 'latest' })
    const provider = { retrieve: async () => ({ schemaVersion: '1', status,
      sourceAssessmentId: 'latest', analysisMethodologyVersion: versions.methodology }) }
    assert.deepEqual(await serviceFor({ provider }).retrieve(workspace), { status, sourceAssessmentId: 'latest' })
  }
  const failed = serviceFor({ provider: { retrieve: async () => { throw new Error('Hidden failure') } } })
  assert.deepEqual(await failed.retrieve(workspace), { status: 'failed', reason: 'guidance-read-failure' })
})

test('workspace, deletion, and cancellation are rechecked before publishing guidance', async () => {
  const unauthorized = serviceFor({ source: { ...source, history: () => assert.fail('Unauthorized history read') } })
  assert.equal((await unauthorized.retrieve('other-workspace')).reason, 'workspace-unavailable')

  let active = true
  const revoked = serviceFor({ source: { ...source, isAuthorized: () => active }, provider: { async retrieve() {
    active = false
    return readyPayload()
  } } })
  assert.deepEqual(await revoked.retrieve(workspace), { status: 'unavailable', reason: 'workspace-unavailable' })

  let deleted = false
  const removed = serviceFor({ isDeleted: async () => deleted, provider: { async retrieve() {
    deleted = true
    return readyPayload()
  } } })
  assert.deepEqual(await removed.retrieve(workspace), { status: 'unavailable', reason: 'missing-source' })
  assert.equal((await removed.retrieve(workspace, 'latest')).reason, 'missing-source')
  const failedMarker = serviceFor({ isDeleted: async () => { throw new Error('Marker read failed') },
    provider: { retrieve: () => assert.fail('Deletion verification failed') } })
  assert.deepEqual(await failedMarker.retrieve(workspace), { status: 'failed', reason: 'storage-failure' })

  const controller = new AbortController()
  const cancelled = serviceFor({ provider: { async retrieve() {
    controller.abort()
    return readyPayload()
  } } })
  await assert.rejects(cancelled.retrieve(workspace, 'latest', controller.signal), { name: 'AbortError' })
})

test('the stable route and homepage navigation are retained and demonstration scenarios are isolated', async () => {
  const router = await readFile(new URL('../src/App.jsx', import.meta.url), 'utf8')
  assert.match(router, /path: 'guidance',\s*lazy:.*CareerGuidance'\)/)
  assert.match(router, /import\.meta\.env\.DEV \? \[\{\s*path: 'guidance-preview\/:scenario\?'/)
  const home = renderToStaticMarkup(createElement(MemoryRouter, { initialEntries: ['/career-test'] },
    createElement(Routes, null, createElement(Route, { path: '/career-test', element: createElement(Home) }))))
  for (const path of ['assessment', 'profile', 'guidance']) assert.ok(home.includes(`href="/career-test/${path}"`))
  assert.equal(createCareerGuidancePreview('unknown'), null)
  for (const [scenario, status] of [['empty', 'empty'], ['overview', 'ready'], ['partial', 'partial'], ['unavailable', 'unavailable']]) {
    const { service, workspaceId } = createCareerGuidancePreview(scenario)
    const guidance = await service.retrieve(workspaceId)
    assert.equal(guidance.status, status)
    assert.equal((await service.retrieve(workspace)).reason, 'workspace-unavailable')
    const html = render(GuidanceView, { guidance, demonstration: true })
    assert.match(html, /Development preview · synthetic guidance data/)
    assert.doesNotMatch(html, /guidance-fixture-|isolated-career-guidance-demo/)
  }
})
