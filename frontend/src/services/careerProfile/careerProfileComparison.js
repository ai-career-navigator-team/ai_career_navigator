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

export function latestProfileEvolutionIds(entries) {
  return entries.slice(0, 10).map(({ sessionId }) => sessionId)
}

export function compareCareerProfiles(left, right, resolveScale) {
  if (!left || !right || left.status !== 'ready' || right.status !== 'ready') return { status: 'analysis-unavailable' }
  if (left.sessionId === right.sessionId) return { status: 'same-assessment' }
  const scale = sharedScale(left, right, resolveScale)
  if (!scale) return { status: 'incompatible' }

  const scores = dimensions.flatMap(id => {
    const before = scoreFor(left, id, scale)
    const after = scoreFor(right, id, scale)
    return before === null || after === null ? [] : [{ id, before, after }]
  })
  return scores.length ? { status: 'comparable', scale, scores } : { status: 'no-shared-scores' }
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
