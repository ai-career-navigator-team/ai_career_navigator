import { isAssessmentTimestamp } from '../assessment/assessmentData'
import { resolveRiasecScale, riasecDimensions } from './riasecPresentation'

const dimensions = riasecDimensions.map(({ id }) => id)

function scaleFor(profile, resolveScale) {
  return resolveRiasecScale(profile.versions.methodology, profile.sections.riasecProfile?.methodology, resolveScale)
}

function scoreFor(profile, dimension, scale) {
  const value = profile.sections.riasecProfile?.scores?.[dimension]
  return Number.isFinite(value) && value >= scale.min && value <= scale.max ? value : null
}

function sharedScale(left, right, resolveScale) {
  const scale = scaleFor(left, resolveScale)
  const otherScale = scaleFor(right, resolveScale)
  if (!scale || !otherScale ||
    Object.keys(left.versions).some(key => left.versions[key] !== right.versions[key]) ||
    left.sections.riasecProfile.methodology !== right.sections.riasecProfile.methodology ||
    scale.unit !== otherScale.unit || scale.min !== otherScale.min || scale.max !== otherScale.max) return null
  return scale
}

function decimalParts(score) {
  const [mantissa, exponent = '0'] = String(score).split('e')
  const [whole, fractional = ''] = mantissa.split('.')
  return { coefficient: BigInt(whole + fractional), exponent: Number(exponent) - fractional.length }
}

function scoreDifference(before, after) {
  const left = decimalParts(before)
  const right = decimalParts(after)
  const exponent = Math.min(left.exponent, right.exponent)
  const aligned = part => part.coefficient * 10n ** BigInt(part.exponent - exponent)
  return Number(`${aligned(right) - aligned(left)}e${exponent}`)
}

function compareScores(left, right, resolveScale) {
  if (!left || !right || left.status !== 'ready' || right.status !== 'ready') return { status: 'analysis-unavailable' }
  const scale = sharedScale(left, right, resolveScale)
  if (!scale) return { status: 'incompatible' }

  const leftTime = isAssessmentTimestamp(left.completedAt) ? Date.parse(left.completedAt) : NaN
  const rightTime = isAssessmentTimestamp(right.completedAt) ? Date.parse(right.completedAt) : NaN
  const chronologyAvailable = Number.isFinite(leftTime) && Number.isFinite(rightTime) && leftTime !== rightTime
  const leftIsOlder = leftTime < rightTime

  const scores = dimensions.map(id => {
    const before = scoreFor(left, id, scale)
    const after = scoreFor(right, id, scale)
    const difference = chronologyAvailable && before !== null && after !== null
      ? leftIsOlder ? scoreDifference(before, after) : scoreDifference(after, before)
      : null
    return { id, before, after, difference }
  })
  return {
    status: scores.some(({ before, after }) => before !== null && after !== null) ? 'comparable' : 'no-shared-scores',
    scale, scores, chronologyAvailable
  }
}

function uniqueLabels(items) {
  const labels = new Map()
  for (const label of items) {
    const key = label.trim().normalize('NFC')
    if (!labels.has(key)) labels.set(key, label)
  }
  return labels
}

function compareRecordedLists(left, right) {
  const available = { left: Array.isArray(left), right: Array.isArray(right) }
  if (!available.left || !available.right) return { status: 'unavailable', available }

  const leftLabels = uniqueLabels(left)
  const rightLabels = uniqueLabels(right)
  const shared = []
  const onlyA = []
  const onlyB = []
  for (const [key, label] of leftLabels) {
    const group = rightLabels.has(key) ? shared : onlyA
    group.push(label)
  }
  for (const [key, label] of rightLabels) {
    if (!leftLabels.has(key)) onlyB.push(label)
  }
  return { status: 'available', shared, onlyA, onlyB }
}

export function compareCareerProfiles(left, right, resolveScale) {
  if (left && right && left.sessionId === right.sessionId) return { status: 'same-assessment' }
  const leftLists = left?.status === 'ready' ? left.sections.interestsAndStrengths : undefined
  const rightLists = right?.status === 'ready' ? right.sections.interestsAndStrengths : undefined
  return {
    ...compareScores(left, right, resolveScale),
    matches: {
      interests: compareRecordedLists(leftLists?.interests, rightLists?.interests),
      strengths: compareRecordedLists(leftLists?.strengths, rightLists?.strengths)
    }
  }
}

export function prepareProfileEvolution(entries, resolveScale) {
  const ordered = [...entries].sort((a, b) => Date.parse(a.completedAt) - Date.parse(b.completedAt) ||
    (a.sessionId < b.sessionId ? -1 : Number(a.sessionId !== b.sessionId)))
  const reference = ordered.findLast(({ profile }) => {
    if (profile?.status !== 'ready') return false
    const scale = scaleFor(profile, resolveScale)
    return scale && dimensions.some(id => scoreFor(profile, id, scale) !== null)
  })
  const scale = reference ? scaleFor(reference.profile, resolveScale) : null

  return {
    status: ordered.length < 2 ? (ordered.length ? 'single' : 'empty') : 'history',
    scale,
    points: ordered.map(({ sessionId, completedAt, profile, status }) => {
      const compatible = reference && profile?.status === 'ready' && sharedScale(reference.profile, profile, resolveScale)
      return { sessionId, completedAt, status, sections: profile?.sections ?? null, scores: Object.fromEntries(dimensions.map(id =>
        [id, compatible ? scoreFor(profile, id, scale) : null])) }
    })
  }
}
