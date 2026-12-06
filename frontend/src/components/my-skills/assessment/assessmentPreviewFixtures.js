import { getSkillWorkspace } from '../../../services/skillWorkspace.js'
import { ASSESSMENT_QUESTION_COUNTS, createAssessmentConfiguration } from './assessmentConfiguration.js'
import { ASSESSMENT_QUESTION_VERSION } from './assessmentQuestionModel.js'

export const previewProfile = Object.freeze({ id: 'assessment-session-fixture', workspaceId: 'development-preview' })
export const previewScope = getSkillWorkspace(previewProfile)
export function getPreviewAssessmentProfile(activeScope) {
  return { ...previewProfile, workspaceId: activeScope }
}
export const previewSkill = Object.freeze({ id: 'fixture-project-planning', name: 'Project Planning', category: 'management', proficiency: 'Elementary' })
export const previewSkills = Object.freeze([previewSkill])
export function createPreviewConfiguration(questionCount) {
  return Object.freeze(createAssessmentConfiguration(
    previewSkill.id,
    { type: 'mixed', difficulty: 'Intermediate', questionCount },
    '2026-01-01T00:00:00.000Z',
  ))
}

export const previewConfiguration = createPreviewConfiguration(5)

const questions = [
  {
    id: 'fixture-1',
    kind: 'single-choice',
    prompt: 'Which planning document should identify key deliverables and their target dates?',
    options: [
      { id: 'risk-register', label: 'Risk register' },
      { id: 'milestone-plan', label: 'Milestone plan' },
      { id: 'meeting-minutes', label: 'Meeting minutes' },
    ],
  },
  {
    id: 'fixture-2',
    kind: 'multiple-choice',
    prompt: 'What information would help a team identify scheduling risks before work begins?',
    instructions: 'Select all options you would consider.',
    options: [
      { id: 'dependencies', label: 'Dependencies between work items' },
      { id: 'availability', label: 'Team availability during the project' },
      { id: 'approvals', label: 'Lead times for external approvals' },
      { id: 'branding', label: 'Color palette for status slides' },
    ],
  },
  {
    id: 'fixture-3',
    kind: 'written',
    prompt: 'Explain how you would identify dependencies between two teams.',
    constraints: { maxWords: 60, maxCharacters: 400 },
  },
  {
    id: 'fixture-4',
    kind: 'practical',
    prompt: 'Draft a milestone plan for a four-week project.',
    exercise: {
      requirements: ['Include two review dates.', 'Show at least one dependency between tasks.'],
      examples: ['Use a table, indented outline, or plain-text schedule.'],
      deliverables: ['Provide a plan covering all four weeks and identify who owns each review.'],
      preserveFormatting: true,
    },
    constraints: { maxCharacters: 1200 },
  },
  {
    id: 'fixture-5',
    kind: 'scenario',
    scenario: {
      description: 'You coordinate a rollout involving a product team and a support team.',
      context: 'A critical review moves back by one week. Support training depends on the approved material, and the launch date is fixed.',
    },
    prompt: 'How would you revisit the schedule and communicate the change?',
    constraints: { maxWords: 100, maxCharacters: 650 },
  },
].map(question => ({ version: ASSESSMENT_QUESTION_VERSION, ...question }))

const fixtures = Array.from({ length: Math.max(...ASSESSMENT_QUESTION_COUNTS) }, (_, index) => ({
  ...questions[index % questions.length],
  id: `fixture-${index + 1}`,
}))

export const previewSource = Object.freeze({
  id: 'development-fixture',
  version: 1,
  getQuestionRefs: ({ questionCount } = previewConfiguration) => fixtures.slice(0, questionCount).map(question => question.id),
  getQuestion: reference => fixtures.find(question => question.id === reference),
})

export const malformedPreviewSource = Object.freeze({
  ...previewSource,
  getQuestion(reference) {
    const question = previewSource.getQuestion(reference)
    return reference === 'fixture-1' ? { ...question, options: [question.options[0], question.options[0]] } : question
  },
})

// Rotate the deterministic pool, retaining only formats supported by the
// requested configuration. Repeated questions remain possible.
export function createPreviewRetakeSource() {
  const supported = {
    knowledge: ['single-choice', 'multiple-choice', 'written'],
    practical: ['written', 'practical'],
    scenario: ['scenario'],
    mixed: ['single-choice', 'multiple-choice', 'written', 'practical', 'scenario'],
  }
  return {
    ...previewSource,
    getQuestionRefs(configuration, { previousQuestionRefs = [] } = {}) {
      const previous = new Set(previousQuestionRefs)
      const allowed = fixtures.filter(question => supported[configuration.type].includes(question.kind))
      const ordered = [...allowed.filter(question => !previous.has(question.id)), ...allowed.filter(question => previous.has(question.id))]
      return Array.from({ length: configuration.questionCount }, (_, index) => {
        const question = ordered[index % ordered.length]
        return index < ordered.length ? question.id : `retake-${index}-${question.id}`
      })
    },
    getQuestion(reference) {
      const original = previewSource.getQuestion(reference.replace(/^retake-\d+-/, ''))
      return original && { ...original, id: reference }
    },
  }
}
