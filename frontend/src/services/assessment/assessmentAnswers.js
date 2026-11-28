import { defaultMaxResponseLength, questionInputTypes } from './assessmentData'

export function isValidAnswer(question, answer) {
  if (question?.type === 'open_ended') {
    return typeof answer === 'string' && answer.length <= (question.maxResponseLength ?? defaultMaxResponseLength)
  }

  const inputType = questionInputTypes.get(question?.type)

  return Boolean(inputType && Array.isArray(answer) &&
    (inputType !== 'radio' || answer.length <= 1) &&
    new Set(answer).size === answer.length &&
    Array.from(answer).every(id => question.options.some(option => option.id === id)))
}

// The Map holds option ID arrays for choice questions and plain strings for written responses.
export function updateAssessmentAnswer(session, answers, questionId, answer) {
  const question = session.questions.find(item => item.id === questionId)
  if (!isValidAnswer(question, answer)) return answers

  const next = new Map(answers)
  if (answer.length) next.set(questionId, Array.isArray(answer) ? [...answer] : answer)
  else next.delete(questionId)
  return next
}

function hasResponse(answer) {
  return typeof answer === 'string' ? answer.trim().length > 0 : answer.length > 0
}

export function validateAssessmentAnswers(session, answers) {
  const unansweredRequired = []
  const unansweredOptional = []
  const invalidAnswers = []

  session.questions.forEach((question, index) => {
    const answer = answers.get(question.id)
    if (answers.has(question.id) && !isValidAnswer(question, answer)) {
      invalidAnswers.push(index)
    } else if (!answers.has(question.id) || !hasResponse(answer)) {
      const unanswered = question.required ? unansweredRequired : unansweredOptional
      unanswered.push(index)
    }
  })
  const knownIds = new Set(session.questions.map(question => question.id))
  const hasUnknownAnswers = Array.from(answers.keys()).some(id => !knownIds.has(id))
  const firstIssue = Math.min(unansweredRequired[0] ?? Infinity, invalidAnswers[0] ?? Infinity)

  return {
    unansweredRequired,
    unansweredOptional,
    invalidAnswers,
    hasUnknownAnswers,
    firstQuestionToReview: Number.isFinite(firstIssue) ? firstIssue : null,
    ready: !hasUnknownAnswers && !Number.isFinite(firstIssue)
  }
}

export function getAssessmentProgress(session, answers) {
  const totalQuestions = session.questions.length
  const answeredQuestions = session.questions.filter(question => {
    const answer = answers.get(question.id)
    return isValidAnswer(question, answer) && hasResponse(answer)
  }).length

  return {
    totalQuestions,
    answeredQuestions,
    unansweredQuestions: totalQuestions - answeredQuestions,
    percentage: Math.round(answeredQuestions / totalQuestions * 100)
  }
}
