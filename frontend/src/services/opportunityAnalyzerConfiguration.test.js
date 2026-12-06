import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  ANALYZER_LANGUAGES, ANALYZER_SECTIONS, ANALYZER_SOURCES, buildAnalyzerConfiguration,
  createAnalyzerDraft, measureAnalyzerDescription, validateAnalyzerDescription, validateAnalyzerUrl
} from './opportunityAnalyzerConfiguration.js'

const description = 'Research internship focused on data analysis and an independent project.'

test('normalizes description whitespace without changing the original and counts words and characters', () => {
  const original = '  Cafe\u0301   research\r\n\r\n\r\n\tProject   role  '
  const draft = { ...createAnalyzerDraft(), description: original }
  const { configuration, isValid } = buildAnalyzerConfiguration(draft, { min: 5, max: 60 })
  assert.equal(isValid, true)
  assert.equal(configuration.originalDescription, original)
  assert.equal(configuration.normalizedDescription, 'Café research\n\nProject role')
  assert.deepEqual(measureAnalyzerDescription('One word 🚀'), { characters: 10, words: 2 })
})

test('validates empty descriptions and configurable normalized length boundaries', () => {
  const limits = { min: 3, max: 5 }
  assert.match(validateAnalyzerDescription('   \n ', limits).error, /Enter an opportunity/)
  assert.match(validateAnalyzerDescription(' a  ', limits).error, /at least 3/)
  for (const value of ['abc', 'abcde']) assert.equal(validateAnalyzerDescription(value, limits).error, '')
  assert.match(validateAnalyzerDescription('abcdef', limits).error, /no more than 5/)
})

test('accepts HTTP and HTTPS, normalizes the hostname and preserves original URL in the configuration', () => {
  const url = '  HTTPS://Example.com/some/path?q=internship  '
  assert.deepEqual(validateAnalyzerUrl(url), {
    validatedUrl: 'https://example.com/some/path?q=internship', hostname: 'example.com', error: ''
  })
  assert.equal(validateAnalyzerUrl('http://example.com:8080').error, '')
  assert.equal(validateAnalyzerUrl('https://[2606:4700::1111]').error, '')
  const draft = { ...createAnalyzerDraft(), sourceType: 'url', url, description }
  const { configuration, isValid } = buildAnalyzerConfiguration(draft)
  assert.equal(isValid, true)
  assert.equal(configuration.originalUrl, url)
  assert.equal(configuration.validatedUrl, 'https://example.com/some/path?q=internship')
})

test('rejects unsafe schemes, malformed addresses, credentials and common local or private destinations', () => {
  for (const value of [
    '', '/relative', 'javascript:alert(1)', 'file:///etc/hosts', 'https:///example.com',
    'https://example.com/%GG', 'https://example..com', 'https://example.com/a b', 'https://example.com\\test',
    'https://person:secret@example.com', 'https://@example.com', 'http://localhost.',
    'https://api.localhost', 'https://machine.local', 'https://router.home.arpa', 'http://intranet',
    'http://127.0.0.1', 'http://2130706433', 'http://0x7f000001', 'http://127.1', 'http://10.0.0.2',
    'http://172.31.0.2', 'http://192.168.1.5', 'http://169.254.169.254', 'http://100.64.0.1',
    'https://[::1]', 'https://[::ffff:127.0.0.1]', 'https://[fd00::1]', 'https://[fe80::1]'
  ]) {
    const result = validateAnalyzerUrl(value)
    assert.ok(result.error, value)
    assert.equal(result.validatedUrl, null, value)
  }
})

test('URL mode requires manual text and validates both fields while description mode ignores an invalid inactive URL', () => {
  const draft = { ...createAnalyzerDraft(), sourceType: 'url', url: 'https://example.com' }
  assert.equal(buildAnalyzerConfiguration(draft).isValid, false)
  draft.description = description
  assert.equal(buildAnalyzerConfiguration(draft).isValid, true)
  draft.url = 'http://localhost'
  assert.equal(buildAnalyzerConfiguration(draft).isValid, false)
  draft.sourceType = 'description'
  const result = buildAnalyzerConfiguration(draft)
  assert.equal(result.isValid, true)
  assert.equal(result.configuration.originalUrl, 'http://localhost')
  assert.equal(result.configuration.validatedUrl, null)
})

test('uses Quick and Complete presets and keeps Custom selections explicit and deterministic', () => {
  const draft = { ...createAnalyzerDraft(), description }
  assert.deepEqual(buildAnalyzerConfiguration(draft).configuration.requestedSections, ['overview', 'requirements'])
  draft.mode = 'complete'
  assert.deepEqual(buildAnalyzerConfiguration(draft).configuration.requestedSections, Object.keys(ANALYZER_SECTIONS))
  draft.mode = 'custom'
  assert.match(buildAnalyzerConfiguration(draft).errors.sections, /Select at least one/)
  draft.customSections = ['risk', 'requirements', 'risk', 'unknown']
  assert.deepEqual(buildAnalyzerConfiguration(draft).configuration.requestedSections, ['requirements', 'risk'])
})

test('configuration is versioned, normalizes optional metadata and keeps sources opt-in and independent', () => {
  const draft = createAnalyzerDraft()
  assert.deepEqual(draft.sources, [])
  assert.equal(draft.language, 'en')
  assert.equal(Object.keys(ANALYZER_LANGUAGES).length, 10)
  draft.description = description
  draft.metadata = { ...draft.metadata, title: '  Student   researcher ', deadline: '2027-03-05' }
  draft.category = 'research'
  draft.mode = 'custom'
  draft.customSections = ['compatibility']
  draft.language = 'zh'
  draft.sources = ['careerTest', 'skills', 'skills', 'missing']
  const first = buildAnalyzerConfiguration(draft)
  const second = buildAnalyzerConfiguration(draft)
  assert.deepEqual(first, second)
  assert.equal(first.configuration.version, 1)
  assert.equal(first.configuration.category, 'research')
  assert.equal(first.configuration.outputLanguage, 'zh')
  assert.deepEqual(first.configuration.requestedSources, ['skills', 'careerTest'])
  assert.deepEqual(first.configuration.metadata, {
    title: 'Student researcher', organization: null, country: null, city: null,
    deadline: '2027-03-05', platform: null, notes: null
  })
  assert.equal(first.isValid, true)
  draft.sources = []
  assert.equal(buildAnalyzerConfiguration(draft).isValid, true)
  assert.equal(Object.keys(ANALYZER_SOURCES).length, 5)
  assert.deepEqual(createAnalyzerDraft().metadata.title, '')
  assert.deepEqual(createAnalyzerDraft().customSections, [])
})
