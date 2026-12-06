import { getAssessmentEvaluation } from './assessmentEvaluation.js'

export function selectComparableAssessment(record) {
  if (record?.submission?.status !== 'submitted') return null
  const { result } = getAssessmentEvaluation(record)
  if (!result) return null
  return {
    id: record.id, scope: record.scope, skillId: record.skillId,
    date: record.submission.snapshot.submittedAt,
    configuration: record.submission.snapshot.configuration,
    sourceId: record.submission.snapshot.sourceId,
    result,
  }
}

export function compareAssessmentScores(previous, current) {
  if (!previous || !current) return { status: 'missing', difference: null }
  const a = previous.result
  const b = current.result
  const ca = previous.configuration
  const cb = current.configuration
  if (previous.scope !== current.scope || previous.skillId !== current.skillId ||
      previous.sourceId !== current.sourceId || a.questionSourceVersion !== b.questionSourceVersion ||
      a.providerId !== b.providerId || a.providerVersion !== b.providerVersion ||
      !a.comparisonKey || a.comparisonKey !== b.comparisonKey ||
      ca.type !== cb.type || ca.difficulty !== cb.difficulty || ca.questionCount !== cb.questionCount) {
    return { status: 'incompatible', difference: null }
  }
  if (a.overallScore === null || b.overallScore === null) return { status: 'missing', difference: null }
  const difference = Math.round((b.overallScore - a.overallScore) * 100) / 100
  return { status: difference > 0 ? 'higher' : difference < 0 ? 'lower' : 'unchanged', difference }
}

export function selectAssessmentTrend(records, current) {
  if (!current) return []
  const rows = new Map([[current.id, current]])
  for (const record of records) {
    const attempt = selectComparableAssessment(record)
    if (!attempt || rows.has(attempt.id) || compareAssessmentScores(attempt, current).difference === null) continue
    rows.set(attempt.id, attempt)
  }
  return [...rows.values()].filter(attempt => attempt.result.overallScore !== null)
    .sort((a, b) => Date.parse(a.date) - Date.parse(b.date) || a.id.localeCompare(b.id))
}
