import { useState } from 'react'
import { assessmentDraftRepository } from '../../../services/assessmentDraftRepository.js'
import { createAssessmentConfiguration, DEFAULT_ASSESSMENT_PREFERENCES } from './assessmentConfiguration.js'

function readDraft(scope, skillId) {
  try {
    const configuration = assessmentDraftRepository.read(scope, skillId)
    if (configuration) return { configuration, failure: null }
    return { configuration: createAssessmentConfiguration(skillId, DEFAULT_ASSESSMENT_PREFERENCES), failure: null }
  } catch {
    return { configuration: createAssessmentConfiguration(skillId, DEFAULT_ASSESSMENT_PREFERENCES), failure: 'read' }
  }
}

export default function useAssessmentDraft(scope, skillId) {
  const [{ configuration, failure }, setDraft] = useState(() => readDraft(scope, skillId))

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
    else setDraft(readDraft(scope, skillId))
  }

  return { configuration, failure, update, retry }
}
