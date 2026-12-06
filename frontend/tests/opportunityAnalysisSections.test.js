import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { fileURLToPath } from 'node:url'
import { build, createServer } from 'vite'
import { createSectionPreviewCase } from './fixtures/opportunity-analyzer/sectionPreviewCases.js'

const root = fileURLToPath(new URL('..', import.meta.url))
let vite
let Overview
let Requirements

before(async () => {
  vite = await createServer({ root, server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom' })
  const base = '/src/components/opportunity-hub/analysis'
  ;({ default: Overview } = await vite.ssrLoadModule(`${base}/OpportunityOverview.jsx`))
  ;({ default: Requirements } = await vite.ssrLoadModule(`${base}/RequirementsAnalysis.jsx`))
})

after(async () => vite?.close())

function render(id) {
  const { category, overview, requirements } = createSectionPreviewCase(id)
  return {
    overview: renderToStaticMarkup(createElement(Overview, { section: overview, category })),
    requirements: renderToStaticMarkup(createElement(Requirements, { section: requirements, category }))
  }
}

test('Overview presents relevant fields, unknown values, conflicts and source evidence', () => {
  const job = render('job').overview
  assert.match(job, /<h2[^>]*>Opportunity Overview<\/h2>/)
  assert.match(job, /38,000–46,000 · EUR · per year/)
  assert.match(job, /Unspecified/)
  assert.match(job, /<summary>Evidence details/)
  assert.match(job, /Unverified provider finding/)
  const hackathon = render('hackathon').overview
  assert.match(hackathon, /2027-03-10/)
  assert.match(hackathon, /2027-03-12/)
  assert.match(hackathon, /Conflicting information/)
  const scholarship = render('scholarship').overview
  assert.match(scholarship, /<dt>Funding<\/dt>/)
  assert.doesNotMatch(scholarship, /<dt>Compensation<\/dt>/)
})

test('Requirements separates required, preferred and unspecified importance and preserves categories', () => {
  const { requirements } = render('job')
  for (const importance of ['required', 'preferred', 'unspecified']) {
    assert.match(requirements, new RegExp(`data-importance="${importance}"`))
  }
  for (const label of ['Technical skills', 'Soft skills', 'Experience', 'Source statement']) {
    assert.match(requirements.toLowerCase(), new RegExp(label.toLowerCase()))
  }
  assert.match(render('partial').requirements, /Mobility requirements/)
})

test('partial and unsupported payloads render accessible explanations without exposing unsafe content', () => {
  const partial = render('partial')
  assert.match(partial.overview, /Some information is available/)
  assert.match(partial.requirements, /Missing or unclear information/)
  const malformed = render('malformed')
  for (const markup of Object.values(malformed)) {
    assert.match(markup, /role="status">This section contains an unsupported or invalid payload/)
    assert.doesNotMatch(markup, /<script>|unsafe<\/script>/)
  }
})

test('all section states have meaningful presentation', () => {
  const fixture = createSectionPreviewCase('states')
  assert.match(renderToStaticMarkup(createElement(Overview, { section: fixture.overview, category: null })), /not contain enough information/)
  assert.match(renderToStaticMarkup(createElement(Requirements, { section: fixture.requirements })), /unavailable for this analysis/)
  for (const [section, text] of fixture.additional.map((section, index) =>
    [section, ['was not selected', 'is pending', 'could not be prepared'][index]])) {
    assert.match(renderToStaticMarkup(createElement(Requirements, { section })), new RegExp(text))
  }
})

test('production graph and emitted assets exclude synthetic section previews and fixtures', async () => {
  const output = await build({ root, logLevel: 'silent', build: { write: false } })
  const assets = [output].flat().flatMap(result => result.output)
  assert.ok(assets.length > 0)
  for (const asset of assets) {
    assert.doesNotMatch(asset.fileName, /opportunity[-_]?analysis[-_]?preview|opportunity[-_]?analysis\.html|tests\/fixtures/i)
    if (asset.type !== 'chunk') continue
    assert.ok(Object.keys(asset.modules).every(path => !/\/tests\/(fixtures|previews)\//.test(path)))
    assert.doesNotMatch(asset.code, /SYNTHETIC TEST DATA|Example Opportunity Office|test-only-provider|Test fixture only\./)
  }
})
