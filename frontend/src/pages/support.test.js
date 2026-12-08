import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const page = readFileSync(new URL('./Support.jsx', import.meta.url), 'utf8')
const app = readFileSync(new URL('../App.jsx', import.meta.url), 'utf8')
const css = readFileSync(new URL('../styles/support-page.css', import.meta.url), 'utf8')
test('Support has a dedicated route and shared layout', () => {
  assert.match(app, /path: '\/support'/)
  assert.match(page, /<DashboardLayout>/)
})
test('Support includes four approved options without FAQ', () => {
  for (const title of ['Help Center', 'Contact Support', 'Report a Problem', 'Send Feedback']) assert.ok(page.includes(title))
  assert.doesNotMatch(page, /Frequently Asked Questions|\bFAQ\b/i)
})
test('Support forms do not claim or perform submission', () => {
  assert.match(page, /event\.preventDefault\(\)/)
  assert.match(page, /type="submit" disabled/)
  assert.match(page, /will not be sent or stored/)
})
test('Support has dark and responsive styles', () => {
  assert.match(css, /data-theme='dark'/)
  assert.match(css, /@media\(max-width:640px\)/)
})
