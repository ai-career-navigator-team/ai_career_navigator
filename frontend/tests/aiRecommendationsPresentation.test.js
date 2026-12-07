import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { fileURLToPath } from 'node:url'
import { build, createServer } from 'vite'
import { createRecommendationPreviewCase } from './fixtures/opportunity-analyzer/recommendationPreviewCases.js'

const root = fileURLToPath(new URL('..', import.meta.url))
let vite
let Recommendations

before(async () => {
  vite = await createServer({ root, server: { middlewareMode: true, watch: null, ws: false }, appType: 'custom' })
  const module = await vite.ssrLoadModule('/src/components/opportunity-hub/analysis/AIRecommendations.jsx')
  Recommendations = module.default
})
after(async () => vite?.close())

const render = props => renderToStaticMarkup(createElement(Recommendations, props))

test('renders validated categories, totals, priority counts and source evidence', () => {
  const markup = render(createRecommendationPreviewCase())
  for (const category of ['Application Strategy', 'Skill Development', 'CV Improvement', 'Interview Preparation',
    'Eligibility Improvement', 'Learning Resources', 'Career Alignment']) assert.match(markup, new RegExp(category))
  for (const [label, count] of [['Total recommendations', 7], ['High priority', 3], ['Normal priority', 2], ['Unspecified priority', 2]]) {
    assert.match(markup, new RegExp(`<dt>${label}</dt><dd>${count}</dd>`))
  }
  assert.match(markup, /General guidance based on the opportunity requirements/)
  assert.match(markup, /Related requirement/)
  assert.match(markup, /Evidence 1 · Applicants must provide a writing sample/)
  assert.doesNotMatch(markup, /href=/)
})

test('sorts priorities and requirement IDs independently of payload order', () => {
  const props = createRecommendationPreviewCase()
  const before = render(props)
  props.section.data.items.reverse()
  const after = render(props)
  const priorities = markup => Array.from(markup.matchAll(/data-priority="([^"]+)"/g), match => match[1])
  assert.deepEqual(priorities(after), ['high', 'high', 'high', 'normal', 'normal', 'unspecified', 'unspecified'])
  const titles = markup => Array.from(markup.matchAll(/<h3>([^<]+)<\/h3>/g), match => match[1])
  assert.deepEqual(titles(after), titles(before))
})

test('renders only supported categories and labels filter controls', () => {
  const markup = render(createRecommendationPreviewCase('high'))
  assert.doesNotMatch(markup, /Career Alignment|Learning Resources/)
  assert.match(markup, /<label[^>]+>Search recommendations<\/label>/)
  assert.match(markup, /<button[^>]+disabled=""[^>]*>Clear filters<\/button>/)
  assert.match(markup, /role="status">Showing 3 of 3 recommendations/)
})

test('distinguishes partial, empty, unavailable and invalid payloads', () => {
  assert.match(render(createRecommendationPreviewCase('partial')), /Only part of the synthetic opportunity description was available/)
  assert.match(render(createRecommendationPreviewCase('empty')), /No requirement-based recommendations/)
  const unavailable = render(createRecommendationPreviewCase('unavailable'))
  assert.match(unavailable, /This section is unavailable/)
  assert.doesNotMatch(unavailable, /Total recommendations/)
  const invalid = render(createRecommendationPreviewCase('invalid'))
  assert.match(invalid, /unsupported or invalid payload/)
  assert.doesNotMatch(invalid, /invalid-preview-action|Total recommendations/)
})

test('rejects broken requirement evidence and unsupported personalization', () => {
  const props = createRecommendationPreviewCase()
  props.requirements.evidence[0].text = { unsafe: true }
  assert.match(render(props), /unsupported or invalid payload/)
  const personalized = createRecommendationPreviewCase()
  personalized.section.data.scope = 'personalized'
  assert.match(render(personalized), /unsupported or invalid payload/)
})

test('production bundle excludes recommendation preview and fixture modules', async () => {
  const result = await build({ root, logLevel: 'silent', build: { write: false } })
  const outputs = [result].flat().flatMap(bundle => bundle.output)
  assert.ok(outputs.length)
  for (const output of outputs) {
    assert.doesNotMatch(output.fileName, /ai-recommendations\.html/)
    if (output.type !== 'chunk') continue
    assert.ok(Object.keys(output.modules).every(path => !/\/tests\/(fixtures|previews)\//.test(path)))
    assert.doesNotMatch(output.code, /DEVELOPMENT PREVIEW · SYNTHETIC TEST DATA|invalid-preview-action|coastal ecosystems/)
  }
})
