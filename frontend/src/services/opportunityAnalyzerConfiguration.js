import { EXPLORE_CATEGORY_DISCOVERY } from './opportunityExploreCriteria.js'
import { SEARCH_LANGUAGES } from './opportunitySearchLocale.js'

export const ANALYZER_DESCRIPTION_LIMITS = { min: 40, max: 20_000 }

export const ANALYZER_SECTIONS = {
  overview: 'Opportunity Overview',
  requirements: 'Requirements Analysis',
  compatibility: 'Profile Compatibility',
  skillGaps: 'Skill Gap Analysis',
  eligibility: 'Eligibility Check',
  recommendations: 'AI Recommendations',
  actionPlan: 'Application Action Plan',
  risk: 'Opportunity Risk Check'
}

export const ANALYZER_MODES = {
  quick: 'Quick Analysis',
  complete: 'Complete Analysis',
  custom: 'Custom Analysis'
}

export const ANALYZER_SOURCES = {
  profile: { label: 'My Profile', purpose: 'Compare your background with opportunity requirements.' },
  skills: { label: 'My Skills', purpose: 'Compare your skills and identify possible gaps.' },
  cv: { label: 'My CV', purpose: 'Consider experience and qualifications documented in your CV.' },
  goals: { label: 'Career Goals', purpose: 'Tailor guidance to the direction you want to pursue.' },
  careerTest: { label: 'Career Test Results', purpose: 'Consider your assessed interests when tailoring guidance.' }
}

export const ANALYZER_LANGUAGES = Object.fromEntries(
  Object.entries(SEARCH_LANGUAGES).filter(([id]) => id !== 'original')
)

export const ANALYZER_METADATA_FIELDS = {
  title: 'Opportunity title',
  organization: 'Organization name',
  country: 'Country',
  city: 'City',
  deadline: 'Application deadline',
  platform: 'Original source platform',
  notes: 'Additional notes'
}

const quickSections = ['overview', 'requirements']
const segmenter = new Intl.Segmenter(undefined, { granularity: 'word' })

const text = value => typeof value === 'string' ? value : ''
const characterCount = value => Array.from(value).length
const selectedKeys = (options, values) => Array.isArray(values)
  ? Object.keys(options).filter(id => values.includes(id))
  : []

export function createAnalyzerDraft() {
  return {
    sourceType: 'description',
    description: '',
    url: '',
    metadata: Object.fromEntries(Object.keys(ANALYZER_METADATA_FIELDS).map(id => [id, ''])),
    category: '',
    mode: 'quick',
    customSections: [],
    sources: [],
    language: 'en'
  }
}

export function normalizeAnalyzerDescription(value) {
  return text(value).normalize('NFC').replace(/\r\n?/g, '\n')
    .split('\n').map(line => line.replace(/[^\S\n]+/gu, ' ').trim())
    .join('\n').replace(/\n{3,}/g, '\n\n').trim()
}

export function measureAnalyzerDescription(value) {
  let words = 0
  for (const segment of segmenter.segment(value)) {
    if (segment.isWordLike) words += 1
  }
  return { characters: characterCount(value), words }
}

export function validateAnalyzerDescription(value, { min, max } = ANALYZER_DESCRIPTION_LIMITS) {
  const normalized = normalizeAnalyzerDescription(value)
  const length = characterCount(normalized)
  let error = ''
  if (!length) error = 'Enter an opportunity description.'
  else if (length < min) error = `Enter at least ${min.toLocaleString()} characters of description.`
  else if (length > max) error = `Use no more than ${max.toLocaleString()} characters of description.`
  return { normalized, error }
}

function isNonPublicHost(hostname) {
  const host = hostname.toLowerCase().replace(/\.$/, '')
  if (host.startsWith('[')) return !/^\[[23][0-9a-f]{3}:/i.test(host)
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) {
    const [first, second] = host.split('.').map(Number)
    return first === 0 || first === 10 || first === 127 || first >= 224 ||
      (first === 100 && second >= 64 && second <= 127) ||
      (first === 169 && second === 254) ||
      (first === 172 && second >= 16 && second <= 31) ||
      (first === 192 && second === 168) ||
      (first === 198 && (second === 18 || second === 19))
  }
  return !host.includes('.') || /\.(?:localhost|local|internal|lan|home|localdomain|test|invalid|onion)$/.test(host) ||
    host.endsWith('.home.arpa')
}

export function validateAnalyzerUrl(value) {
  const invalid = error => ({ validatedUrl: null, hostname: null, error })
  const candidate = text(value).trim()
  if (!candidate) return invalid('Enter an opportunity URL.')
  if (!/^https?:\/\/[^/]/i.test(candidate) || /[\s\\\p{Cc}]|%(?![0-9a-f]{2})/iu.test(candidate)) {
    return invalid('Enter a valid URL starting with https:// or http://.')
  }

  try {
    const url = new URL(candidate)
    const authority = candidate.split('/')[2].split(/[?#]/)[0]
    if (authority.includes('@')) return invalid('Remove embedded credentials from the URL.')
    if (!url.hostname.startsWith('[') && !url.hostname.replace(/\.$/, '').split('.').every(
      label => /^[a-z\d](?:[a-z\d-]{0,61}[a-z\d])?$/i.test(label)
    )) return invalid('Enter a URL with a valid hostname.')
    if (isNonPublicHost(url.hostname)) return invalid('Use a public opportunity URL. Local and private network addresses are unavailable.')
    return { validatedUrl: url.href, hostname: url.hostname, error: '' }
  } catch {
    return invalid('Enter a valid URL starting with https:// or http://.')
  }
}

function normalizeMetadata(metadata) {
  return Object.fromEntries(Object.keys(ANALYZER_METADATA_FIELDS).map(id => {
    const value = normalizeAnalyzerDescription(metadata?.[id])
    return [id, (id === 'notes' ? value : value.replace(/\s+/gu, ' ')) || null]
  }))
}

export function buildAnalyzerConfiguration(draft, limits = ANALYZER_DESCRIPTION_LIMITS) {
  const description = validateAnalyzerDescription(draft.description, limits)
  const url = validateAnalyzerUrl(draft.url)
  const sourceType = draft.sourceType === 'url' ? 'url' : 'description'
  const category = Object.hasOwn(EXPLORE_CATEGORY_DISCOVERY, draft.category) ? draft.category : null
  const mode = Object.hasOwn(ANALYZER_MODES, draft.mode) ? draft.mode : 'quick'
  const requestedSections = {
    quick: quickSections,
    complete: Object.keys(ANALYZER_SECTIONS),
    custom: selectedKeys(ANALYZER_SECTIONS, draft.customSections)
  }[mode]
  const outputLanguage = Object.hasOwn(ANALYZER_LANGUAGES, draft.language) ? draft.language : 'en'
  const errors = {
    description: description.error,
    url: sourceType === 'url' ? url.error : '',
    sections: requestedSections.length ? '' : 'Select at least one section for Custom Analysis.'
  }

  return {
    configuration: {
      version: 1,
      sourceType,
      originalDescription: text(draft.description),
      normalizedDescription: description.normalized,
      originalUrl: text(draft.url),
      validatedUrl: url.validatedUrl,
      metadata: normalizeMetadata(draft.metadata),
      category,
      mode,
      requestedSections: [...requestedSections],
      requestedSources: selectedKeys(ANALYZER_SOURCES, draft.sources),
      outputLanguage
    },
    hostname: sourceType === 'url' ? url.hostname : null,
    errors,
    isValid: Object.values(errors).every(error => !error)
  }
}
