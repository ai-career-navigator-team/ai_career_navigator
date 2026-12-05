import assert from 'node:assert/strict'
import test from 'node:test'
import {
  countSearchExecutions, createExternalSearchPlan, formatSearchPlanLinks, mergePlatformSelections, searchPlanSignature
} from './opportunityExternalSearch.js'

const base = {
  query: 'C++ & 机器学习', categoryId: 'internships', searchLanguage: 'zh',
  filters: { country: 'China', city: 'Shanghai', workType: 'Remote' }
}

test('empty, single and bulk selections are unique and preserve manual choices', () => {
  const empty = createExternalSearchPlan({ ...base, platforms: [] }).plan
  assert.deepEqual(empty.executions, [])
  assert.deepEqual(countSearchExecutions(empty.executions), { dynamic: 0, website: 0, unavailable: 0 })
  const single = createExternalSearchPlan({ ...base, platforms: ['google', 'google'] }).plan
  assert.equal(single.executions.length, 1)
  assert.deepEqual(mergePlatformSelections(['euraxess', 'google'], ['google', 'linkedin', 'unknown']),
    ['euraxess', 'google', 'linkedin'])
})

test('each selected platform has an independent regional, localized execution', () => {
  const { plan } = createExternalSearchPlan({ ...base, platforms: ['google', 'linkedin', 'indeed'] })
  assert.equal(plan.recommendedPlatforms[0], 'boss-zhipin')
  assert.deepEqual(countSearchExecutions(plan.executions), { dynamic: 2, website: 1, unavailable: 0 })
  const [google, linkedin, indeed] = plan.executions
  assert.equal(new URL(google.destination).searchParams.get('q'), 'C++ & 机器学习 实习 Shanghai China 远程')
  assert.equal(new URL(linkedin.destination).searchParams.get('location'), 'Shanghai, China')
  assert.ok(linkedin.unsupported.some(({ key }) => key === 'workType'))
  assert.equal(indeed.destination, 'https://www.indeed.com/worldwide')
})

test('the stale-plan signature checks all URL criteria and selected IDs, rather than ordering', () => {
  const prepare = input => createExternalSearchPlan({ ...base, platforms: ['indeed', 'google'], ...input }).plan.request
  const signature = searchPlanSignature(prepare({}))
  assert.equal(signature, searchPlanSignature(prepare({ platforms: ['google', 'indeed'] })))
  for (const change of [
    { query: 'changed' }, { categoryId: 'jobs' }, { searchLanguage: 'pt' }, { localizedTerms: 'Custom' },
    { filters: { ...base.filters, city: 'Beijing' } }, { platforms: ['google'] }
  ]) assert.notEqual(signature, searchPlanSignature(prepare(change)))
})

test('copy list includes readable labels and only independently validated destinations', () => {
  const { plan } = createExternalSearchPlan({ ...base, platforms: ['google', 'linkedin', 'indeed'] })
  const list = formatSearchPlanLinks(plan)
  assert.match(list, /Google Web Search — Search\nhttps:\/\/www\.google\.com\/search\?q=/)
  assert.match(list, /LinkedIn Jobs — Search\nhttps:\/\/www\.linkedin\.com\/jobs\/search\//)
  assert.match(list, /Indeed — Official website\nhttps:\/\/www\.indeed\.com\/worldwide/)
  assert.equal(formatSearchPlanLinks({ executions: [{ ...plan.executions[0], destination: 'https://attacker.invalid/search?q=test' }] }), '')
})
