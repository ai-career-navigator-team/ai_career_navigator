import { dimensions, previewAssessmentVersion, questionsPerDimension, totalQuestionCount } from './assessmentData'

const previewTypes = [
  {
    type: 'likert-5',
    statement: 'I enjoy solving complex problems and finding creative solutions.',
    options: ['Strongly disagree', 'Disagree', 'Neutral', 'Agree', 'Strongly agree']
  },
  {
    type: 'single-choice',
    statement: 'Which activity would you choose to preview?',
    options: ['Review an example', 'Try a demonstration']
  },
  {
    type: 'multiple-choice',
    statement: 'Which preview activities would you try?',
    instructions: 'Choose one or more options.',
    options: ['Read a guide', 'Watch a demo', 'Explore a sample']
  },
  {
    type: 'situational',
    statement: 'Imagine you are trying an unfamiliar task. What would you do first?',
    options: ['Read the instructions', 'Ask for an example', 'Try a small step']
  }
]

const previews = new Map()

const writtenPreviews = {
  'career-interests': {
    type: 'open_ended',
    statement: 'Describe an activity you would like to explore and what interests you about it.'
  },
  'work-values': {
    type: 'open_ended',
    statement: 'What would make a workday feel worthwhile to you?',
    instructions: 'Describe what matters to you in your own words.',
    maxResponseLength: 1000
  }
}

export function createPreviewAssessment(id, createdAt) {
  const questions = dimensions.flatMap(dimension =>
    Array.from({ length: questionsPerDimension }, (_, index) => {
      const fields = {
        id: `preview-${dimension}-${index + 1}`,
        dimension,
        constructId: `preview-${dimension}-${index + 1}`,
        required: true
      }
      const writtenPreview = index === questionsPerDimension - 1 && writtenPreviews[dimension]
      if (writtenPreview) return { ...fields, ...writtenPreview }

      const { options, ...preview } = previewTypes[index]
      return {
        ...fields,
        ...preview,
        options: options.map((label, optionIndex) => ({ id: `option-${optionIndex + 1}`, label }))
      }
    })
  )

  return {
    id,
    schemaVersion: previewAssessmentVersion,
    frameworkVersion: previewAssessmentVersion,
    questionSetVersion: previewAssessmentVersion,
    createdAt,
    totalQuestionCount,
    questions
  }
}

export async function requestAssessment() {
  await new Promise(resolve => setTimeout(resolve, 350))
  const id = globalThis.crypto.randomUUID()
  previews.set(id, createPreviewAssessment(id, new Date().toISOString()))
  return id
}

export async function getAssessment(id) {
  const session = previews.get(id)
  previews.delete(id)
  return session
}
