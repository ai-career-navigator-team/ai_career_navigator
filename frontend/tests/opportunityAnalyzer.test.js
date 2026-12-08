import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { createServer } from 'vite'
import { fileURLToPath } from 'node:url'
import { EXPLORE_CATEGORY_DISCOVERY } from '../src/services/opportunityExploreCriteria.js'

let vite
let markup
let connectedMarkup

before(async () => {
  globalThis.window = {
    localStorage: {
      getItem: () => null,
      setItem: () => {}
    },
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {}
    })
  }
  globalThis.window = {
    localStorage: {
      getItem: () => null,
      setItem: () => {}
    },
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {}
    })
  }
  vite = await createServer({
    root: fileURLToPath(new URL('..', import.meta.url)),
    server: { middlewareMode: true, watch: null, ws: false },
    appType: 'custom'
  })
  const { default: Destination } = await vite.ssrLoadModule('/src/components/opportunity-hub/OpportunityHubDestination.jsx')
  const { ThemeProvider } = await vite.ssrLoadModule('/src/context/ThemeContext.jsx')
  const { UserProvider } = await vite.ssrLoadModule('/src/context/UserContext.jsx')
  markup = renderToStaticMarkup(createElement(UserProvider, null, createElement(ThemeProvider, null,
    createElement(MemoryRouter, { initialEntries: ['/job-finder/analyzer'] },
      createElement(Routes, null,
        createElement(Route, {
          path: '/job-finder/:destination',
          element: createElement(Destination)
        })
      )
    )
  )))
  const session = new Map()
  globalThis.window.sessionStorage = {
    getItem: key => session.get(key) ?? null,
    setItem: (key, value) => session.set(key, value),
    removeItem: key => session.delete(key)
  }
  connectedMarkup = renderToStaticMarkup(createElement(UserProvider, null,
    createElement(ThemeProvider, null,
      createElement(MemoryRouter, { initialEntries: ['/job-finder/analyzer'] },
        createElement(Routes, null, createElement(Route, {
          path: '/job-finder/:destination', element: createElement(Destination)
        }))
      )
    )
  ))
})

after(async () => {
  try {
    await vite?.close()
  } finally {
    delete globalThis.window
  }
})

test('Analyzer route renders its heading and labeled input methods inside Hub navigation', () => {
  assert.match(markup, /<h1>Know Your Opportunity\. <span>Make Your Next Move\.<\/span><\/h1>/)
  assert.match(markup, /href="\/job-finder"[^>]*>.*Back to Job and Internship Hub/)
  assert.match(markup, /<legend>Input method<\/legend>/)
  assert.match(markup, /type="radio"[^>]*checked=""[^>]*value="description"/)
  assert.match(markup, /type="radio"[^>]*value="url"/)
  assert.match(markup, /<label for="analyzer-description">Opportunity description<\/label>/)
})

test('Analyzer exposes the 12 Explore categories and a planned auto-detect option', () => {
  const select = markup.match(/<select id="analyzer-category".*?<\/select>/)?.[0]
  assert.ok(select)
  assert.match(select, /Auto-detect \(planned\)/)
  assert.deepEqual(
    Array.from(select.matchAll(/<option value="([^"]+)"/g), match => match[1]),
    Object.keys(EXPLORE_CATEGORY_DISCOVERY)
  )
})

test('Analyzer marks the planned capabilities and disables analysis with an explanation', () => {
  assert.match(markup, /<button type="button" disabled="" aria-describedby="analyzer-action-help">/)
  assert.match(markup, /<p id="analyzer-action-help" role="status" aria-live="polite">Complete the required opportunity information before starting an analysis\.<\/p>/)
  assert.match(markup, /Planned capabilities for future analysis/)
  assert.match(markup, /<h3>Analysis history unavailable<\/h3>/)
  assert.match(markup, /Analysis history is not connected yet/)
})
test('Analyzer connects history in an active local workspace without enabling AI', () => {
  assert.match(connectedMarkup, /History &amp; Saved Analyses/)
  assert.doesNotMatch(connectedMarkup, /Analysis history is not connected yet/)
  assert.match(connectedMarkup, /<button type="button" disabled="" aria-describedby="analyzer-action-help">/)
})
