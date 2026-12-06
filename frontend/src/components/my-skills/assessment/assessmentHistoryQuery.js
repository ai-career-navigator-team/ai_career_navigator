import { getSkillCategory } from '../profile/skillDefinitions.js'
import { isAssessmentSessionRecord } from '../../../services/assessmentSessionRepository.js'
import { getAssessmentEvaluation } from './assessmentEvaluation.js'
import { getAssessmentProgress } from './assessmentSession.js'

export const historyStatuses = {
  active: 'In Progress', paused: 'Paused', submitting: 'Submitting', 'submission-failed': 'Submission Failed',
  'awaiting-evaluation': 'Awaiting Evaluation', evaluating: 'Evaluating', completed: 'Completed',
  failed: 'Evaluation Failed', unavailable: 'Evaluation Unavailable', invalid: 'Invalid Result',
}

export const emptyHistoryFilters = {
  skill: '', category: '', type: '', status: '', difficulty: '', from: '', to: '',
}

export const historySorts = {
  newest: 'Newest first', oldest: 'Oldest first', highest: 'Highest score', lowest: 'Lowest score',
  'name-asc': 'Skill name A–Z', 'name-desc': 'Skill name Z–A',
}

export function selectAssessmentHistory(records, skills, scope) {
  const byId = new Map()
  const skillsById = new Map(skills.map(skill => [skill.id, skill]))
  for (const record of records) {
    if (!isAssessmentSessionRecord(record, scope) || (byId.get(record.id)?.revision ?? 0) >= record.revision) continue
    byId.set(record.id, record)
  }
  const attempts = [...byId.values()].map(record => {
    const { session, submission } = record
    const submitted = submission?.status === 'submitted'
    const evaluation = submitted ? getAssessmentEvaluation(record) : null
    const skill = skillsById.get(record.skillId)
    const status = evaluation?.status ?? (submission?.status === 'failed' ? 'submission-failed' : submission?.status ?? session.status)
    return {
      record, skill, status, submitted, category: getSkillCategory(skill?.category),
      date: submitted ? submission.snapshot.submittedAt : session.startedAt,
      score: evaluation?.result?.overallScore ?? null,
      proficiency: evaluation?.result?.assessedProficiency ?? null,
      progress: getAssessmentProgress(session),
    }
  })
  return {
    attempts,
    statistics: {
      total: attempts.length,
      completed: attempts.filter(attempt => attempt.status === 'completed').length,
      inProgress: attempts.filter(attempt => !attempt.submitted).length,
      awaiting: attempts.filter(attempt => ['awaiting-evaluation', 'evaluating'].includes(attempt.status)).length,
    },
  }
}

const normalize = value => value.trim().toLocaleLowerCase()
const localDay = value => {
  const date = new Date(value)
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
}
const skillName = attempt => attempt.skill?.name ?? ''
const newest = (a, b) => Date.parse(b.date) - Date.parse(a.date)
const byName = (a, b) => {
  const left = skillName(a)
  const right = skillName(b)
  return left.localeCompare(right, undefined, { sensitivity: 'base' })
}
function byScore(a, b, direction) {
  if (a.score === null || b.score === null) return Number(a.score === null) - Number(b.score === null)
  return direction * (a.score - b.score)
}
const comparators = {
  newest, oldest: (a, b) => newest(b, a), highest: (a, b) => byScore(a, b, -1), lowest: (a, b) => byScore(a, b, 1),
  'name-asc': byName, 'name-desc': (a, b) => byName(b, a),
}

export function queryAssessmentHistory(attempts, search, filters, sort) {
  const term = normalize(search)
  const invalidDateRange = Boolean(filters.from && filters.to && filters.from > filters.to)
  const compare = Object.hasOwn(comparators, sort) ? comparators[sort] : newest
  const matches = attempts.filter(attempt => {
    const { configuration } = attempt.record.session
    const day = localDay(attempt.date)
    return (!term || normalize(skillName(attempt)).includes(term)) &&
      (!filters.skill || filters.skill === attempt.record.skillId) &&
      (!filters.category || filters.category === attempt.category?.id) &&
      (!filters.type || filters.type === configuration.type) &&
      (!filters.status || filters.status === attempt.status) &&
      (!filters.difficulty || filters.difficulty === configuration.difficulty) &&
      (invalidDateRange || ((!filters.from || day >= filters.from) && (!filters.to || day <= filters.to)))
  })
  return {
    invalidDateRange,
    matches: matches.sort((a, b) => compare(a, b) || newest(a, b) || a.record.id.localeCompare(b.record.id)),
  }
}
