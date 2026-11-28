import { restoreAssessmentConfiguration } from '../components/my-skills/assessment/assessmentConfiguration.js'

function draftKey(scope, skillId) {
  return `ai-career-skills:assessment-draft:${JSON.stringify([scope, skillId])}`
}

export const assessmentDraftRepository = {
  read(scope, skillId) {
    const stored = localStorage.getItem(draftKey(scope, skillId))
    if (stored === null) return null

    try {
      return restoreAssessmentConfiguration(skillId, JSON.parse(stored))
    } catch (error) {
      if (error instanceof SyntaxError) return null
      throw error
    }
  },

  write(scope, configuration) {
    const valid = restoreAssessmentConfiguration(configuration?.skillId, configuration)
    if (!valid) throw new TypeError('Invalid assessment configuration')
    localStorage.setItem(draftKey(scope, valid.skillId), JSON.stringify(valid))
  },
}
