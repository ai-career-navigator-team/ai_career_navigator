export const riasecDimensions = Object.freeze([
  { id: 'realistic', label: 'Realistic', description: 'Interest in hands-on work with tools, materials, machines, or the outdoors.' },
  { id: 'investigative', label: 'Investigative', description: 'Interest in exploring questions, analyzing information, and solving problems.' },
  { id: 'artistic', label: 'Artistic', description: 'Interest in creating, designing, and expressing ideas in original ways.' },
  { id: 'social', label: 'Social', description: 'Interest in helping, teaching, advising, or supporting people.' },
  { id: 'enterprising', label: 'Enterprising', description: 'Interest in leading, persuading, negotiating, and taking initiative.' },
  { id: 'conventional', label: 'Conventional', description: 'Interest in organizing information, working with details, and following procedures.' }
])

export function resolveRiasecScale(version, methodology, resolveScale) {
  if (!version || !methodology) return null
  const scale = resolveScale?.(version, methodology)
  if (typeof scale?.unit !== 'string' || !scale.unit.trim() ||
    !Number.isFinite(scale.min) || !Number.isFinite(scale.max) ||
    !Number.isFinite(scale.max - scale.min) || scale.max <= scale.min) return null
  return scale
}

export function prepareRiasecPresentation(data, version, resolveScale) {
  const scale = resolveRiasecScale(version, data?.methodology, resolveScale)
  const dimensions = riasecDimensions.map(dimension => {
    const score = data?.scores?.[dimension.id]
    const valid = Number.isFinite(score) && (!scale || (score >= scale.min && score <= scale.max))
    return {
      ...dimension,
      score: valid ? score : null,
      position: valid && scale ? (score - scale.min) / (scale.max - scale.min) : null
    }
  })
  const chart = dimensions.every(({ position }) => position !== null)
  const dominant = chart && scale.dominance === 'highest-score' && new Set(dimensions.map(({ score }) => score)).size > 1
    ? dimensions.filter(({ score }) => score === Math.max(...dimensions.map(item => item.score)))
    : []

  return { dimensions, chart, dominant, scale: scale && { min: scale.min, max: scale.max, unit: scale.unit },
    interpretation: data?.interpretation }
}
