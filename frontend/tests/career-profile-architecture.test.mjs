import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'
import react from '@vitejs/plugin-react'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'

const server = await createServer({ configFile: false, plugins: [react()], server: { middlewareMode: true, ws: false } })
after(() => server.close())
const [{ createCareerProfilePreview }, { createCareerProfileService }, { compareCareerProfiles },
  { assessmentResultsPath, assessmentResultsSessionId }, { profileResultsOrigin, profileResultsReturn }] = await Promise.all([
  server.ssrLoadModule('/src/services/careerProfile/careerProfilePreviewAdapter.js'),
  server.ssrLoadModule('/src/services/careerProfile/careerProfileService.js'),
  server.ssrLoadModule('/src/services/careerProfile/careerProfileComparison.js'),
  server.ssrLoadModule('/src/components/career-test/assessment/assessmentResultsRoute.js'),
  server.ssrLoadModule('/src/components/career-test/profile/profileResultsNavigation.js')
])

test('Results navigation round-trips encoded IDs exactly and scopes the return to the opened assessment', () => {
  const id = 'historical/%2F + 分析?'
  assert.equal(assessmentResultsSessionId(assessmentResultsPath(id)), id)
  assert.equal(assessmentResultsSessionId('/career-test/assessment/results/%broken'), undefined)
  const state = profileResultsOrigin({ search: '?view=assessments&sort=oldest&assessment=earlier&return=https://example.invalid' }, id)
  assert.equal(profileResultsReturn(state, 'other-assessment'), undefined)
  assert.equal(profileResultsReturn({ ...state, source: 'https://example.invalid' }, id), undefined)
  const result = profileResultsReturn({ ...state, pathname: '//example.invalid' }, id)
  assert.equal(result.to.pathname, '/career-test/profile')
  assert.deepEqual(Object.fromEntries(new URLSearchParams(result.to.search)), {
    assessment: 'earlier', view: 'assessments', sort: 'oldest'
  })
})

test('Results navigation carries only view-specific preferences and treats comparison selections as unverified', () => {
  const id = 'earlier'
  const evolution = profileResultsOrigin({ search: '?view=evolution', state: {
    evolution: { period: '6', hidden: ['artistic', 'artistic', 'unknown'], rawAnswers: ['private'] }
  } }, id)
  assert.deepEqual(profileResultsReturn(evolution, id).state.evolution, { period: '6', hidden: ['artistic'] })
  assert.doesNotMatch(JSON.stringify(evolution), /private|unknown/)
  const compare = profileResultsOrigin({ search: '?view=compare', state: { comparison: {
    left: id, right: 'later', submitted: true, result: 'private-analysis'
  } } }, id)
  assert.deepEqual(profileResultsReturn(compare, id).state.comparison, { left: id, right: 'later', submitted: true })
  assert.doesNotMatch(JSON.stringify(compare), /private-analysis/)
  assert.equal(profileResultsReturn({ ...compare, comparison: { left: id, right: id, submitted: true } }, id).state.comparison.submitted, false)
})

test('the shared Results boundary projects the five validated sections without exposing underlying assessment records', async () => {
  const { service, workspaceId } = createCareerProfilePreview('complete')
  const result = await service.current(workspaceId)
  assert.equal(result.status, 'ready')
  assert.equal(result.profile.partial, false)
  assert.equal(Object.keys(result.profile.sections).length, 5)
  assert.equal(result.profile.sections.riasecProfile.scores.realistic, 0)
  assert.equal(result.retake.canStart(), true)
  assert.doesNotMatch(JSON.stringify(result), /Isolated profile fixture answer|isolated-career-profile-demo|profile-analysis-0|questionSet":/)
  assert.equal(assessmentResultsPath('a/b + c'), '/career-test/assessment/results/a%2Fb%20%2B%20c')
})

test('retake preview failures preserve saved answers and the source until a separately confirmed replacement succeeds', async () => {
  for (const scenario of ['retake-generation-failure', 'retake-replacement-failure', 'retake-conflict']) {
    const { workspaceId, retakeRepository, retakeGenerate, service } = createCareerProfilePreview(scenario)
    const sourceId = 'profile-fixture-1'
    const source = await retakeRepository.getCompleted(workspaceId, sourceId)
    const draft = await retakeRepository.getLatest(workspaceId)
    const signal = new AbortController().signal
    if (scenario === 'retake-generation-failure') {
      await assert.rejects(retakeGenerate(signal), /Synthetic generation failure/)
    } else {
      await assert.rejects(retakeRepository.startRetake(workspaceId, sourceId, await retakeGenerate(signal), draft, signal))
    }
    const checkedAgain = await retakeRepository.getLatest(workspaceId)
    assert.equal(checkedAgain.session.id, draft.session.id)
    assert.equal(checkedAgain.questionIndex, 2)
    assert.deepEqual(checkedAgain.answers, draft.answers)
    const session = await retakeGenerate(signal)
    const replacement = await retakeRepository.startRetake(workspaceId, sourceId, session, checkedAgain, signal)
    assert.notEqual(replacement.session.id, draft.session.id)
    assert.equal(replacement.questionIndex, 0)
    assert.deepEqual(replacement.answers, [])
    assert.deepEqual(await retakeRepository.getCompleted(workspaceId, sourceId), source)
    assert.equal((await service.history(workspaceId)).entries.length, 3)
  }
})

test('retake navigation encodes the exact saved session without including workspace or answers', async () => {
  const { assessmentSessionPath } = await server.ssrLoadModule('/src/components/career-test/assessment/assessmentSessionRoute.js')
  const sessionId = 'saved/%2F + 历史'
  const path = new URL(assessmentSessionPath(sessionId), 'https://example.invalid')
  assert.equal(path.pathname, '/career-test/assessment/session')
  assert.deepEqual([...path.searchParams], [['resume', sessionId]])
})

test('history ordering is deterministic and current never silently substitutes older analysis', async () => {
  const entries = [{ sessionId: 'b', completedAt: '2026-01-06T00:00:00Z' },
    { sessionId: 'a', completedAt: '2026-01-06T00:00:00Z' }, { sessionId: 'c', completedAt: '2026-01-01T00:00:00Z' }]
  const requested = []
  const service = createCareerProfileService({
    isWorkspaceActive: owner => owner === 'active',
    listCompleted: async () => ({ assessments: entries, incompatibleCount: 1 }),
    results: { async retrieve(_owner, id) { requested.push(id); return { status: 'unavailable' } } }
  })
  const response = await service.current('active')
  assert.equal(response.selected.sessionId, 'a')
  assert.deepEqual(response.history.entries.map(item => item.sessionId), ['a', 'b', 'c'])
  assert.equal(response.history.incompatibleCount, 1)
  assert.equal(response.status, 'unavailable')
  assert.deepEqual(requested, ['a'])
  assert.deepEqual(entries.map(item => item.sessionId), ['b', 'a', 'c'])
})

test('historical retrieval compares only recognized compatible dimensions and retains chronological gaps', async () => {
  const preview = createCareerProfilePreview('compatible')
  const { service, workspaceId } = preview
  const { entries } = await service.history(workspaceId)
  const ids = entries.map(entry => entry.sessionId)
  const comparison = await service.compare(workspaceId, ids[2], ids[0])
  assert.equal(comparison.status, 'comparable')
  assert.deepEqual(comparison.scores[0], { id: 'realistic', before: 0, after: 2, difference: 2 })
  assert.equal(compareCareerProfiles(comparison.left.profile, comparison.right.profile).status, 'incompatible')
  assert.equal((await service.compare(workspaceId, ids[0], ids[0])).status, 'same-assessment')
  assert.equal((await service.retrieve(workspaceId, 'different-session')).reason, 'missing-record')
  const incompatible = createCareerProfilePreview('incompatible')
  assert.equal((await incompatible.service.compare(incompatible.workspaceId, ids[2], ids[0])).status, 'incompatible')
  const gaps = createCareerProfilePreview('gaps')
  const evolution = await gaps.service.evolution(gaps.workspaceId, ids)
  assert.deepEqual(evolution.points.map(point => point.sessionId), [...ids].reverse())
  assert.deepEqual(evolution.points.map(point => point.scores.realistic), [0, null, 2])
  assert.ok(evolution.points.every(point => point.scores.investigative === null))
  assert.equal(evolution.points[1].status, 'unavailable')
})

test('partial, empty, incompatible, failed and unauthorized states preserve their distinctions', async () => {
  const current = scenario => {
    const { service, workspaceId } = createCareerProfilePreview(scenario)
    return service.current(workspaceId)
  }
  assert.equal((await current('partial')).profile.partial, true)
  assert.equal((await current('missing-riasec')).profile.sections.riasecProfile, null)
  assert.equal((await current('empty')).status, 'empty')
  assert.equal((await current('unavailable')).status, 'unavailable')
  assert.equal((await current('unauthorized')).reason, 'workspace-unavailable')
  const retry = createCareerProfilePreview('failure')
  assert.equal((await retry.service.current(retry.workspaceId)).reason, 'storage-failure')
  assert.equal((await retry.service.current(retry.workspaceId)).status, 'ready')
  const incompatible = createCareerProfileService({
    isWorkspaceActive: () => true,
    listCompleted: async () => ({ assessments: [], incompatibleCount: 1 })
  })
  assert.equal((await incompatible.current('active')).status, 'incompatible')
})

test('revocation or cancellation during retrieval prevents returning private history or live actions', async () => {
  let active = true
  let finish
  const service = createCareerProfileService({
    isWorkspaceActive: owner => owner === 'active' && active,
    listCompleted: async () => new Promise(resolve => { finish = resolve })
  })
  const delayed = service.history('active')
  active = false
  finish({ assessments: [{ sessionId: 'private' }], incompatibleCount: 0 })
  assert.deepEqual(await delayed, { status: 'failed', reason: 'workspace-unavailable', retryable: false })
  const controller = new AbortController()
  active = true
  const aborted = service.history('active', controller.signal)
  controller.abort()
  finish({ assessments: [], incompatibleCount: 0 })
  await assert.rejects(aborted, { name: 'AbortError' })
  const preview = createCareerProfilePreview('draft')
  assert.equal((await preview.service.history('foreign')).reason, 'workspace-unavailable')
  assert.equal((await preview.retakeRepository.getLatest(preview.workspaceId)).status, 'in_progress')
  await assert.rejects(preview.retakeRepository.getLatest('foreign'), /Preview workspace is unavailable/)
})

test('invalid current analysis keeps the verified identity and independent Retake eligibility', async () => {
  const { service, workspaceId } = createCareerProfilePreview('invalid')
  const response = await service.current(workspaceId)
  assert.equal(response.reason, 'invalid-analysis')
  assert.equal(response.profile, undefined)
  assert.equal(response.selected.sessionId, response.history.entries[0].sessionId)
  assert.equal(response.retake.canStart(), true)
})

test('comparison preserves valid individual scores and withholds differences for absent or out-of-range scores', async () => {
  const { service, workspaceId } = createCareerProfilePreview('compatible')
  const { entries } = await service.history(workspaceId)
  const [a, b] = await Promise.all(entries.slice(0, 2).map(entry => service.retrieve(workspaceId, entry.sessionId)))
  const scale = () => ({ unit: 'points', min: 0, max: 3 })
  const paired = compareCareerProfiles(a.profile, b.profile, scale)
  assert.deepEqual(paired.scores.filter(({ difference }) => difference !== null).map(({ id }) => id), ['realistic'])
  assert.deepEqual(paired.scores[1], { id: 'investigative', before: null, after: null, difference: null })
  delete b.profile.sections.riasecProfile.scores.realistic
  const unpaired = compareCareerProfiles(a.profile, b.profile, scale)
  assert.equal(unpaired.status, 'no-shared-scores')
  assert.deepEqual(unpaired.scores[0], { id: 'realistic', before: 2, after: null, difference: null })
})

test('explicit historical selection retains its completion identity and never falls back for an unknown ID', async () => {
  const { service, workspaceId } = createCareerProfilePreview('history')
  const { entries } = await service.history(workspaceId)
  const older = entries.at(-1)
  const selected = await service.current(workspaceId, undefined, older.sessionId)
  assert.equal(selected.selected.sessionId, older.sessionId)
  assert.equal(selected.profile.completedAt, older.completedAt)
  const missing = await service.current(workspaceId, undefined, 'not-a-verified-session')
  assert.equal(missing.reason, 'missing-record')
  assert.equal(missing.selected, undefined)
  assert.equal(missing.retake, undefined)
})

const { prepareRiasecPresentation } = await server.ssrLoadModule('/src/services/careerProfile/riasecPresentation.js')

test('profile sections render five expanded, accessible controls and preserve zero versus absent scores', async () => {
  const { default: Sections } = await server.ssrLoadModule('/src/components/career-test/profile/CareerProfileSections.jsx')
  const markup = renderToStaticMarkup(createElement(Sections, {
    sections: {
      careerPersonality: { summary: '<img src=x> العربية' },
    },
    riasec: prepareRiasecPresentation({ scores: { realistic: 0 } })
  }))
  assert.equal((markup.match(/aria-expanded="true"/g) ?? []).length, 5)
  const controls = [...markup.matchAll(/aria-controls="([^"]+)"/g)].map(match => match[1])
  assert.equal(new Set(controls).size, 5)
  assert.ok(controls.every(id => markup.includes(`id="${id}" class="career-profile-card-content"`)))
  assert.match(markup, /Realistic<\/span><span><bdi>0<\/bdi>/)
  assert.match(markup, /Investigative<\/span><span>Unavailable<\/span>/)
  assert.match(markup, /&lt;img src=x&gt; العربية/)
  assert.doesNotMatch(markup, /<img| hidden=/)
})

test('career personality renders the four validated fields in order and keeps interpretation copy separate', async () => {
  const { default: Sections } = await server.ssrLoadModule('/src/components/career-test/profile/CareerProfileSections.jsx')
  const render = careerPersonality => renderToStaticMarkup(createElement(Sections, {
    sections: { careerPersonality }
  }))
  const markup = render({
    summary: 'العربية <img src=x>',
    characteristics: ['First characteristic', 'Second characteristic'],
    behavioralTendencies: ['Organizes tasks'],
    explanations: ['This is the supplied explanation.']
  })
  assert.match(markup, /Personality Summary[\s\S]*dir="auto">العربية &lt;img src=x&gt;[\s\S]*Key Characteristics[\s\S]*First characteristic[\s\S]*Second characteristic[\s\S]*Behavioral Tendencies[\s\S]*Organizes tasks[\s\S]*Personality Explanation[\s\S]*This is the supplied explanation\.[\s\S]*Assessment interpretation\./)
  assert.doesNotMatch(markup, /<img\b/)
  const partial = render({ behavioralTendencies: ['Validated tendency'], characteristics: [] })
  assert.match(partial, /A personality summary is not available yet\.[\s\S]*Key Characteristics[\s\S]*Not available yet\.[\s\S]*Behavioral Tendencies[\s\S]*Validated tendency/)
  for (const empty of [null, {}, { explanations: [], characteristics: [] }]) {
    const unavailable = render(empty)
    assert.match(unavailable, /Career personality information is not available yet\./)
    assert.doesNotMatch(unavailable, /Assessment interpretation\./)
  }
})

test('historical personality preview returns only the selected assessment’s validated personality', async () => {
  const { service, workspaceId } = createCareerProfilePreview('personality-history')
  const latest = await service.current(workspaceId)
  const historical = await service.current(workspaceId, undefined, latest.history.entries.at(-1).sessionId)
  assert.notEqual(latest.selected.completedAt, historical.selected.completedAt)
  assert.match(historical.profile.sections.careerPersonality.summary, /Synthetic historical profile/)
  assert.deepEqual(historical.profile.sections.careerPersonality.explanations, ['This explanation belongs to the earlier assessment.'])
  assert.doesNotMatch(latest.profile.sections.careerPersonality.summary, /historical/)
  const withoutSummary = createCareerProfilePreview('personality-no-summary')
  const partial = await withoutSummary.service.current(withoutSummary.workspaceId)
  assert.equal(partial.profile.sections.careerPersonality.summary, undefined)
  assert.ok(partial.profile.sections.careerPersonality.characteristics.length)
})

test('RIASEC honors verified bounds and dominance policy and never fills missing axes', () => {
  const scores = { realistic: -2, investigative: 0, artistic: 4, social: 1, enterprising: 4, conventional: 2 }
  const resolve = (min = -2, max = 4, dominance) => () => ({ min, max, unit: 'points', dominance })
  const project = (values, resolver) => prepareRiasecPresentation({ scores: values, methodology: 'known' }, 'v1', resolver)
  const unknown = project(scores)
  assert.deepEqual(unknown.dimensions.map(dimension => dimension.score), Object.values(scores))
  assert.ok(unknown.dimensions.every(dimension => dimension.position === null))
  assert.equal(unknown.chart, false)
  assert.deepEqual(unknown.dominant, [])
  const valid = project(scores, resolve(-2, 4, 'highest-score'))
  assert.equal(valid.chart, true)
  assert.deepEqual(valid.dominant.map(({ id }) => id), ['artistic', 'enterprising'])
  assert.equal(valid.dimensions[0].position, 0)
  assert.equal(valid.dimensions[1].position, 1 / 3)
  assert.deepEqual(project(scores, resolve()).dominant, [])
  const invalid = project(scores, resolve(0, 4, 'highest-score'))
  assert.equal(invalid.chart, false)
  assert.equal(invalid.dimensions[0].score, null)
  assert.equal(invalid.dimensions[1].score, 0)
  assert.equal(project({ realistic: 0 }, resolve()).chart, false)
  const flat = Object.fromEntries(Object.keys(scores).map(key => [key, 0]))
  assert.deepEqual(project(flat, resolve(-2, 4, 'highest-score')).dominant, [])
})

test('RIASEC historical profiles display only their own verified scores and interpretation', async () => {
  const { service, workspaceId } = createCareerProfilePreview('riasec-history')
  const current = await service.current(workspaceId)
  const earlier = await service.current(workspaceId, undefined, current.history.entries.at(-1).sessionId)
  assert.deepEqual(current.profile.riasec.dominant.map(({ id }) => id), ['conventional'])
  assert.deepEqual(earlier.profile.riasec.dominant.map(({ id }) => id), ['artistic', 'enterprising'])
  assert.match(earlier.profile.riasec.interpretation, /earlier/)
  assert.match(current.profile.riasec.interpretation, /later/)
})

test('RIASEC renders six disclosures, with charts and bars limited to supported inputs', async () => {
  const { default: Riasec } = await server.ssrLoadModule('/src/components/career-test/profile/CareerProfileRiasec.jsx')
  const render = profile => renderToStaticMarkup(createElement(Riasec, { profile }))
  const markup = render(prepareRiasecPresentation({
    scores: { realistic: 0 }, interpretation: '<strong>تفسير</strong>', methodology: 'known'
  }, 'v1', () => ({ min: 0, max: 5, unit: 'points' })))
  assert.equal((markup.match(/<summary>/g) ?? []).length, 6)
  assert.equal((markup.match(/class="career-profile-riasec-bar"/g) ?? []).length, 1)
  assert.match(markup, /0 points/)
  assert.match(markup, /&lt;strong&gt;تفسير&lt;\/strong&gt;/)
  assert.doesNotMatch(markup, /RIASEC Radar Chart|Dominant Interests/)
  assert.match(render(), /RIASEC scores are not available yet/)
  assert.doesNotMatch(render(), /class="career-profile-riasec-bar"/)
})

test('interests and strengths render ordered, escaped content and preserve explanation paragraphs', async () => {
  const { default: Sections } = await server.ssrLoadModule('/src/components/career-test/profile/CareerProfileSections.jsx')
  const markup = renderToStaticMarkup(createElement(Sections, { sections: { interestsAndStrengths: {
    interests: ['First interest', '<img> العربية'],
    strengths: ['Strength one', 'Strength two'],
    explanations: ['First paragraph\n\nSecond paragraph', 'Second explanation']
  } } }))
  for (const [first, second] of [
    ['First interest', '&lt;img&gt; العربية'],
    ['Strength one', 'Strength two'],
    ['First paragraph\n\nSecond paragraph', 'Second explanation']
  ]) {
    assert.ok(markup.indexOf(first) >= 0 && markup.indexOf(first) < markup.indexOf(second))
  }
  assert.match(markup, /dir="auto"/)
  assert.match(markup, /Professional proficiency requires independent verification/)
  assert.doesNotMatch(markup, /<img>/)
})

test('partial interest groups distinguish missing fields, empty lists and absent sections', async () => {
  const { default: Sections } = await server.ssrLoadModule('/src/components/career-test/profile/CareerProfileSections.jsx')
  const render = interestsAndStrengths => renderToStaticMarkup(createElement(Sections, { sections: { interestsAndStrengths } }))
  assert.match(render({ interests: ['Available interest'] }), /Available interest.*Personal strengths are unavailable.*An explanation is unavailable/s)
  assert.match(render({ strengths: ['Available strength'] }), /Professional interests are unavailable.*Available strength/s)
  assert.match(render({ explanations: ['Available explanation'] }), /Personal strengths are unavailable.*Available explanation/s)
  assert.match(render({ interests: [], strengths: [], explanations: [] }), /No professional interests were identified.*No personal strengths were identified.*No explanations were provided/s)
  assert.match(render(), /Interests and strengths are not available yet/)
  assert.match(render({}), /Interests and strengths are not available yet/)
})

test('interests track verified historical selection and hide analysis after workspace revocation', async () => {
  const { service, workspaceId } = createCareerProfilePreview('interests-history')
  const current = await service.current(workspaceId)
  const dated = current.history.entries.at(-1)
  const historical = await service.current(workspaceId, undefined, dated.sessionId)
  assert.equal(historical.profile.completedAt, dated.completedAt)
  assert.deepEqual(historical.profile.sections.interestsAndStrengths.interests, ['Earlier interest in prototyping'])
  assert.deepEqual(current.profile.sections.interestsAndStrengths.interests, ['Designing systems', 'Exploring how people use technology'])
  const revoked = createCareerProfilePreview('interests-revoked')
  const response = await revoked.service.current(revoked.workspaceId)
  assert.equal(response.reason, 'workspace-unavailable')
  assert.equal(response.profile, undefined)
})

test('AI Insights preserves summary paragraphs, escapes text and renders ordered lists', async () => {
  const { default: Sections } = await server.ssrLoadModule('/src/components/career-test/profile/CareerProfileSections.jsx')
  const markup = renderToStaticMarkup(createElement(Sections, { sections: { aiInsights: {
    summary: 'الفقرة الأولى <script>\r\n \r\nSecond paragraph\nSingle line break',
    interpretations: ['First interpretation', 'Second interpretation'],
    developmentSuggestions: ['First suggestion', 'Second suggestion'],
    limitations: ['First limitation', 'Second limitation']
  } } }))
  assert.match(markup, /<p dir="auto">الفقرة الأولى &lt;script&gt;<\/p><p dir="auto">Second paragraph\nSingle line break<\/p>/)
  for (const list of ['interpretation', 'suggestion', 'limitation']) {
    assert.ok(markup.includes(`<li dir="auto">First ${list}</li><li dir="auto">Second ${list}</li>`))
  }
  assert.match(markup, /Second limitation.*General guidance/s)
  assert.doesNotMatch(markup, /<script>/)
})

test('AI Insights shows each valid standalone field and distinguishes omitted and empty lists', async () => {
  const { default: Sections } = await server.ssrLoadModule('/src/components/career-test/profile/CareerProfileSections.jsx')
  const render = aiInsights => renderToStaticMarkup(createElement(Sections, { sections: { aiInsights } }))
  for (const [field, value, unavailable] of [
    ['summary', 'Only summary', 'An AI profile summary is unavailable.'],
    ['interpretations', ['Only interpretation'], 'AI interpretations are unavailable.'],
    ['developmentSuggestions', ['Only suggestion'], 'Development suggestions are unavailable.'],
    ['limitations', ['Only limitation'], 'Assessment-specific limitations are unavailable.']
  ]) {
    const markup = render({ [field]: value })
    assert.ok(markup.includes([value].flat()[0]))
    assert.ok(!markup.includes(unavailable))
    assert.ok(markup.includes('General guidance.'))
  }
  assert.match(render({ summary: 'Available summary', interpretations: [] }),
    /Available summary.*No AI interpretations were provided.*Development suggestions are unavailable/s)
  assert.match(render({ interpretations: [], developmentSuggestions: [], limitations: [] }),
    /No AI interpretations were provided.*No development suggestions were provided.*No assessment-specific limitations were provided/s)
  for (const absent of [undefined, {}]) assert.match(render(absent), /AI insights are not available yet.*General guidance/s)
})

test('AI Insights follows verified historical selection and rejects analysis after revocation', async () => {
  const { service, workspaceId } = createCareerProfilePreview('insights-history')
  const current = await service.current(workspaceId)
  const entry = current.history.entries.at(-1)
  const historical = await service.current(workspaceId, undefined, entry.sessionId)
  assert.equal(historical.profile.completedAt, entry.completedAt)
  assert.match(historical.profile.sections.aiInsights.summary, /hands-on prototyping/)
  assert.equal(historical.profile.sections.aiInsights.interpretations, undefined)
  assert.equal(current.profile.sections.aiInsights.interpretations.length, 2)
  const revoked = createCareerProfilePreview('insights-revoked')
  const response = await revoked.service.current(revoked.workspaceId)
  assert.equal(response.reason, 'workspace-unavailable')
  assert.equal(response.profile, undefined)
})

test('completed deletion invalidates the latest profile, explicit historical Results, and comparison references', async () => {
  const { service, deletionRepository, workspaceId } = createCareerProfilePreview('history')
  const { entries: [latest, next, older] } = await service.history(workspaceId)
  await assert.rejects(deletionRepository.deleteCompleted('foreign', latest.sessionId, latest))
  await Promise.all([
    deletionRepository.deleteCompleted(workspaceId, latest.sessionId, latest),
    deletionRepository.deleteCompleted(workspaceId, latest.sessionId, latest)
  ])
  assert.equal((await service.current(workspaceId)).selected.sessionId, next.sessionId)
  assert.equal((await service.current(workspaceId, undefined, latest.sessionId)).reason, 'missing-record')
  assert.equal((await service.compare(workspaceId, older.sessionId, latest.sessionId)).reason, 'missing-record')
  const evolution = await service.evolution(workspaceId, [older.sessionId, latest.sessionId])
  assert.deepEqual(evolution.points.map(point => point.sessionId), [older.sessionId])
  for (const entry of [older, next]) await deletionRepository.deleteCompleted(workspaceId, entry.sessionId, entry)
  const history = await service.history(workspaceId)
  assert.equal(history.status, 'empty')
  assert.deepEqual(history.entries, [])
})

test('comparison keeps the requested side order, available qualitative content, and verified numeric pairs', async () => {
  const { service, workspaceId } = createCareerProfilePreview('comparison-complete')
  const { entries } = await service.history(workspaceId)
  const [newest, , oldest] = entries
  const paired = await service.compare(workspaceId, oldest.sessionId, newest.sessionId)
  assert.equal(paired.status, 'comparable')
  assert.equal(paired.left.profile.sessionId, oldest.sessionId)
  assert.equal(paired.right.profile.sessionId, newest.sessionId)
  assert.deepEqual(paired.scores.find(({ id }) => id === 'realistic'), { id: 'realistic', before: 0, after: 2, difference: 2 })
  assert.equal((await service.compare(workspaceId, newest.sessionId, newest.sessionId)).status, 'same-assessment')
  const missing = await service.compare(workspaceId, oldest.sessionId, 'unverified')
  assert.deepEqual(missing, { status: 'failed', reason: 'missing-record', retryable: false })

  const gaps = createCareerProfilePreview('gaps')
  const selection = (await gaps.service.history(gaps.workspaceId)).entries
  const partial = await gaps.service.compare(gaps.workspaceId, selection[0].sessionId, selection[1].sessionId)
  assert.equal(partial.status, 'analysis-unavailable')
  assert.equal(partial.left.profile.status, 'ready')
  assert.equal(partial.right.profile.status, 'unavailable')

  const revoked = createCareerProfilePreview('comparison-revoked')
  const authorized = (await revoked.service.history(revoked.workspaceId)).entries
  const denied = await revoked.service.compare(revoked.workspaceId, authorized[0].sessionId, authorized[1].sessionId)
  assert.equal(denied.reason, 'workspace-unavailable')
  assert.equal(denied.left, undefined)
  assert.equal(denied.right, undefined)
})

test('comparison renders numeric pairs and direction-aware qualitative data with an explicit empty state', async () => {
  const { default: Comparison } = await server.ssrLoadModule('/src/components/career-test/profile/CareerProfileComparisonResults.jsx')
  const { service, workspaceId } = createCareerProfilePreview('comparison-partial')
  const { entries: [first, , second] } = await service.history(workspaceId)
  const comparison = await service.compare(workspaceId, second.sessionId, first.sessionId)
  const html = renderToStaticMarkup(createElement(Comparison, { entries: [second, first], comparison }))
  assert.match(html, /Realistic<\/th><td><bdi>0<\/bdi>.*?<td><bdi>2<\/bdi>.*?<td><bdi>\+2\.00<\/bdi><\/td>/)
  assert.match(html, /dir="auto">تصميم أنظمة تراعي احتياجات المستخدمين/)
  assert.match(html, /No items were reported/)
  assert.match(html, /AI Insights Comparison.*Unavailable.*This synthetic profile illustrates/s)
  assert.doesNotMatch(html, /Isolated profile fixture answer/)
})

test('signed RIASEC differences follow chronological order before display rounding', async () => {
  const { default: Comparison } = await server.ssrLoadModule('/src/components/career-test/profile/CareerProfileComparisonResults.jsx')
  const { service, workspaceId } = createCareerProfilePreview('comparison-corrections')
  const { entries: [newest, , oldest] } = await service.history(workspaceId)
  const comparison = await service.compare(workspaceId, oldest.sessionId, newest.sessionId)
  assert.equal(comparison.scale.unit, 'synthetic points')
  assert.deepEqual(comparison.scores.map(({ difference }) => difference), [0.2, -0.75, 0, null, 4, 0.125])
  const reversed = await service.compare(workspaceId, newest.sessionId, oldest.sessionId)
  assert.deepEqual(reversed.scores.map(({ difference }) => difference), [0.2, -0.75, 0, null, 4, 0.125])
  const html = renderToStaticMarkup(createElement(Comparison, { comparison, entries: [oldest, newest] }))
  assert.deepEqual(reversed.scores[0], { id: 'realistic', before: 0.3, after: 0.1, difference: 0.2 })
  assert.match(html, /Difference is the newer assessment score minus the older assessment score, regardless of selection order/)
  assert.match(html, /<td><bdi>\+0\.20<\/bdi><\/td>/)
  assert.match(html, /<td><bdi>−0\.75<\/bdi><\/td>/)
  assert.match(html, /<td><bdi>\+0\.13<\/bdi><\/td>/)
  assert.doesNotMatch(html, /0\.199999/)

  const { left, right } = comparison
  left.profile.sections.riasecProfile.scores.realistic = 0.01
  right.profile.sections.riasecProfile.scores.realistic = 0.015
  const scale = () => comparison.scale
  for (const completedAt of [undefined, 'invalid', '2026-02-30T00:00:00Z']) {
    const unordered = { ...compareCareerProfiles(left.profile, { ...right.profile, completedAt }, scale), left, right }
    assert.equal(unordered.status, 'comparable')
    assert.equal(unordered.chronologyAvailable, false)
    assert.ok(unordered.scores.every(({ difference }) => difference === null))
    assert.deepEqual(unordered.scores[0], { id: 'realistic', before: 0.01, after: 0.015, difference: null })
    assert.match(renderToStaticMarkup(createElement(Comparison, { comparison: unordered, entries: [oldest, newest] })),
      /Differences are unavailable because the completion timestamps do not establish an order/)
  }
  const halfway = { ...compareCareerProfiles(left.profile, right.profile, scale), left, right }
  assert.equal(halfway.scores[0].difference, 0.005)
  assert.match(renderToStaticMarkup(createElement(Comparison, { comparison: halfway, entries: [oldest, newest] })), /\+0\.01/)
  for (const key of ['schema', 'framework', 'questions', 'analysis', 'methodology']) {
    const incompatible = { ...right.profile, versions: { ...right.profile.versions, [key]: 'different-version' } }
    assert.equal(compareCareerProfiles(left.profile, incompatible, scale).scores, undefined)
  }
})

test('equal timestamps withhold chronological differences while preserving individual scores', async () => {
  const { default: Comparison } = await server.ssrLoadModule('/src/components/career-test/profile/CareerProfileComparisonResults.jsx')
  const { service, workspaceId } = createCareerProfilePreview('comparison-corrections')
  const { entries: [newest, , oldest] } = await service.history(workspaceId)
  const { left, right, scale } = await service.compare(workspaceId, oldest.sessionId, newest.sessionId)
  right.profile.completedAt = left.profile.completedAt
  const result = () => ({
    ...compareCareerProfiles(left.profile, right.profile, () => scale),
    left,
    right
  })

  for (const [before, after, difference, label] of [
    [0.10, 0.30, null, '—'],
    [0.30, 0.10, null, '—'],
    [0.30, 0.30, null, '—'],
    [0.30, 0.301, null, '—'],
    [0.301, 0.30, null, '—']
  ]) {
    left.profile.sections.riasecProfile.scores.realistic = before
    right.profile.sections.riasecProfile.scores.realistic = after
    const comparison = result()
    assert.equal(comparison.chronologyAvailable, false)
    assert.deepEqual(comparison.scores[0], { id: 'realistic', before, after, difference: null })
    const html = renderToStaticMarkup(createElement(Comparison, { comparison, entries: [oldest, newest] }))
    const row = html.match(/<tr><th scope="row">Realistic<\/th>.*?<\/tr>/)?.[0]
    assert.ok(row, 'Realistic comparison row should exist')
    assert.match(row, /<td>.*?<\/td><td>.*?<\/td><td>.*?<\/td><\/tr>$/)
    if (difference === null) {
      assert.match(row, /<td><span[^>]*>.*?<\/span><\/td><\/tr>$/)
    } else {
      assert.ok(row.endsWith(`<td><bdi>${label}</bdi></td></tr>`))
    }
  }
})

test('interests and strengths match trimmed NFC text, keep original labels, and deduplicate without conflating wording', async () => {
  const { service, workspaceId } = createCareerProfilePreview('comparison-corrections')
  const { entries: [newest, middle, oldest] } = await service.history(workspaceId)
  const compare = (left, right) => service.compare(workspaceId, left.sessionId, right.sessionId)
  const { matches, left } = await compare(oldest, newest)
  assert.deepEqual(matches.interests, {
    status: 'available', shared: ['Cafe\u0301 research', '  تصميم الأنظمة  '],
    onlyA: ['Prototyping', 'Data modeling'], onlyB: ['data modeling', 'Exploring how people use technology']
  })
  assert.deepEqual(matches.strengths, {
    status: 'available', shared: ['Explaining complex ideas'], onlyA: ['Testing ideas systematically'],
    onlyB: ['Structured problem-solving', 'Synthèse de problèmes complexes']
  })
  assert.equal(left.profile.sections.interestsAndStrengths.interests.length, 5)
  const reversed = (await compare(newest, oldest)).matches.interests
  assert.deepEqual(reversed.onlyA, matches.interests.onlyB)
  assert.deepEqual(reversed.shared, [' Café research ', 'تصميم الأنظمة'])
  const identical = (await compare(oldest, middle)).matches
  assert.equal(identical.interests.shared.length, 4)
  assert.deepEqual(identical.strengths.onlyA, [])
  assert.deepEqual(identical.strengths.onlyB, [])
})

test('list matching distinguishes explicit empty from missing and rejected analysis', async () => {
  const fixture = createCareerProfilePreview('comparison-list-states')
  const { entries: [newest, middle, oldest] } = await fixture.service.history(fixture.workspaceId)
  const compare = (left, right) => fixture.service.compare(fixture.workspaceId, left.sessionId, right.sessionId)
  const partial = (await compare(oldest, middle)).matches
  assert.deepEqual(partial.interests, { status: 'unavailable', available: { left: true, right: false } })
  assert.deepEqual(partial.strengths, { status: 'available', shared: [], onlyA: [], onlyB: [] })
  assert.deepEqual((await compare(middle, newest)).matches.interests, {
    status: 'unavailable', available: { left: false, right: false }
  })
  const invalid = createCareerProfilePreview('comparison-invalid')
  const rejected = await invalid.service.compare(invalid.workspaceId, 'profile-fixture-1', 'profile-fixture-3')
  assert.equal(rejected.left.reason, 'invalid-analysis')
  assert.equal(rejected.matches.strengths.status, 'unavailable')
  assert.equal(rejected.matches.strengths.shared, undefined)
})

test('evolution renders isolated compatible points without bridging a missing or incompatible assessment', async () => {
  const { default: Chart } = await server.ssrLoadModule('/src/components/career-test/profile/CareerProfileEvolutionChart.jsx')
  for (const [scenario, gap] of [['evolution-complete', false], ['evolution-gaps', true], ['evolution-incompatible', true]]) {
    const { service, workspaceId } = createCareerProfilePreview(scenario)
    const { entries } = await service.history(workspaceId)
    const evolution = await service.evolution(workspaceId, entries.map(entry => entry.sessionId))
    assert.deepEqual(evolution.points.map(point => point.scores.realistic), gap ? [0, null, 2] : [0, 1, 2])
    const html = renderToStaticMarkup(createElement(Chart, evolution))
    assert.equal((html.match(/vector-effect="non-scaling-stroke"/g) ?? []).length, gap ? 0 : 12)
    assert.equal((html.match(/<circle/g) ?? []).length, gap ? 12 : 18)
    assert.match(html, /RIASEC score data/)
    assert.match(html, /<td>0<\/td>/)
  }
})

test('evolution limits analysis to the requested records and withholds data after workspace revocation', async () => {
  const demo = createCareerProfilePreview('evolution-complete')
  const { entries } = await demo.service.history(demo.workspaceId)
  const result = await demo.service.evolution(demo.workspaceId, [entries[0].sessionId])
  assert.equal(result.status, 'single')
  assert.deepEqual(result.points.map(point => point.sessionId), [entries[0].sessionId])
  const revoked = createCareerProfilePreview('evolution-revoked')
  const history = await revoked.service.history(revoked.workspaceId)
  const denied = await revoked.service.evolution(revoked.workspaceId, history.entries.map(entry => entry.sessionId))
  assert.equal(denied.reason, 'workspace-unavailable')
  assert.equal(denied.points, undefined)
})

test('profile lifecycle states expose distinct recovery actions', async () => {
  const { default: Status } = await server.ssrLoadModule(
    '/src/components/career-test/profile/CareerProfileStatus.jsx'
  )

  const render = props => renderToStaticMarkup(
    createElement(Status, { onRetry: () => {}, ...props })
  )

  assert.match(render({ status: 'loading' }), /Loading career profile/)
  assert.match(render({ status: 'empty' }), /No Assessments Yet/)
  assert.match(render({ status: 'pending' }), /Check Status/)
  assert.match(render({ status: 'processing' }), /Check Status/)
  assert.match(render({ status: 'unavailable' }), /Check Again/)
  assert.match(render({ status: 'failed' }), /Try Again/)
  assert.match(render({ status: 'ready', partial: true }), /Partial Career Profile/)
  assert.equal(render({ status: 'ready' }), '')
})

test('profile recovery distinguishes invalid, missing, incompatible and unauthorized data', async () => {
  const { default: Status } = await server.ssrLoadModule(
    '/src/components/career-test/profile/CareerProfileStatus.jsx'
  )

  const render = reason => renderToStaticMarkup(
    createElement(Status, {
      status: 'failed',
      reason,
      onRetry: () => {}
    })
  )

  assert.match(render('invalid-analysis'), /could not be verified/)
  assert.match(render('storage-failure'), /could not be read/)
  assert.match(render('analysis-read-failure'), /could not be loaded/)
  assert.match(render('missing-record'), /Assessment Not Found/)
  assert.match(render('incompatible-record'), /incompatible/)
  assert.match(render('workspace-unavailable'), /current workspace/)

  for (const reason of [
    'workspace-unavailable',
    'missing-record',
    'incompatible-record'
  ]) {
    assert.doesNotMatch(render(reason), /<button/)
  }
})

test('comparison and evolution fail closed when an individual completion check fails', async () => {
  for (const view of ['compare', 'evolution']) {
    const { workspaceId, service } = createCareerProfilePreview('history-recovery')
    const { entries } = await service.history(workspaceId)
    const [first, second] = entries.map(entry => entry.sessionId)
    const retrieve = () => view === 'compare'
      ? service.compare(workspaceId, first, second)
      : service.evolution(workspaceId, [first, second])
    const failed = await retrieve()
    assert.deepEqual(failed, { status: 'failed', reason: 'storage-failure', retryable: true })
    const recovered = await retrieve()
    assert.equal(recovered.status, view === 'compare' ? 'comparable' : 'history')
  }
})

test('deletion during analysis does not select another assessment or expose actions', async () => {
  const { workspaceId, service } = createCareerProfilePreview('deleted-during-analysis')
  const { entries } = await service.history(workspaceId)
  const outcome = await service.current(workspaceId)
  assert.equal(outcome.selected.sessionId, entries[0].sessionId)
  assert.equal(outcome.reason, 'missing-record')
  assert.equal(outcome.profile, undefined)
  assert.equal(outcome.completion, undefined)
  assert.equal(outcome.retake, undefined)
  assert.equal((await service.history(workspaceId)).entries.length, 2)
})
