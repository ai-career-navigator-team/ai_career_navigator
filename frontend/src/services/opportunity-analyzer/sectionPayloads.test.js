import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTestAnalysisProvider } from '../../../tests/fixtures/opportunity-analyzer/testProvider.js'
import { createSectionPreviewCase, previewCaseLabels } from '../../../tests/fixtures/opportunity-analyzer/sectionPreviewCases.js'
import { EXPLORE_CATEGORY_DISCOVERY } from '../opportunityExploreCriteria.js'
import { createAnalyzerDraft } from '../opportunityAnalyzerConfiguration.js'
import { createAnalysisEngine } from './engine.js'
import { ANALYSIS_ERROR, ANALYSIS_STATUS, SECTION_STATUS } from './models.js'
import { validateOverviewPayload, validateRequirementsPayload } from './sectionPayloads.js'
import { getSectionCategoryLabel, getSectionRelevance, OVERVIEW_FIELDS, REQUIREMENT_CATEGORIES } from './sectionRelevance.js'

const explicit = { type: 'description', certainty: 'explicit', text: 'Illustrative source statement.' }
const attributed = { provenance: 'explicit_source', certainty: 'explicit', evidenceRefs: [0] }
const finding = { provenance: 'provider_finding', certainty: 'unverified', evidenceRefs: [] }
const overview = fields => ({ schemaVersion: 1, category: 'jobs', fields })
const requirements = items => ({ schemaVersion: 1, items })
const item = changes => ({
  id: 'sql-1', category: 'technical', description: 'Explicit SQL requirement.',
  importance: 'required', ...attributed, ...changes
})

const categories = {
  jobs: ['compensation', 'responsibilities'],
  internships: ['experienceLevel', 'technical'],
  scholarships: ['funding', 'documents'],
  'academic-programs': ['tuition', 'education'],
  'summer-schools': ['credits', 'education'],
  'winter-schools': ['studyFormat', 'education'],
  volunteering: ['commitment', 'responsibilities'],
  'events-conferences': ['registration', 'registration'],
  competitions: ['prizes', 'deliverables'],
  research: ['researchField', 'research'],
  'exchange-programs': ['institutions', 'mobility'],
  hackathons: ['prizes', 'team']
}

test('all 12 Explore categories have declared relevance rules', () => {
  assert.deepEqual(Object.keys(categories).sort(), Object.keys(EXPLORE_CATEGORY_DISCOVERY).sort())
  for (const [category, [field, requirement]] of Object.entries(categories)) {
    const relevance = getSectionRelevance(category)
    assert.ok(relevance.fields.includes(field), category)
    assert.ok(relevance.requirements.includes(requirement), category)
    assert.ok(relevance.fields.every(id => Object.hasOwn(OVERVIEW_FIELDS, id)), category)
    assert.ok(relevance.requirements.every(id => Object.hasOwn(REQUIREMENT_CATEGORIES, id)), category)
    assert.equal(new Set(relevance.fields).size, relevance.fields.length, category)
    assert.equal(getSectionCategoryLabel(category), EXPLORE_CATEGORY_DISCOVERY[category].name)
  }
  assert.equal(getSectionRelevance('scholarships').fields.includes('compensation'), false)
  assert.equal(getSectionRelevance('jobs').fields.includes('tuition'), false)
})

test('unknown category remains unspecified and uses common fields only', () => {
  assert.deepEqual(getSectionRelevance(null), getSectionRelevance('unknown'))
  assert.equal(getSectionCategoryLabel('constructor'), 'Category unspecified')
  assert.equal(validateOverviewPayload({ ...overview({}), category: null }, [], null), true)
  assert.equal(validateOverviewPayload({ ...overview({}), category: 'unknown' }, [], 'unknown'), false)
})

test('empty fields and optional missing-information lists do not invent values', () => {
  assert.equal(validateOverviewPayload(overview({ title: [] }), [], 'jobs'), true)
  assert.equal(validateOverviewPayload({ ...overview({}), missingInformation: ['Deadline unspecified.'] }, [], 'jobs'), true)
  assert.equal(validateRequirementsPayload(requirements([]), []), true)
  assert.equal(validateRequirementsPayload({ ...requirements([]), missingInformation: ['Documents unclear.'] }, []), true)
})

test('allows conflicting claims and original wording for uncertain values', () => {
  const data = overview({
    city: [{ value: 'Oslo', ...attributed }, { value: 'Bergen', ...attributed }],
    deadline: [{ value: null, wording: 'Early next spring.', ...attributed }],
    compensation: [{ value: null, wording: 'Competitive compensation.', ...finding }]
  })
  assert.equal(validateOverviewPayload(data, [explicit], 'jobs'), true)
  assert.equal(data.fields.city.length, 2)
  assert.equal(validateOverviewPayload(overview({ deadline: [{ value: null, ...attributed }] }), [explicit], 'jobs'), false)
})

test('requires actual calendar dates and explicit attribution for normalized dates', () => {
  for (const value of ['2027-02-29', '2027-04-31', '2027-01-01T00:00:00Z', 'next Monday']) {
    assert.equal(validateOverviewPayload(overview({ deadline: [{ value, ...attributed }] }), [explicit], 'jobs'), false)
  }
  assert.equal(validateOverviewPayload(overview({ deadline: [{ value: '2028-02-29', ...attributed }] }), [explicit], 'jobs'), true)
  assert.equal(validateOverviewPayload(overview({ deadline: [{ value: '2028-02-29', ...finding }] }), [], 'jobs'), false)
})

test('validates compensation bounds, currency and period without adding omitted units', () => {
  const valid = { min: 0, max: 15.25 }
  for (const value of [valid, { max: 100, currency: 'EUR', period: 'month' }]) {
    assert.equal(validateOverviewPayload(overview({ compensation: [{ value, ...attributed }] }), [explicit], 'jobs'), true)
  }
  for (const value of [{}, { min: -1 }, { min: 2, max: 1 }, { min: Infinity },
    { min: '10' }, { min: 10, currency: 'ZZZ' }, { min: 10, period: 'sometimes' }]) {
    assert.equal(validateOverviewPayload(overview({ compensation: [{ value, ...attributed }] }), [explicit], 'jobs'), false)
  }
})

test('rejects unsupported schema versions, unexpected fields, markup, and unsafe URLs', () => {
  for (const data of [
    { ...overview({}), schemaVersion: 2 },
    overview({ unknownField: [] }),
    overview({ title: [{ value: '<img src=x onerror=alert(1)>', ...finding }] }),
    overview({ source: [{ value: { url: 'javascript:alert(1)' }, ...finding }] }),
    overview({ application: [{ value: { url: 'http://127.1/apply' }, ...finding }] })
  ]) assert.equal(validateOverviewPayload(data, [], 'jobs'), false)
  assert.equal(validateRequirementsPayload({ ...requirements([]), schemaVersion: 2 }, []), false)
  assert.equal(validateRequirementsPayload(requirements([item({ description: '<script>bad</script>' })]), [explicit]), false)
  assert.equal(validateOverviewPayload(overview({ application: [{ value: { url: 'https://example.org/apply' }, ...finding }] }), [], 'jobs'), true)
})

test('references must resolve to local evidence and agree with provenance and certainty', () => {
  const cases = [
    [attributed, [explicit], true],
    [{ ...attributed, evidenceRefs: [1] }, [explicit], false],
    [{ ...attributed, evidenceRefs: [0, 0] }, [explicit], false],
    [{ ...attributed, certainty: 'inferred' }, [explicit], false],
    [{ ...attributed, provenance: 'user_metadata' }, [explicit], false],
    [{ ...attributed, provenance: 'user_metadata' }, [{ ...explicit, type: 'user_metadata' }], true],
    [{ ...attributed, provenance: 'inferred', certainty: 'inferred' }, [explicit], true],
    [finding, [], true],
    [{ ...finding, evidenceRefs: [0] }, [explicit], false],
    [{ ...finding, evidenceRefs: [0] }, [{ type: 'unknown', certainty: 'unverified', text: 'Unconfirmed' }], true]
  ]
  for (const [claim, evidence, expected] of cases) {
    assert.equal(validateOverviewPayload(overview({ summary: [{ value: 'Illustration', ...claim }] }), evidence, 'jobs'), expected)
  }
})

test('required and preferred classifications need explicit source evidence', () => {
  const selected = [item({}), item({ id: 'preferred', importance: 'preferred' }),
    item({ id: 'unspecified', importance: 'unspecified', ...finding })]
  assert.equal(validateRequirementsPayload(requirements(selected), [explicit]), true)
  for (const importance of ['required', 'preferred']) {
    assert.equal(validateRequirementsPayload(requirements([item({ ...finding, importance })]), []), false)
  }
})

test('requirements enforce stable unique IDs and structured detail bounds', () => {
  assert.equal(validateRequirementsPayload(requirements([item({ details: {
    minimumYears: 1, maximumYears: 2, quantity: 1, deadline: '2028-02-29'
  } })]), [explicit]), true)
  assert.equal(validateRequirementsPayload(requirements([item({}), item({})]), [explicit]), false)
  for (const changes of [{ id: 'bad id' }, { category: 'made-up' }, { importance: 'likely' },
    { details: { maximumYears: 1, minimumYears: 2 } }, { details: { quantity: 0 } },
    { details: { deadline: '2025-02-29' } }, { details: { score: 100 } }]) {
    assert.equal(validateRequirementsPayload(requirements([item(changes)]), [explicit]), false)
  }
})

test('all intended synthetic previews conform to their section schemas', () => {
  for (const id of Object.keys(previewCaseLabels).filter(id => id !== 'states' && id !== 'malformed')) {
    const { category, overview: first, requirements: second } = createSectionPreviewCase(id)
    assert.equal(validateOverviewPayload(first.data, first.evidence, category), true, id)
    assert.equal(validateRequirementsPayload(second.data, second.evidence), true, id)
  }
})

const draft = () => ({
  ...createAnalyzerDraft(), category: 'jobs',
  description: 'A sample opportunity requiring SQL with preference for research experience.'
})

test('engine accepts typed partial data and leaves unrequested sections empty', async () => {
  const base = createTestAnalysisProvider()
  const engine = createAnalysisEngine({ provider: {
    ...base,
    async analyze(request) {
      const response = await base.analyze(request)
      response.result.status = ANALYSIS_STATUS.PARTIAL
      response.result.sections.overview.status = SECTION_STATUS.PARTIAL
      response.result.sections.overview.data = {
        schemaVersion: 1, category: request.category, fields: {}, missingInformation: ['No deadline supplied.']
      }
      return response
    }
  } })
  const { state } = await engine.start(draft())
  assert.equal(state.status, ANALYSIS_STATUS.PARTIAL)
  assert.equal(state.result.sections.overview.data.missingInformation[0], 'No deadline supplied.')
  assert.equal(state.result.sections.compatibility.status, SECTION_STATUS.NOT_REQUESTED)
  assert.equal(state.result.sections.compatibility.data, null)
  engine.dispose()
})

test('engine rejects invalid section references, mismatched category, and injected unrequested data', async () => {
  const base = createTestAnalysisProvider()
  for (const mutate of [
    result => { result.sections.requirements.data.items[0].evidenceRefs = [0] },
    result => { result.sections.overview.data.category = 'internships' },
    result => { result.sections.compatibility.data = { content: 'Unexpected' } },
    result => { result.sections.overview.data.schemaVersion = 2 }
  ]) {
    const engine = createAnalysisEngine({ provider: {
      ...base,
      async analyze(request) {
        const response = await base.analyze(request)
        mutate(response.result)
        return response
      }
    } })
    const { state } = await engine.start(draft())
    assert.equal(state.error.code, ANALYSIS_ERROR.INVALID_RESPONSE)
    assert.equal(state.result, null)
    engine.dispose()
  }
})
