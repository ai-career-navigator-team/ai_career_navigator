import { useEffect, useState } from 'react'
import { assessmentDraftRepository } from '../../../services/assessmentDraftRepository.js'
import { createAssessmentConfiguration, DEFAULT_ASSESSMENT_PREFERENCES } from './assessmentConfiguration.js'

function readDraft(scope, skillId, fallback) {
  try {
    const configuration = assessmentDraftRepository.read(scope, skillId)
    if (configuration) return { configuration, failure: null }
    return { configuration: (fallback ?? createAssessmentConfiguration(skillId, DEFAULT_ASSESSMENT_PREFERENCES)), failure: null }
  } catch {
    return { configuration: (fallback ?? createAssessmentConfiguration(skillId, DEFAULT_ASSESSMENT_PREFERENCES)), failure: 'read' }
  }
}

export default function useAssessmentDraft(scope, skillId, { observeChanges = false, fallback } = {}) {
  const [{ configuration, failure }, setDraft] = useState(() => readDraft(scope, skillId, fallback))

  useEffect(() => {
    if (!observeChanges) return
    return assessmentDraftRepository.subscribe(scope, skillId, () => setDraft(readDraft(scope, skillId, fallback)))
  }, [observeChanges, scope, skillId, fallback])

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
    else setDraft(readDraft(scope, skillId, fallback))
  }

  return { configuration, failure, update, retry }
}
