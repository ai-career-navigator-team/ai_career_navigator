import test from 'node:test'
import assert from 'node:assert/strict'

import {
  ANALYZER_SECTIONS,
  ANALYZER_SOURCES
} from '../opportunityAnalyzerConfiguration.js'

import { SECTION_STATUS } from './models.js'

import {
  ANALYSIS_SECTION_REGISTRY,
  getAnalysisSection,
  createSectionStates,
  getSectionDependencies
} from './sections.js'

test('registry includes all eight configured analysis sections', () => {
  assert.equal(Object.keys(ANALYSIS_SECTION_REGISTRY).length, 8)

  assert.deepEqual(
    Object.keys(ANALYSIS_SECTION_REGISTRY),
    Object.keys(ANALYZER_SECTIONS)
  )
})

test('registry reuses existing section labels', () => {
  for (const [id, label] of Object.entries(ANALYZER_SECTIONS)) {
    assert.equal(getAnalysisSection(id).label, label)
  }
})

test('unknown section identifiers are rejected', () => {
  assert.equal(getAnalysisSection('unknown'), null)
  assert.equal(getAnalysisSection('constructor'), null)
  assert.equal(getAnalysisSection('__proto__'), null)
})

test('requested sections start pending', () => {
  const sections = createSectionStates(['overview', 'requirements'])

  assert.equal(sections.overview.status, SECTION_STATUS.PENDING)
  assert.equal(sections.requirements.status, SECTION_STATUS.PENDING)
})

test('unrequested sections remain unrequested', () => {
  const sections = createSectionStates(['overview'])

  assert.equal(
    sections.compatibility.status,
    SECTION_STATUS.NOT_REQUESTED
  )

  assert.equal(sections.compatibility.data, null)
})

test('missing dependencies do not silently request additional sections', () => {
  const requested = ['compatibility']

  const dependencies = getSectionDependencies(
    'compatibility',
    requested
  )

  assert.deepEqual(dependencies.missing, ['requirements'])

  const sections = createSectionStates(requested)

  assert.equal(
    sections.requirements.status,
    SECTION_STATUS.NOT_REQUESTED
  )
})

test('personalization sources use existing configuration identifiers', () => {
  for (const section of Object.values(ANALYSIS_SECTION_REGISTRY)) {
    for (const source of section.relevantSources) {
      assert.ok(Object.hasOwn(ANALYZER_SOURCES, source))
    }
  }
})

test('initial section states contain no fabricated findings', () => {
  const sections = createSectionStates(
    Object.keys(ANALYZER_SECTIONS)
  )

  for (const section of Object.values(sections)) {
    assert.equal(section.data, null)
    assert.deepEqual(section.evidence, [])
    assert.deepEqual(section.warnings, [])
    assert.deepEqual(section.limitations, [])
  }
})

test('section states are independent between requests', () => {
  const first = createSectionStates(['overview'])
  const second = createSectionStates(['overview'])

  first.overview.warnings.push('Test warning')

  assert.deepEqual(second.overview.warnings, [])
})
