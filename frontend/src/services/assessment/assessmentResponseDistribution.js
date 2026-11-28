import { isValidAnswer } from './assessmentAnswers'
import { dimensions, previewAssessmentVersion } from './assessmentData'

export const assessmentResponseLabels = {
  agree: 'Agree',
  neutral: 'Neutral',
  disagree: 'Disagree',
  stronglyAgree: 'Strongly Agree',
  stronglyDisagree: 'Strongly Disagree'
}

const categories = Object.keys(assessmentResponseLabels)

// The preview question set assigns these IDs independently of labels and display order.
const previewQuestions = new Set(dimensions.map(dimension => `preview-${dimension}-1`))
const previewScale = new Map([
  ['option-1', 'stronglyDisagree'],
  ['option-2', 'disagree'],
  ['option-3', 'neutral'],
  ['option-4', 'agree'],
  ['option-5', 'stronglyAgree']
])

export function getAssessmentResponseDistribution(session, answers) {
  const questions = session.questions.filter(question => question.type === 'likert-5')
  const scale = session.questionSetVersion === previewAssessmentVersion ? previewScale : null
  const counts = Object.fromEntries(categories.map(category => [category, 0]))
  let answeredLikertQuestions = 0

  for (const question of questions) {
    const answer = answers.get(question.id)
    if (!scale || !previewQuestions.has(question.id) || question.constructId !== question.id ||
      !Array.isArray(question.options) || question.options.length !== scale.size ||
      new Set(Array.from(question.options, option => option?.id)).size !== scale.size ||
      !Array.from(question.options).every(option => scale.has(option?.id)) ||
      !isValidAnswer(question, answer) || answer.length !== 1) continue

    counts[scale.get(answer[0])]++
    answeredLikertQuestions++
  }

  const available = answeredLikertQuestions > 0
  return {
    totalQuestions: session.questions.length,
    totalLikertQuestions: questions.length,
    answeredLikertQuestions,
    available,
    categories: categories.map(category => {
      const count = counts[category]
      const percentage = available ? count / answeredLikertQuestions * 100 : null
      return { category, count, percentage, displayPercentage: available ? Math.round(percentage) : null }
    })
  }
}
