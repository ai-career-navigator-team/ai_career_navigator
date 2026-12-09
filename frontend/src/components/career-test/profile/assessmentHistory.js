export const assessmentVersion = result => result.assessment_version ?? 1

export function traitScore(result, trait) {
  const score = result.trait_scores?.[trait]
  return Number.isFinite(score) && score >= 0 && score <= 100 ? score : null
}

export function traitChange(earlier, later, trait) {
  const before = traitScore(earlier, trait)
  const after = traitScore(later, trait)
  return assessmentVersion(earlier) === assessmentVersion(later) && before !== null && after !== null
    ? after - before : null
}

export function assessmentSeries(results, version, days) {
  const ordered = results
    .filter(result => assessmentVersion(result) === version && Number.isFinite(Date.parse(result.completed_at)))
    .sort((left, right) => Date.parse(left.completed_at) - Date.parse(right.completed_at) || left.session_id - right.session_id)
  if (!ordered.length || !days) return ordered
  const start = Date.parse(ordered.at(-1).completed_at) - days * 86400000
  return ordered.filter(result => Date.parse(result.completed_at) >= start)
}
