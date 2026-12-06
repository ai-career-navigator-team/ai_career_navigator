import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'

const server = await createServer({ configFile: false, plugins: [react()], server: { middlewareMode: true, ws: false } })
after(() => server.close())
const [preview, distribution, view, contract, serviceModule, repository, fixture] = await Promise.all([
  'assessmentPreviewAdapter', 'assessmentResponseDistribution', 'assessmentResultsViewModel',
  'assessmentResultsData', 'assessmentResultsService', 'assessmentRepository', 'assessmentResultsPreviewAdapter'
].map(name => server.ssrLoadModule(`/src/services/assessment/${name}.js`)))

const owner = 'test-workspace'
const createdAt = '2026-01-01T10:00:00Z'
const completedAt = '2026-01-01T10:30:00Z'

function snapshot() {
  const session = preview.createPreviewAssessment('session-a', createdAt)
  let index = 0
  return {
    session, workspaceId: owner, status: 'completed', completionVersion: 1, completedAt,
    answers: session.questions.map(q => [q.id, q.type === 'open_ended' ? 'RAW_WRITTEN_RESPONSE_SENTINEL' :
      [q.options[q.type === 'likert-5' ? index++ : 0].id]])
  }
}

function results(sections, overrides) {
  return {
    sessionId: 'session-a', schemaVersion: '1', frameworkVersion: 'preview-1',
    questionSetVersion: 'preview-1', status: 'ready', resultId: 'result-a',
    methodologyVersion: 'results-demo-v1', createdAt, completedAt, sections, ...overrides
  }
}

function scores(compatibility) {
  return { careerRecommendations: [{ careerId: 'a', title: 'Analyst', compatibility }] }
}

function summarize(record) {
  return distribution.getAssessmentResponseDistribution(record.session, new Map(record.answers))
}

test('all 20 mixed answers produce the five distinct categories in visual order', () => {
  const record = snapshot()
  const outcome = summarize(record)
  assert.equal(outcome.totalQuestions, 20)
  assert.equal(outcome.totalLikertQuestions, 5)
  assert.equal(outcome.answeredLikertQuestions, 5)
  assert.equal(outcome.available, true)
  assert.deepEqual(outcome.categories.map(item => [item.category, item.count, item.percentage]), [
    ['agree', 1, 20], ['neutral', 1, 20], ['disagree', 1, 20],
    ['stronglyAgree', 1, 20], ['stronglyDisagree', 1, 20]
  ])
})

test('partial Likert participation supplies the denominator and preserves raw percentages', () => {
  const record = snapshot()
  const likert = record.session.questions.filter(q => q.type === 'likert-5')
  record.answers = [[likert[0].id, ['option-4']], [likert[1].id, ['option-4']], [likert[2].id, ['option-5']]]
  const outcome = summarize(record)
  assert.equal(outcome.answeredLikertQuestions, 3)
  assert.deepEqual(outcome.categories[0], {
    category: 'agree', count: 2, percentage: 2 / 3 * 100, displayPercentage: 67
  })
  assert.equal(outcome.categories[3].displayPercentage, 33)
})

test('absent, invalid, duplicate, and unknown selections do not enter the denominator', () => {
  const record = snapshot()
  const likert = record.session.questions.filter(q => q.type === 'likert-5')
  record.answers = [[likert[0].id, ['unknown']], [likert[1].id, ['option-1', 'option-1']],
    [likert[2].id, []], [likert[3].id, 'option-1'], ['unknown-question', ['option-1']]]
  const outcome = summarize(record)
  assert.equal(outcome.available, false)
  assert.equal(outcome.answeredLikertQuestions, 0)
  assert.ok(outcome.categories.every(item => item.count === 0 && item.percentage === null && item.displayPercentage === null))
})

test('no Likert questions is distinct from no answered Likert questions', () => {
  const record = snapshot()
  record.session.questions.filter(q => q.type === 'likert-5').forEach(q => { q.type = 'single-choice' })
  const outcome = summarize(record)
  assert.equal(outcome.totalQuestions, 20)
  assert.equal(outcome.totalLikertQuestions, 0)
  assert.equal(outcome.available, false)
})

test('scale identity uses version, question, and option IDs without guessing from labels or position', () => {
  const record = snapshot()
  const first = record.session.questions[0]
  first.options.reverse().forEach(option => { option.label = 'Translated label' })
  assert.equal(summarize(record).categories[4].count, 1)
  first.constructId = 'different-scale'
  assert.equal(summarize(record).answeredLikertQuestions, 4)
  record.session.questions[4].options[0].id = 'different-option'
  assert.equal(summarize(record).answeredLikertQuestions, 3)
  record.session.questionSetVersion = 'unknown-version'
  assert.equal(summarize(record).available, false)
})

test('the view model keeps validated text literal and omits raw answers and storage identities', () => {
  const record = snapshot()
  const analysis = results({
    careerPersonality: { summary: '<b>Profile</b>' },
    aiInsights: { summary: '<script>Untrusted text</script>' },
    careerRecommendations: [
      { careerId: 'b', title: 'Developer', shortDescription: 'Builds things', explanations: ['A reason'],
        relevantSkills: ['Testing'], developmentAreas: ['Documentation'] },
      { careerId: 'a', title: 'Analyst' }
    ]
  })
  const originalRecord = structuredClone(record)
  const originalAnalysis = structuredClone(analysis)
  const model = view.createAssessmentResultsViewModel(record, 'ready', analysis)
  assert.equal(model.profileSummary, '<b>Profile</b>')
  assert.equal(model.aiInsight, '<script>Untrusted text</script>')
  assert.deepEqual(model.careerRecommendations.map(item => item.careerId), ['b', 'a'])
  assert.equal(model.sessionId, record.session.id)
  assert.equal(model.completedAt, completedAt)
  assert.equal(model.totalQuestions, 20)
  assert.equal(model.answeredQuestions, 20)
  assert.ok(!/RAW_WRITTEN_RESPONSE_SENTINEL|workspaceId|resultId/.test(JSON.stringify(model)))
  model.careerRecommendations[0].relevantSkills.push('new')
  model.careerRecommendations[0].explanations.push('new')
  assert.deepEqual(record, originalRecord)
  assert.deepEqual(analysis, originalAnalysis)
})

test('missing analysis and sections stay missing while an explicit empty recommendation list is preserved', () => {
  const record = snapshot()
  const unavailable = view.createAssessmentResultsViewModel(record, 'unavailable')
  assert.equal(unavailable.analysis.available, false)
  assert.equal(unavailable.profileSummary, null)
  assert.equal(unavailable.careerRecommendations, null)
  assert.equal(unavailable.aiInsight, null)
  assert.deepEqual(unavailable.actions, { download: true, retake: true })
  const empty = view.createAssessmentResultsViewModel(record, 'ready', results({ careerRecommendations: [] }))
  assert.equal(empty.analysis.available, true)
  assert.deepEqual(empty.careerRecommendations, [])
  const legacy = view.createAssessmentResultsViewModel(record, 'ready', results({
    aiInsights: { interpretations: ['Legacy insight'] }, careerPersonality: { characteristics: ['Legacy characteristic'] }
  }))
  assert.equal(legacy.aiInsight, 'Legacy insight')
  assert.equal(legacy.profileSummary, null)
})

test('wrong session, versions, status, methodology metadata, and duplicate career IDs are rejected', () => {
  for (const overrides of [
    { sessionId: 'different' }, { questionSetVersion: 'different' }, { frameworkVersion: 'different' },
    { schemaVersion: '2' }, { methodologyVersion: undefined }, { status: 'pending' }
  ]) {
    assert.throws(() => view.createAssessmentResultsViewModel(snapshot(), 'ready', results(undefined, overrides)))
  }
  assert.throws(() => contract.validateAssessmentResults(results({
    careerRecommendations: [{ careerId: 'a', title: 'A' }, { careerId: 'a', title: 'B' }]
  }), snapshot().session))
})

test('compatibility rejects malformed metadata and legacy numeric values stay supported', () => {
  for (const score of [
    { value: NaN, interpretation: 'Test' }, { value: Infinity, interpretation: 'Test' },
    { value: 86, unit: 'unknown', interpretation: 'Test' },
    { value: 86, interpretation: 'Test', scale: { min: 100, max: 0 } }
  ]) assert.throws(() => contract.validateAssessmentResults(results(scores(score)), snapshot().session))
  const analysis = results(scores({ value: 0.82, interpretation: 'Legacy score' }))
  assert.equal(contract.validateAssessmentResults(analysis, snapshot().session), analysis)
  assert.equal(view.createAssessmentResultsViewModel(snapshot(), 'ready', analysis).careerRecommendations[0].matchPercentage, undefined)
})

test('match percentages require recognized methodology, unit, scale and range', () => {
  const percent = { value: 86, unit: 'percent', interpretation: 'Test score' }
  const make = (score, overrides, demonstration = true) => view.createAssessmentResultsViewModel(
    snapshot(), 'ready', results(scores(score), overrides), { demonstration }
  ).careerRecommendations[0]
  assert.equal(make(percent).matchPercentage, 86)
  assert.equal(make({ ...percent, value: 0 }).matchPercentage, 0)
  assert.equal(make({ ...percent, value: 100 }).matchPercentage, 100)
  assert.equal(make(percent, {}, false).matchPercentage, undefined)
  assert.equal(make(percent, { methodologyVersion: 'unrecognized' }).matchPercentage, undefined)
  for (const fields of [{ unit: 'score' }, { value: 101 }, { value: -1 }, { scale: { min: 0, max: 200 } }]) {
    assert.equal(make({ ...percent, ...fields }).matchPercentage, undefined)
  }
})

function service({ readCompleted = async () => snapshot(), isWorkspaceActive = id => id === owner, getStatus, getResults, isDeleted } = {}) {
  const { sections: _sections, ...status } = results()
  return serviceModule.createAssessmentResultsService({
    getStatus: getStatus ?? (async () => status),
    getResults: getResults ?? (async () => results())
  }, { readCompleted, isWorkspaceActive, isDeleted })
}

test('invalid completed answer pairs are classified as incompatible snapshots', () => {
  const record = snapshot()
  record.answers[0] = null
  assert.throws(() => repository.validateCompletedAssessment(record, owner, 'session-a'),
    repository.IncompatibleAssessmentCompletionError)
})

test('one snapshot serves both verified response data and validated analysis', async () => {
  let reads = 0
  const result = await service({ readCompleted: async () => { reads++; return snapshot() } }).retrieve(owner, 'session-a')
  assert.equal(reads, 1)
  assert.equal(result.status, 'ready')
  assert.equal(result.viewModel.responseDistribution.answeredLikertQuestions, 5)
  assert.equal('results' in result, false)
})

test('missing and unauthorized sessions never reach the analysis adapter', async () => {
  let calls = 0
  const getStatus = () => { calls++ }
  const missing = service({ readCompleted: async () => undefined, getStatus })
  const result = await missing.retrieve(owner, 'non-owned-or-missing')
  assert.deepEqual(result, { status: 'unavailable', reason: 'missing-record' })
  assert.equal((await missing.retrieve('other-workspace', 'session-a')).reason, 'workspace-unavailable')
  assert.equal((await service({ getStatus }).retrieve(owner, 'wrong-session')).reason, 'incompatible-record')
  assert.equal(calls, 0)
})

test('read, contract and workspace failures have safe recovery classifications', async () => {
  const broken = error => async () => { throw error }
  assert.equal((await service({ readCompleted: broken(Error('private details')) }).retrieve(owner, 'session-a')).reason, 'storage-failure')
  assert.equal((await service({ readCompleted: broken(new repository.IncompatibleAssessmentCompletionError()) }).retrieve(owner, 'session-a')).reason, 'incompatible-record')
  assert.equal((await service({ getStatus: broken(Error('private details')) }).retrieve(owner, 'session-a')).reason, 'analysis-read-failure')
  assert.equal((await service({ getResults: async () => results(undefined, { resultId: 'changed' }) }).retrieve(owner, 'session-a')).reason, 'invalid-analysis')
})

test('revocation during snapshot and analysis reads prevents publishing presentation data', async () => {
  let active = true
  const isWorkspaceActive = () => active
  const readCompleted = async () => { active = false; return snapshot() }
  assert.equal((await service({ isWorkspaceActive, readCompleted }).retrieve(owner, 'session-a')).reason, 'workspace-unavailable')
  active = true
  const getResults = async () => { active = false; return results() }
  const response = await service({ isWorkspaceActive, getResults }).retrieve(owner, 'session-a')
  assert.equal(response.reason, 'workspace-unavailable')
  assert.equal(response.viewModel, undefined)
})

test('an obsolete session aborts while a new identity can load independently', async () => {
  const controller = new AbortController()
  let finish
  const pending = service({ getStatus: () => new Promise(resolve => { finish = resolve }) })
    .retrieve(owner, 'session-a', controller.signal)
  await Promise.resolve()
  controller.abort()
  const { sections: _sections, ...status } = results()
  finish(status)
  await assert.rejects(pending, { name: 'AbortError' })
  const second = snapshot()
  second.session.id = 'session-b'
  const response = await service({
    readCompleted: async () => second,
    getStatus: async () => ({ ...status, sessionId: 'session-b' }),
    getResults: async () => results(undefined, { sessionId: 'session-b' })
  }).retrieve(owner, 'session-b')
  assert.equal(response.viewModel.sessionId, 'session-b')
})

test('non-ready lifecycle states retain verified response data and avoid analysis retrieval', async () => {
  let reads = 0
  for (const state of ['pending', 'processing', 'unavailable', 'failed']) {
    const { sections: _sections, ...status } = results(undefined, state === 'unavailable' ? {
      status: state, resultId: undefined, methodologyVersion: undefined, createdAt: undefined, completedAt: undefined
    } : { status: state, ...(state === 'failed' && { retryable: true }) })
    const response = await service({
      getStatus: async () => status, getResults: async () => { reads++ }
    }).retrieve(owner, 'session-a')
    assert.equal(response.status, state)
    assert.equal(response.viewModel.analysis.available, false)
    assert.equal(response.viewModel.answeredQuestions, 20)
    assert.equal(response.retryable, state === 'failed')
  }
  assert.equal(reads, 0)
})

const lifecyclePreviews = {
  loading: ['ready'],
  pending: ['pending', 'processing', 'ready'],
  processing: ['processing', 'ready'],
  unavailable: ['unavailable', 'ready'],
  'network-retry': ['analysis-read-failure', 'ready'],
  'repeated-failure': ['analysis-read-failure', 'analysis-read-failure'],
  'analysis-failed': ['failed'],
  'missing-assessment': ['missing-record'],
  'incompatible-version': ['incompatible-record'],
  'invalid-analysis': ['invalid-analysis'],
  'storage-failure': ['storage-failure'],
  unauthorized: ['workspace-unavailable'],
  'revoked-during-loading': ['workspace-unavailable'],
  'stale-session': ['ready']
}

for (const [scenario, outcomes] of Object.entries(lifecyclePreviews)) {
  test(`isolated Results lifecycle: ${scenario}`, async () => {
    const { service, workspaceId, sessionId } = fixture.createResultsPreview(scenario)
    for (const outcome of outcomes) {
      const response = await service.retrieve(workspaceId, sessionId)
      assert.equal(response.reason ?? response.status, outcome)
      if (response.reason) {
        assert.equal(response.viewModel, undefined)
        assert.equal(response.canExport, undefined)
      } else {
        assert.equal(response.viewModel.sessionId, sessionId)
        assert.equal(response.viewModel.analysis.available, outcome === 'ready')
        assert.equal(response.canExport(), true)
      }
    }
  })
}

for (const scenario of fixture.resultsPreviewScenarios.filter(name => !Object.hasOwn(lifecyclePreviews, name))) {
  test(`isolated development scenario resolves via the Results boundary: ${scenario}`, async () => {
    const { service: demoService, sessionId, workspaceId } = fixture.createResultsPreview(scenario)
    const response = await demoService.retrieve(workspaceId, sessionId)
    assert.equal(response.status, 'ready')
    assert.equal(response.viewModel.demonstration, true)
    assert.deepEqual(response.viewModel.actions, { download: true, retake: true })
    assert.equal((await demoService.retrieve(owner, sessionId)).reason, 'workspace-unavailable')
    assert.equal((await demoService.retrieve(workspaceId, 'genuine-record')).reason, 'missing-record')
    if (scenario === 'missing-profile') assert.equal(response.viewModel.profileSummary, null)
    if (scenario === 'missing-insight') assert.equal(response.viewModel.aiInsight, null)
    if (scenario === 'partial') assert.equal(response.viewModel.careerRecommendations, null)
    if (scenario === 'empty-recommendations') assert.deepEqual(response.viewModel.careerRecommendations, [])
    if (scenario === 'no-match-percentages') assert.ok(response.viewModel.careerRecommendations.every(item => item.matchPercentage === undefined))
    if (scenario === 'no-likert-answers') assert.equal(response.viewModel.responseDistribution.available, false)
    if (scenario === 'long-content') assert.ok(response.viewModel.profileSummary.length > 200)
  })
}

test('validated profile summaries retain short, long, multilingual, and markup-like text verbatim', async () => {
  for (const summary of [
    'You enjoy solving practical problems.',
    'You enjoy solving practical problems with others. '.repeat(80).trim(),
    '你喜欢团队协作。 تفضّل العمل المنظّم. Vous aimez résoudre des problèmes.',
    '<img src=x onerror="alert(1)">'
  ]) {
    const response = await service({
      getResults: async () => results({ careerPersonality: { summary } })
    }).retrieve(owner, 'session-a')

    assert.equal(response.status, 'ready')
    assert.equal(response.viewModel.profileSummary, summary)
    assert.equal(response.viewModel.demonstration, false)
  }
})

test('a missing profile summary preserves other Results sections without inventing profile content', async () => {
  const response = await service({ getResults: async () => results({
    careerPersonality: { characteristics: ['Collaborative'] },
    careerRecommendations: [{ careerId: 'analyst', title: 'Analyst' }],
    aiInsights: { summary: 'You value structured work.' }
  }) }).retrieve(owner, 'session-a')

  assert.equal(response.status, 'ready')
  assert.equal(response.viewModel.profileSummary, null)
  assert.equal(response.viewModel.aiInsight, 'You value structured work.')
  assert.equal(response.viewModel.careerRecommendations[0].title, 'Analyst')
  assert.equal(response.viewModel.responseDistribution.answeredLikertQuestions, 5)
})

test('empty or invalid profile summaries follow the existing invalid-analysis path', async () => {
  for (const summary of ['', ' \n\t', null, 17, ['Collaborative'], { text: 'Collaborative' }]) {
    const response = await service({
      getResults: async () => results({ careerPersonality: { summary } })
    }).retrieve(owner, 'session-a')

    assert.equal(response.reason, 'invalid-analysis')
    assert.equal(response.viewModel, undefined)
  }
})

test('a profile summary cannot cross workspace or result session boundaries', async () => {
  let analysisReads = 0
  const request = service({ getResults: async () => {
    analysisReads++
    return results({ careerPersonality: { summary: 'Another session’s profile.' } }, { sessionId: 'session-b' })
  } })

  const foreignWorkspace = await request.retrieve('other-workspace', 'session-a')
  assert.equal(foreignWorkspace.reason, 'workspace-unavailable')
  assert.equal(foreignWorkspace.viewModel, undefined)
  assert.equal(analysisReads, 0)

  const foreignResult = await request.retrieve(owner, 'session-a')
  assert.equal(foreignResult.reason, 'invalid-analysis')
  assert.equal(foreignResult.viewModel, undefined)
  assert.equal(analysisReads, 1)
})

test('the Results dashboard renders profile text safely and shows the approved fallback', async () => {
  const { default: Dashboard } = await server.ssrLoadModule(
    '/src/components/career-test/assessment/results/AssessmentResultsDashboard.jsx'
  )
  const render = sections => renderToStaticMarkup(createElement(Dashboard, {
    viewModel: view.createAssessmentResultsViewModel(snapshot(), 'ready', results(sections))
  }))
  const markup = render({ careerPersonality: { summary: '<img src=x onerror="alert(1)"> 你喜欢团队协作。' } })

  assert.match(markup, /<h2 id="assessment-results-profile">/)
  assert.match(markup, /<p dir="auto">&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt; 你喜欢团队协作。<\/p>/)
  assert.doesNotMatch(markup, /<img\b/)
  assert.match(render({ aiInsights: { summary: 'Insight remains visible.' } }),
    /Your profile summary is not available yet\.[\s\S]*Insight remains visible\./)
})

test('the Results dashboard shows five counts and rounded labels with unrounded bar widths', async () => {
  const { default: Dashboard } = await server.ssrLoadModule(
    '/src/components/career-test/assessment/results/AssessmentResultsDashboard.jsx'
  )
  const record = snapshot()
  const likert = record.session.questions.filter(q => q.type === 'likert-5')
  const likertIds = new Set(likert.map(q => q.id))
  record.answers = record.answers.filter(([id]) => !likertIds.has(id))
  record.answers.push(
    [likert[0].id, ['option-4']], [likert[1].id, ['option-4']], [likert[2].id, ['option-5']],
    [likert[3].id, ['option-3', 'option-3']]
  )
  const render = () => renderToStaticMarkup(createElement(Dashboard, {
    viewModel: view.createAssessmentResultsViewModel(record, 'ready', results())
  }))
  const markup = render()

  assert.match(markup, /18 of 20 questions answered/)
  assert.match(markup, /Based on 3 valid rating-scale responses/)
  assert.match(markup, /<dt>Agree<\/dt><dd>2 responses · 67%<\/dd><dd[^>]+aria-hidden="true"><span style="width:66\.66666666666666%"/)
  assert.match(markup, /<dt>Strongly Agree<\/dt><dd>1 response · 33%<\/dd>/)
  for (const label of ['Neutral', 'Disagree', 'Strongly Disagree']) {
    assert.ok(markup.includes(`<dt>${label}</dt><dd>0 responses · 0%</dd>`))
  }

  record.answers = record.answers.filter(([id]) => !likertIds.has(id))
  const unavailable = render()
  assert.match(unavailable, /15 of 20 questions answered/)
  assert.match(unavailable, /No rating-scale responses are available/)
  assert.equal((unavailable.match(/<dd>0 responses<\/dd>/g) ?? []).length, 5)
  assert.doesNotMatch(unavailable, /career-test-results-bar/)
})

test('the Results dashboard renders every recommendation in backend order, including literal multilingual text', async () => {
  const { default: Dashboard } = await server.ssrLoadModule(
    '/src/components/career-test/assessment/results/AssessmentResultsDashboard.jsx'
  )
  const recommendations = [
    { careerId: 'internal-zero', title: 'Zero', compatibility: { value: 0, unit: 'percent', interpretation: 'Synthetic' } },
    { careerId: 'internal-multilingual', title: 'مهندس · 设计师 <script>', shortDescription: '<img src=x> ' + '分析'.repeat(120) },
    { careerId: 'internal-full', title: 'Full', compatibility: { value: 100, unit: 'percent', interpretation: 'Synthetic' } },
    { careerId: 'internal-fractional', title: 'Fractional', compatibility: { value: 96.5, unit: 'percent', interpretation: 'Synthetic' } }
  ]
  const render = (careerRecommendations, methodologyVersion = 'results-demo-v1') => renderToStaticMarkup(createElement(Dashboard, {
    viewModel: view.createAssessmentResultsViewModel(snapshot(), 'ready',
      results({ careerRecommendations }, { methodologyVersion }), { demonstration: true })
  }))
  for (const count of [1, 3, 4]) {
    assert.equal((render(recommendations.slice(0, count)).match(/<li>/g) ?? []).length, count)
  }
  const markup = render(recommendations)
  assert.match(markup, /<ul[^>]*role="list"/)
  assert.deepEqual([...markup.matchAll(/<h3 dir="auto">(.*?)<\/h3>/g)].map(match => match[1]),
    ['Zero', 'مهندس · 设计师 &lt;script&gt;', 'Full', 'Fractional'])
  assert.match(markup, /Zero<\/h3><span[^>]*>0% Match<\/span><\/div><\/div><button[^>]*aria-label="Zero" aria-haspopup="dialog"/)
  assert.ok(markup.includes('<p dir="auto">&lt;img src=x&gt; ' + '分析'.repeat(120) + '</p>'))
  assert.deepEqual([...markup.matchAll(/<span[^>]*>([\d.]+% Match)<\/span>/g)].map(match => match[1]),
    ['0% Match', '100% Match', '96.5% Match'])
  assert.doesNotMatch(markup, /<script\b|<img\b|internal-|<a\b/)
  assert.doesNotMatch(render(recommendations, 'unrecognized'), /% Match/)
})

test('empty, omitted and unavailable recommendations preserve other available Results content', async () => {
  const { default: Dashboard } = await server.ssrLoadModule(
    '/src/components/career-test/assessment/results/AssessmentResultsDashboard.jsx'
  )
  const record = snapshot()
  const likertIds = new Set(record.session.questions.filter(q => q.type === 'likert-5').map(q => q.id))
  record.answers = record.answers.filter(([id]) => !likertIds.has(id))

  for (const [status, analysis, message] of [
    ['ready', results({ careerRecommendations: [], careerPersonality: { summary: 'Profile preserved.' } }),
      'No career recommendations are available for this assessment.'],
    ['ready', results({ aiInsights: { summary: 'Insight preserved.' } }), 'Career recommendations are not available yet.'],
    ['unavailable', undefined, 'Career recommendations are not available yet.']
  ]) {
    const model = view.createAssessmentResultsViewModel(record, status, analysis)
    const markup = renderToStaticMarkup(createElement(Dashboard, { viewModel: model }))
    assert.ok(markup.includes(message))
    assert.match(markup, /No rating-scale responses are available\./)
    assert.doesNotMatch(markup, /career-test-results-bar|<li>|NaN|Infinity/)
    if (model.profileSummary) assert.ok(markup.includes(model.profileSummary))
    if (model.aiInsight) assert.ok(markup.includes(model.aiInsight))
  }
})

test('details preserve career-specific ordered content and safely render international and markup-like text', async () => {
  const { default: Details } = await server.ssrLoadModule(
    '/src/components/career-test/assessment/results/CareerRecommendationDetails.jsx'
  )
  const record = snapshot()
  const original = structuredClone(record)
  const analysis = results({
    careerRecommendations: [
      { careerId: 'internal-other', title: 'Shared title', explanations: ['Different recommendation explanation'] },
      {
        careerId: 'internal-selected', title: 'Shared title', shortDescription: '操作流程 · مهام المهنة',
        explanations: ['First <img src=x onerror=alert(1)>', 'Second personalized explanation'],
        relevantSkills: ['تحليل العمليات', '調査'.repeat(60)], developmentAreas: ['<script>development</script>'],
        compatibility: { value: 100, unit: 'percent', interpretation: 'Interpretation is separate' }
      }
    ]
  })
  const model = view.createAssessmentResultsViewModel(record, 'ready', analysis, { demonstration: true })
  const markup = renderToStaticMarkup(createElement(Details, {
    recommendation: model.careerRecommendations.find(career => career.careerId === 'internal-selected')
  }))

  assert.match(markup, /<dialog[^>]*aria-labelledby="([^"]+)"[\s\S]*<h2 id="\1">Career Recommendation Details<\/h2>/)
  assert.match(markup, /Career Overview<\/h4><p dir="auto">操作流程 · مهام المهنة<\/p>/)
  assert.match(markup, /First &lt;img src=x onerror=alert\(1\)&gt;<\/li><li dir="auto">Second personalized explanation/)
  assert.match(markup, /Relevant Skills[\s\S]*تحليل العمليات[\s\S]*Development Areas[\s\S]*&lt;script&gt;development&lt;\/script&gt;/)
  assert.ok(markup.includes('調査'.repeat(60)))
  assert.match(markup, /100% Match/)
  assert.doesNotMatch(markup, /<script\b|<img\b|internal-|Different recommendation explanation|Interpretation is separate/)
  assert.deepEqual(record, original)
})

test('title-only and empty optional details show unavailable messages and only a supported match', async () => {
  const { default: Details } = await server.ssrLoadModule(
    '/src/components/career-test/assessment/results/CareerRecommendationDetails.jsx'
  )
  const titleOnly = { careerId: 'title-only', title: 'Analyst' }
  const emptyLists = {
    ...titleOnly, explanations: [], relevantSkills: [], developmentAreas: [],
    compatibility: { value: 0, unit: 'percent', interpretation: 'Preview score' }
  }
  for (const [career, demonstration, methodologyVersion, showMatch] of [
    [titleOnly, true, 'results-demo-v1', false],
    [emptyLists, true, 'results-demo-v1', true],
    [emptyLists, true, 'unsupported-methodology', false],
    [emptyLists, false, 'results-demo-v1', false]
  ]) {
    const model = view.createAssessmentResultsViewModel(snapshot(), 'ready',
      results({ careerRecommendations: [career] }, { methodologyVersion }), { demonstration })
    const markup = renderToStaticMarkup(createElement(Details, { recommendation: model.careerRecommendations[0] }))
    for (const message of [
      'A career overview is not available yet.', 'A personalized explanation is not available yet.',
      'Relevant skills are not available yet.', 'Development areas are not available yet.'
    ]) assert.ok(markup.includes(message))
    assert.equal(markup.includes('0% Match'), showMatch)
  }
})

test('AI Insight renders only the validated summary or legacy interpretation as directional plain text', async () => {
  const { default: Dashboard } = await server.ssrLoadModule(
    '/src/components/career-test/assessment/results/AssessmentResultsDashboard.jsx'
  )
  const summary = 'العمل المنظّم\n日本語 <img src=x> ' + '分析'.repeat(120)
  const renderInsight = sections => {
    const viewModel = view.createAssessmentResultsViewModel(snapshot(), 'ready', results(sections))
    const markup = renderToStaticMarkup(createElement(Dashboard, { viewModel }))
    return markup.match(/<section[^>]*aria-labelledby="assessment-results-insight"[\s\S]*?<\/section>/)[0]
  }
  const insight = renderInsight({ aiInsights: {
    summary, interpretations: ['Legacy interpretation'], developmentSuggestions: ['Separate suggestion']
  } })
  assert.match(insight, /<h2 id="assessment-results-insight"><svg[^>]*aria-hidden="true"/)
  assert.ok(insight.includes('dir="auto">العمل المنظّم\n日本語 &lt;img src=x&gt; ' + '分析'.repeat(120)))
  assert.doesNotMatch(insight, /<img\b|Legacy interpretation|Separate suggestion/)
  assert.match(renderInsight({ aiInsights: { interpretations: ['First legacy entry', 'Second legacy entry'] } }),
    /dir="auto">First legacy entry<\/p>/)

  for (const sections of [undefined, {}, { aiInsights: { interpretations: [], limitations: ['Separate limitation'] } }]) {
    assert.match(renderInsight(sections), /dir="auto">Your AI insight is not available yet\.<\/p>/)
  }
})

test('malformed insight content follows the existing invalid-analysis path', async () => {
  for (const aiInsights of [{ summary: '' }, { summary: 42 }, { interpretations: ['Valid entry', null] }]) {
    const response = await service({ getResults: async () => results({ aiInsights }) }).retrieve(owner, 'session-a')
    assert.equal(response.reason, 'invalid-analysis')
    assert.equal(response.viewModel, undefined)
  }
})

test('report eligibility is bound to the verified result, active workspace and current request', async () => {
  let active = true
  const controller = new AbortController()
  const request = service({ isWorkspaceActive: () => active })
  const response = await request.retrieve(owner, 'session-a', controller.signal)
  assert.equal(response.canExport(), true)
  active = false
  assert.equal(response.canExport(), false)
  active = true
  controller.abort()
  assert.equal(response.canExport(), false)
  assert.equal((await request.retrieve(owner, 'other-session')).canExport, undefined)
  assert.equal((await service({ readCompleted: async () => undefined }).retrieve(owner, 'session-a')).canExport, undefined)
  assert.equal((await service({ getResults: async () => results({}, { resultId: 'invalid' }) })
    .retrieve(owner, 'session-a')).canExport, undefined)
  const badDate = await service({ readCompleted: async () => ({ ...snapshot(), completedAt: '2026-02-30T10:00:00Z' }) })
    .retrieve(owner, 'session-a')
  assert.equal(badDate.canExport(), false)
})

test('the print report renders validated aggregate content and all careers without raw responses or identifiers', async () => {
  const { default: Report } = await server.ssrLoadModule(
    '/src/components/career-test/assessment/results/AssessmentResultsReport.jsx'
  )
  const record = snapshot()
  const original = structuredClone(record)
  const careerRecommendations = [
    {
      careerId: 'internal-first', title: 'First <script> مهنة', shortDescription: 'Professional overview',
      explanations: ['Personalized explanation one', 'Personalized explanation two'],
      relevantSkills: ['Professional skill'], developmentAreas: ['Development opportunity'],
      compatibility: { value: 0, unit: 'percent', interpretation: 'Raw score interpretation' }
    },
    { careerId: 'internal-last', title: 'Second career' }
  ]
  const model = view.createAssessmentResultsViewModel(record, 'ready', results({
    careerPersonality: { summary: 'Profile summary' },
    careerRecommendations,
    aiInsights: { summary: 'Career insight' }
  }), { demonstration: true })
  const markup = renderToStaticMarkup(createElement(Report, { viewModel: model }))
  for (const expected of ['AI Career', 'DEMONSTRATION REPORT — SYNTHETIC DATA', 'January 1, 2026',
    '20 of 20 questions answered (100%)', 'Your Profile', 'Profile summary', 'Your Responses',
    'Based on 5 valid rating-scale responses.', '20%', 'AI Career Recommendations', 'Professional overview',
    'Why This Career Matches You', 'Relevant Skills', 'Professional skill', 'Development Areas',
    'Development opportunity', '0% Match', 'Second career', 'AI Insight', 'Career insight']) {
    assert.ok(markup.includes(expected), expected)
  }
  assert.match(markup, /First &lt;script&gt; مهنة[\s\S]*Personalized explanation one[\s\S]*Personalized explanation two[\s\S]*Second career/)
  assert.doesNotMatch(markup, /<script\b|<button\b|<nav\b|internal-|session-a|result-a|test-workspace|RAW_WRITTEN_RESPONSE_SENTINEL|Raw score interpretation/)
  assert.deepEqual(record, original)
})

test('verified partial reports preserve progress and counts without inventing percentages or analysis', async () => {
  const { default: Report } = await server.ssrLoadModule(
    '/src/components/career-test/assessment/results/AssessmentResultsReport.jsx'
  )
  const demo = fixture.createResultsPreview('no-likert-answers')
  const { viewModel } = await demo.service.retrieve(demo.workspaceId, demo.sessionId)
  const noRatings = renderToStaticMarkup(createElement(Report, { viewModel }))
  assert.match(noRatings, /15 of 20 questions answered \(75%\)/)
  assert.match(noRatings, /No rating-scale responses are available\./)
  assert.equal((noRatings.match(/<td>0<\/td>/g) ?? []).length, 5)
  assert.doesNotMatch(noRatings, /<td>[^<]*%|NaN|Infinity/)

  const record = snapshot()
  const unavailable = await service({ getStatus: async () => ({
    sessionId: record.session.id, frameworkVersion: record.session.frameworkVersion,
    questionSetVersion: record.session.questionSetVersion, schemaVersion: '1', status: 'unavailable'
  }) }).retrieve(owner, record.session.id)
  assert.equal(unavailable.canExport(), true)
  const partial = renderToStaticMarkup(createElement(Report, { viewModel: unavailable.viewModel }))
  for (const expected of ['Analysis is unavailable.', 'Your profile summary is not available yet.',
    'Career recommendations are not available yet.', 'Your AI insight is not available yet.',
    'DEMONSTRATION REPORT — SYNTHETIC DATA', '20%', '20 of 20 questions answered (100%)']) {
    assert.ok(partial.includes(expected), expected)
  }

  const productionSession = { ...record.session, schemaVersion: '2', frameworkVersion: 'real', questionSetVersion: 'real' }
  const productionModel = view.createAssessmentResultsViewModel({ ...record, session: productionSession }, 'unavailable')
  assert.doesNotMatch(renderToStaticMarkup(createElement(Report, { viewModel: productionModel })), /DEMONSTRATION REPORT/)
})

test('the isolated Retake preview replaces only its confirmed draft and refuses obsolete or revoked requests', async () => {
  const demo = fixture.createResultsPreview('partial')
  const drafts = demo.retakeRepository
  const before = await drafts.getLatest(demo.workspaceId)
  const newSession = preview.createPreviewAssessment('independent-demo-retake', createdAt)
  const controller = new AbortController()
  await assert.rejects(drafts.getLatest('other-workspace'))
  await assert.rejects(drafts.startRetake(demo.workspaceId, 'other-source', newSession, before, controller.signal))
  assert.equal(await drafts.getLatest(demo.workspaceId), before)
  await drafts.startRetake(demo.workspaceId, demo.sessionId, newSession, before, controller.signal)
  const after = await drafts.getLatest(demo.workspaceId)
  assert.equal(after.session.id, newSession.id)
  assert.equal(after.questionIndex, 0)
  assert.deepEqual(after.answers, [])
  await assert.rejects(drafts.startRetake(demo.workspaceId, demo.sessionId, newSession, before, controller.signal),
    repository.AssessmentDraftChangedError)
  controller.abort()
  await assert.rejects(drafts.startRetake(demo.workspaceId, demo.sessionId, newSession, after, controller.signal),
    { name: 'AbortError' })
  assert.equal((await demo.service.retrieve(demo.workspaceId, demo.sessionId)).status, 'ready')
  assert.equal(await drafts.getLatest(demo.workspaceId), after)
})

test('career destination resolution requires an explicit contract and matches stable IDs with duplicate titles', async () => {
  const { resolveCareerDestination } = await server.ssrLoadModule('/src/services/assessment/careerDestination.js')
  const demo = fixture.createResultsPreview('career-integration')
  const response = await demo.service.retrieve(demo.workspaceId, demo.sessionId)
  const recommendations = response.viewModel.careerRecommendations
  assert.equal(recommendations[0].title, recommendations[1].title)
  const original = structuredClone(response.viewModel)
  const resolve = id => resolveCareerDestination(id, demo.careerPreview)
  assert.deepEqual(recommendations.map(item => resolve(item.careerId).status),
    ['available', 'available', 'missing-id', 'route-unavailable', 'record-not-found'])
  assert.notEqual(resolve(recommendations[0].careerId).careerId, resolve(recommendations[1].careerId).careerId)
  assert.equal(resolve(recommendations[0].title).status, 'missing-id')
  assert.equal(resolveCareerDestination(recommendations[0].careerId).status, 'route-unavailable')
  for (const invalid of [null, '', '../design', 'https://example.com', '//example.com', 'simulation-design-a?return=//example.com']) {
    assert.notEqual(resolve(invalid).status, 'available')
    assert.equal(demo.careerPreview.getRecord(invalid), undefined)
  }
  assert.deepEqual(response.viewModel, original)
  assert.equal((await demo.service.retrieve(owner, demo.sessionId)).canExport, undefined)
  assert.equal((await demo.service.retrieve(demo.workspaceId, 'different-session')).canExport, undefined)
})

test('abort discards late fulfilled analysis after a new session succeeds', async () => {
  const controller = new AbortController()
  let finishOld
  const old = service({ getResults: () => new Promise(resolve => { finishOld = resolve }) })
    .retrieve(owner, 'session-a', controller.signal)
  while (!finishOld) await Promise.resolve()
  controller.abort()
  const next = snapshot()
  next.session.id = 'session-new'
  const { sections: _sections, ...status } = results(undefined, { sessionId: next.session.id })
  const newer = await service({
    readCompleted: async () => next,
    getStatus: async () => status,
    getResults: async () => results(undefined, { sessionId: next.session.id })
  }).retrieve(owner, next.session.id)
  assert.equal(newer.viewModel.sessionId, next.session.id)
  finishOld(results({ aiInsights: { summary: 'Obsolete private insight' } }))
  await assert.rejects(old, { name: 'AbortError' })
})

test('ready partial notice distinguishes omitted recommendations from an explicitly empty collection', async () => {
  const { default: Dashboard } = await server.ssrLoadModule(
    '/src/components/career-test/assessment/results/AssessmentResultsDashboard.jsx'
  )
  const render = sections => renderToStaticMarkup(createElement(Dashboard, {
    viewModel: view.createAssessmentResultsViewModel(snapshot(), 'ready', results(sections))
  }))
  const sections = { careerPersonality: { summary: 'Verified profile' }, aiInsights: { summary: 'Verified insight' } }
  assert.match(render(sections), /Partial Results\./)
  assert.doesNotMatch(render({ ...sections, careerRecommendations: [] }), /Partial Results\./)
})

test('invalid analysis permits retake for the independently verified current assessment and blocks export', async () => {
  const record = snapshot()
  const original = structuredClone(record)
  let active = true
  const controller = new AbortController()
  for (const adapter of [
    { getStatus: async () => ({ invalid: true }) },
    { getResults: async () => results({}, { methodologyVersion: 'unexpected' }) },
    { getResults: async () => results({ aiInsights: { summary: 42 } }) }
  ]) {
    const response = await service({
      ...adapter, readCompleted: async () => record, isWorkspaceActive: id => id === owner && active
    }).retrieve(owner, record.session.id, controller.signal)
    assert.equal(response.reason, 'invalid-analysis')
    assert.equal(response.retryable, true)
    assert.equal(response.viewModel, undefined)
    assert.equal(response.canExport, undefined)
    assert.equal(response.retake.canStart(), true)
    active = false
    assert.equal(response.retake.canStart(), false)
    active = true
  }
  const final = await service({ getResults: async () => null }).retrieve(owner, record.session.id, controller.signal)
  controller.abort()
  assert.equal(final.retake.canStart(), false)
  assert.deepEqual(record, original)
})

test('a verified completion retains Retake after an analysis transport failure', async () => {
  const outcome = await service({ getStatus: async () => { throw new Error('Analysis unavailable') } })
    .retrieve(owner, 'session-a')
  assert.equal(outcome.reason, 'analysis-read-failure')
  assert.equal(outcome.retake.canStart(), true)
  assert.equal(outcome.canExport, undefined)
})

test('a transport error still verifies deletion before exposing completion and Retake', async () => {
  for (const [isDeleted, reason] of [
    [async () => true, 'missing-record'],
    [async () => { throw new Error('Marker read failed') }, 'storage-failure']
  ]) {
    const request = service({ getStatus: async () => { throw new Error('Analysis unavailable') }, isDeleted })
    const outcome = await request.retrieve(owner, 'session-a')
    assert.equal(outcome.reason, reason)
    assert.equal(outcome.completion, undefined)
    assert.equal(outcome.retake, undefined)
    assert.equal(outcome.canExport, undefined)
  }
})

test('Results access stays independent of Retake and is revoked with the request', async () => {
  const controller = new AbortController()
  const outcome = await service().retrieve(owner, 'session-a', controller.signal, () => ({
    actions: { retake: false, download: false }
  }))
  assert.equal(outcome.completion.canViewResults(), true)
  assert.equal(outcome.retake, undefined)
  controller.abort()
  assert.equal(outcome.completion.canViewResults(), false)
})

test('a failed post-analysis marker read blocks all content until the same completion is reverified', async () => {
  let checks = 0
  const request = service({ isDeleted: async () => {
    checks++
    if (checks === 2) throw new Error('Marker read failed')
    return false
  } })
  const failed = await request.retrieve(owner, 'session-a')
  assert.deepEqual(failed, { status: 'failed', reason: 'storage-failure', retryable: true })
  const recovered = await request.retrieve(owner, 'session-a')
  assert.equal(recovered.viewModel.sessionId, 'session-a')
  assert.equal(recovered.completion.canViewResults(), true)
})

test('retake eligibility is withheld for missing, incompatible, unreadable, or unauthorized records', async () => {
  const bad = () => { throw new repository.IncompatibleAssessmentCompletionError() }
  const unreadable = () => { throw new Error('Storage failure') }
  for (const [retrieve, reason] of [
    [service({ readCompleted: async () => undefined }).retrieve, 'missing-record'],
    [service({ readCompleted: bad }).retrieve, 'incompatible-record'],
    [service({ readCompleted: unreadable }).retrieve, 'storage-failure'],
    [service({ isWorkspaceActive: () => false }).retrieve, 'workspace-unavailable']
  ]) {
    const response = await retrieve(owner, 'session-a')
    assert.equal(response.reason, reason)
    assert.equal(response.retake, undefined)
    assert.equal(response.canExport, undefined)
  }
  const invalidDate = await service({
    readCompleted: async () => ({ ...snapshot(), completedAt: '2026-02-30T10:00:00Z' }),
    getResults: async () => null
  }).retrieve(owner, 'session-a')
  assert.equal(invalidDate.retake.canStart(), false)
})

test('storage recovery re-verifies the original snapshot before a pending-to-ready transition', async () => {
  const record = snapshot()
  const original = structuredClone(record)
  const events = []
  let attempts = 0
  let checks = 0
  const request = service({
    readCompleted: async (workspaceId, sessionId) => {
      events.push(['verify', workspaceId, sessionId])
      if (attempts++ === 0) throw new Error('Temporary storage failure')
      return repository.validateCompletedAssessment(record, workspaceId, sessionId)
    },
    getStatus: async sessionId => {
      events.push(['status', sessionId])
      const { sections: _sections, ...metadata } = results()
      return { ...metadata, status: checks++ === 0 ? 'pending' : 'ready' }
    },
    getResults: async sessionId => { events.push(['analysis', sessionId]); return results() }
  })
  for (const expected of ['storage-failure', 'pending', 'ready']) {
    const response = await request.retrieve(owner, record.session.id)
    assert.equal(response.reason ?? response.status, expected)
  }
  assert.deepEqual(events.map(([event]) => event), ['verify', 'verify', 'status', 'verify', 'status', 'analysis'])
  assert.ok(events.filter(([event]) => event === 'verify').every(([, workspaceId, id]) => workspaceId === owner && id === record.session.id))
  assert.deepEqual(record, original)
})

test('workspace revocation during a processing recheck excludes late analysis and all actions', async () => {
  let active = true
  let calls = 0
  let finish
  const { sections: _sections, ...metadata } = results()
  const request = service({
    isWorkspaceActive: () => active,
    getStatus: async () => calls++ === 0 ? { ...metadata, status: 'processing' } : new Promise(resolve => { finish = resolve })
  })
  const processing = await request.retrieve(owner, 'session-a')
  assert.equal(processing.status, 'processing')
  assert.equal(processing.retake.canStart(), true)
  const recheck = request.retrieve(owner, 'session-a')
  await Promise.resolve()
  active = false
  finish(metadata)
  const response = await recheck
  assert.equal(response.reason, 'workspace-unavailable')
  assert.equal(response.retake, undefined)
  assert.equal(response.canExport, undefined)
  assert.equal(processing.retake.canStart(), false)
})

test('assessment deletion accepts exact saved and unsaved identities and retains no assessment content', () => {
  const session = snapshot().session
  const current = {
    draftVersion: 1, status: 'in_progress', workspaceId: owner, session,
    answers: [[session.questions[0].id, ['option-1']]], questionIndex: 0,
    currentQuestionId: session.questions[0].id, updatedAt: completedAt, revision: 'draft-revision'
  }
  const before = structuredClone(current)
  const marker = { workspaceId: owner, session: { id: session.id }, status: 'deleted' }
  const { createAssessmentDeletionMarker: mark, AssessmentDraftChangedError } = repository
  assert.deepEqual(mark(owner, session.id, current, current), marker)
  assert.deepEqual(mark(owner, session.id, undefined, null), marker)
  assert.equal(mark(owner, session.id, marker, current), null)
  assert.deepEqual(current, before)
  for (const [workspace, id, record, expected] of [
    [owner, session.id, current, null],
    [owner, session.id, current, { ...current, revision: 'different' }],
    [owner, session.id, current, { ...current, updatedAt: createdAt }],
    [owner, session.id, undefined, current],
    [owner, session.id, snapshot(), current],
    [owner, session.id, { ...current, status: 'replaced' }, current],
    ['another-workspace', session.id, current, current],
    [owner, 'another-session', current, current]
  ]) {
    assert.throws(() => mark(workspace, id, record, expected), AssessmentDraftChangedError)
  }
})

test('the delete confirmation has an accessible name and a cancel action before the destructive action', async () => {
  const { default: DeleteControl } = await server.ssrLoadModule(
    '/src/components/career-test/assessment/AssessmentDeleteControl.jsx'
  )
  const markup = renderToStaticMarkup(createElement(DeleteControl, { workspaceId: owner, sessionId: 'session-a', draft: null }))
  assert.match(markup, /aria-label="Delete Assessment" title="Delete Assessment" aria-haspopup="dialog"/)
  assert.match(markup, /<dialog[^>]*aria-labelledby="([^"]+)"[\s\S]*<h2 id="\1">Delete Assessment\?<\/h2>/)
  assert.match(markup, /<button type="button">Cancel<\/button><button type="button">Delete Assessment<\/button>/)
})

test('completed deletion binds confirmation to the verified workspace, identity, and revision', () => {
  const { createCompletedDeletionMarker, CompletedAssessmentChangedError } = repository
  const record = { ...snapshot(), revision: 'revision-1' }
  const { completedAt, revision, session } = record
  const expected = { sessionId: session.id, completedAt, revision, schemaVersion: session.schemaVersion,
    frameworkVersion: session.frameworkVersion, questionSetVersion: session.questionSetVersion }
  const marker = createCompletedDeletionMarker(owner, session.id, record, expected)
  assert.deepEqual(marker, { workspaceId: owner, session: { id: session.id }, status: 'deleted', completed: true })
  assert.equal(createCompletedDeletionMarker(owner, session.id, marker, expected), null)
  for (const changed of [undefined, { ...record, workspaceId: 'other' }, { ...record, revision: 'revision-2' },
    { ...record, status: 'in_progress' }, { ...marker, completed: undefined }]) {
    assert.throws(() => createCompletedDeletionMarker(owner, session.id, changed, expected), CompletedAssessmentChangedError)
  }
  const { revision: _revision, ...legacy } = record
  assert.deepEqual(createCompletedDeletionMarker(owner, session.id, legacy, { ...expected, revision: undefined }), marker)
  assert.throws(() => createCompletedDeletionMarker(owner, session.id, record, { ...expected, completedAt: createdAt }),
    CompletedAssessmentChangedError)
})

test('a completed deletion during pending analysis suppresses the late Results payload and actions', async () => {
  let receiveAnalysis
  let deleted = false
  let startAnalysis
  const started = new Promise(resolve => { startAnalysis = resolve })
  const payload = results({ aiInsights: { summary: 'Insight from the deleted record' } })
  const service = serviceModule.createAssessmentResultsService({
    async getStatus() { return results(undefined) },
    getResults() {
      startAnalysis()
      return new Promise(resolve => { receiveAnalysis = resolve })
    }
  }, {
    readCompleted: async () => snapshot(), isWorkspaceActive: () => true, isDeleted: async () => deleted
  })
  const pending = service.retrieve(owner, 'session-a')
  await started
  deleted = true
  receiveAnalysis(payload)
  assert.deepEqual(await pending, { status: 'unavailable', reason: 'missing-record' })
})
