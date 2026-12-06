import { isAssessmentSessionRecord, isPreviewAssessmentSession } from '../../../services/assessmentSessionRepository.js'
import { getAssessmentEvaluation } from '../assessment/assessmentEvaluation.js'

function isLater(candidate, current, date) {
  if (!current) return true
  const difference = Date.parse(date(candidate)) - Date.parse(date(current))
  return difference > 0 || (difference === 0 && candidate.id > current.id)
}

// Join the current collection with scoped assessment records for display only.
export function projectSkillAssessments(skills, records, scope, { preview = false, loading = false, unavailable = false } = {}) {
  const activeIds = new Set(skills.map(skill => skill.id))
  const bySkill = new Map()
  for (const record of records) {
    if (!activeIds.has(record?.skillId) || !isAssessmentSessionRecord(record, scope) ||
        preview !== isPreviewAssessmentSession(record.session)) continue

    const state = bySkill.get(record.skillId) ?? {}
    const evaluation = record.submission?.status === 'submitted' ? getAssessmentEvaluation(record) : null
    if (isLater(record, state.latest, item => item.session.startedAt)) {
      state.latest = record
      state.status = evaluation?.status ?? (record.submission?.status === 'submitting' ? 'active' : record.session.status)
    }
    if (!evaluation && isLater(record, state.unfinished, item => item.session.startedAt)) {
      state.unfinished = record
    }
    if (evaluation && isLater(record, state.submitted, item => item.submission.snapshot.submittedAt)) {
      state.submitted = record
    }
    if (evaluation?.result && isLater(evaluation.result, state.result, item => item.evaluatedAt)) {
      state.result = evaluation.result
    }
    bySkill.set(record.skillId, state)
  }

  return skills.map(skill => {
    const { result, status, submitted, unfinished } = bySkill.get(skill.id) ?? {}
    return {
      ...skill,
      assessment: result ? { status: 'completed', proficiency: result.assessedProficiency } : null,
      assessmentActivity: {
        status: loading ? 'loading' : unavailable ? 'unavailable' : status ?? 'not-assessed',
        evaluationDate: result?.evaluatedAt,
        resultId: result?.sessionId,
        submissionId: submitted?.id,
        unfinished,
      },
    }
  })
}

export const skillAssessmentLabels = {
  loading: 'Loading assessment status…',
  'not-assessed': 'Not Assessed',
  active: 'In Progress',
  paused: 'Paused',
  'awaiting-evaluation': 'Awaiting Evaluation',
  evaluating: 'Awaiting Evaluation',
  completed: 'Evaluation Completed',
  failed: 'Evaluation Failed',
  unavailable: 'Evaluation Unavailable',
  invalid: 'Evaluation Unavailable',
}
