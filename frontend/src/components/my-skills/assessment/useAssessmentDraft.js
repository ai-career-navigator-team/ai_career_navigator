import { useState } from 'react'
import { assessmentDraftRepository } from '../../../services/assessmentDraftRepository.js'
import { createAssessmentConfiguration, DEFAULT_ASSESSMENT_PREFERENCES } from './assessmentConfiguration.js'

function readDraft(scope, skillId, preferences) {
  const fallback = createAssessmentConfiguration(skillId, { ...DEFAULT_ASSESSMENT_PREFERENCES, ...preferences })
  try {
    const configuration = assessmentDraftRepository.read(scope, skillId)
    if (configuration) return { configuration, failure: null }
    return { configuration: fallback, failure: null }
  } catch {
    return { configuration: fallback, failure: 'read' }
  }
}

export default function useAssessmentDraft(scope, skillId, preferences) {
  const [{ configuration, failure }, setDraft] = useState(() => readDraft(scope, skillId, preferences))

  function save(next) {
    try {
      assessmentDraftRepository.write(scope, next)
      setDraft({ configuration: next, failure: null })
    } catch {
      setDraft({ configuration: next, failure: 'write' })
    }
  }

  function update(changes) {
    const next = createAssessmentConfiguration(skillId, { ...configuration, ...changes })
    if (next) save(next)
  }

  function retry() {
    if (failure === 'write') save(configuration)
    else setDraft(readDraft(scope, skillId, preferences))
  }

  return { configuration, failure, update, retry }
}
