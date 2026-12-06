export const ASSESSMENT_QUESTION_VERSION = 1

export const ASSESSMENT_QUESTION_KINDS = Object.freeze({
  'single-choice': 'Single Choice',
  'multiple-choice': 'Multiple Choice',
  written: 'Written Answer',
  practical: 'Practical Exercise',
  scenario: 'Scenario-Based',
})

const choiceKinds = ['single-choice', 'multiple-choice']
const compatibility = {
  knowledge: [...choiceKinds, 'written'],
  practical: ['practical', 'written'],
  scenario: ['scenario'],
  mixed: Object.keys(ASSESSMENT_QUESTION_KINDS),
}

export function getAssessmentQuestionKinds(assessmentType) {
  return Object.hasOwn(compatibility, assessmentType) ? [...compatibility[assessmentType]] : []
}

const isText = value => typeof value === 'string' && Boolean(value.trim())
const isTextList = value => Array.isArray(value) && value.length > 0 && Array.from(value).every(isText)

export function validateAssessmentQuestion(definition, reference, assessmentType) {
  const question = definition ?? {}
  const { version, id, kind, prompt, instructions, options, constraints, scenario, exercise } = question
  if (version !== ASSESSMENT_QUESTION_VERSION || id !== reference || !isText(id) || !isText(prompt) ||
      !Object.hasOwn(compatibility, assessmentType) || !compatibility[assessmentType].includes(kind) ||
      (instructions !== undefined && !isText(instructions))) return null

  // Copy only the fields delivered to the assessment interface.
  const validated = { version, id, kind, prompt }
  if (instructions !== undefined) validated.instructions = instructions

  if (choiceKinds.includes(kind)) {
    if (!Array.isArray(options) || options.length < 2 || constraints !== undefined ||
        !Array.from(options).every(option => isText(option?.id) && isText(option.label)) ||
        new Set(options.map(option => option.id)).size !== options.length) return null
    validated.options = Object.freeze(options.map(({ id, label }) => Object.freeze({ id, label })))
  } else {
    if (options !== undefined) return null
    if (constraints !== undefined) {
      if (!constraints || typeof constraints !== 'object' || Array.isArray(constraints)) return null
      const keys = Object.keys(constraints)
      if (keys.some(key => !['maxWords', 'maxCharacters'].includes(key) ||
          !Number.isSafeInteger(constraints[key]) || constraints[key] < 1)) return null
      validated.constraints = Object.freeze({ ...constraints })
    }
  }

  if (kind === 'scenario') {
    if (!isText(scenario?.description) || !isText(scenario.context)) return null
    validated.scenario = Object.freeze({ description: scenario.description, context: scenario.context })
  } else if (scenario !== undefined) return null

  if (kind === 'practical') {
    if (!isTextList(exercise?.requirements) || !isTextList(exercise.deliverables) ||
        (exercise.examples !== undefined && (!Array.isArray(exercise.examples) || !Array.from(exercise.examples).every(isText))) ||
        (exercise.preserveFormatting !== undefined && typeof exercise.preserveFormatting !== 'boolean')) return null
    validated.exercise = Object.freeze({
      requirements: Object.freeze([...exercise.requirements]),
      deliverables: Object.freeze([...exercise.deliverables]),
      examples: Object.freeze([...(exercise.examples ?? [])]),
      preserveFormatting: exercise.preserveFormatting ?? false,
    })
  } else if (exercise !== undefined) return null

  return Object.freeze(validated)
}

export function measureAssessmentResponse(response) {
  return {
    words: response.trim().split(/\s+/u).filter(Boolean).length,
    characters: Array.from(response).length,
  }
}

export function getAssessmentAnswerError(question, value) {
  const includesOption = id => question.options.some(option => option.id === id)
  if (question.kind === 'single-choice') {
    return value === null || includesOption(value) ? null : 'Choose an option from this question.'
  }
  if (question.kind === 'multiple-choice') {
    return Array.isArray(value) && Array.from(value).every(includesOption) && new Set(value).size === value.length
      ? null
      : 'Choose distinct options from this question.'
  }
  if (typeof value !== 'string') return 'Enter a text response.'

  const { words, characters } = measureAssessmentResponse(value)
  const { maxWords, maxCharacters } = question.constraints ?? {}
  if (maxWords !== undefined && words > maxWords) return `Use at most ${maxWords} words.`
  if (maxCharacters !== undefined && characters > maxCharacters) return `Use at most ${maxCharacters} characters.`
  return null
}

export function assessmentAnswerField(kind) {
  if (kind === 'single-choice') return 'selectedOptionId'
  if (kind === 'multiple-choice') return 'selectedOptionIds'
  return 'response'
}

export function isEmptyAssessmentAnswer(kind, value) {
  if (kind === 'single-choice') return value === null
  if (kind === 'multiple-choice') return value.length === 0
  return !value.trim()
}
