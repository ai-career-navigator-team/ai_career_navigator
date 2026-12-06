import { riasecDimensions } from '../../../services/careerProfile/riasecPresentation'

const periods = ['all', '3', '6', '12']
const labels = new Map([
  ['profile', 'My Career Profile'], ['assessments', 'Assessment History'],
  ['evolution', 'Profile Evolution'], ['compare', 'Compare Results']
])
const sessionId = value => typeof value === 'string' && value.trim() ? value : undefined

export function evolutionPreferences(value) {
  return {
    period: periods.includes(value?.period) ? value.period : 'all',
    hidden: Array.isArray(value?.hidden) ? riasecDimensions.map(({ id }) => id).filter(id => value.hidden.includes(id)) : []
  }
}

export function comparisonPreferences(value, initialId) {
  const left = sessionId(value?.left) ?? ''
  const right = sessionId(value?.right) ?? ''
  return value ? { left, right, submitted: Boolean(left && right && left !== right && value.submitted === true) }
    : { left: sessionId(initialId) ?? '', right: '', submitted: false }
}

export function profileResultsOrigin(location, id) {
  const query = new URLSearchParams(location.search)
  const view = query.get('view')
  const compare = query.get('compare')
  const source = view === 'history' && compare ? 'compare' : labels.has(view) ? view : 'profile'
  return {
    source, id, assessment: sessionId(query.get('assessment')),
    sort: source === 'assessments' && query.get('sort') === 'oldest' ? 'oldest' : undefined,
    evolution: source === 'evolution' ? evolutionPreferences(location.state?.evolution) : undefined,
    comparison: source === 'compare' ? comparisonPreferences(location.state?.comparison, compare) : undefined
  }
}

export function profileResultsReturn(origin, id, pathname = '/career-test/profile') {
  if (!sessionId(id) || origin?.id !== id || !labels.has(origin.source)) return undefined
  const query = new URLSearchParams()
  const assessment = sessionId(origin.assessment)
  if (assessment) query.set('assessment', assessment)
  if (origin.source !== 'profile') query.set('view', origin.source)
  if (origin.source === 'assessments' && origin.sort === 'oldest') query.set('sort', 'oldest')
  return {
    label: `Back to ${labels.get(origin.source)}`,
    to: { pathname, search: query.toString() },
    state: {
      evolution: origin.source === 'evolution' ? evolutionPreferences(origin.evolution) : undefined,
      comparison: origin.source === 'compare' ? comparisonPreferences(origin.comparison) : undefined
    }
  }
}
