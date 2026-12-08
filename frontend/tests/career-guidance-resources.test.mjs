import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  secureUrl,
  filterResources
} from '../src/services/careerGuidance/careerGuidanceResources.js'

test('accepts valid HTTPS resource links', () => {
  assert.equal(secureUrl('https://example.org/course'), true)
})

test('rejects unsafe and malformed resource links', () => {
  for (const url of [
    'http://example.org',
    'javascript:alert(1)',
    'data:text/html,test',
    '//example.org',
    'https://',
    'https://user:password@example.org',
    'https://example.org/\n',
    'https://example.org/\\test',
    null
  ]) {
    assert.equal(secureUrl(url), false)
  }
})

const entries = [
  { id: '1', title: 'Python', category: 'course' },
  { id: '2', title: 'Research', category: 'workshop',
    provider: 'University' },
  { id: '3', title: 'Reading material' }
]

test('filters resources by category', () => {
  assert.deepEqual(filterResources(entries, 'course', ''), [entries[0]])
})

test('search is case insensitive and trims input', () => {
  assert.deepEqual(filterResources(entries, 'all', ' PYTHON '), [entries[0]])
})

test('search includes provider information', () => {
  assert.deepEqual(filterResources(entries, 'all', 'university'), [entries[1]])
})

test('combined filters preserve empty results', () => {
  assert.deepEqual(filterResources(entries, 'course', 'research'), [])
})

test('uncategorized resources remain discoverable', () => {
  assert.deepEqual(filterResources(entries, 'other', ''), [entries[2]])
})
