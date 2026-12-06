import { useState } from 'react'
import { Outlet, useMatch, useSearchParams } from 'react-router-dom'
import { useUser } from '../context/UserContext'
import { assessmentSessionRepository } from '../services/assessmentSessionRepository.js'
import { productionAssessmentService } from '../services/assessmentService.js'
import { getSkillWorkspace } from '../services/skillWorkspace.js'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import { assessmentSetupSegment, skillAssessmentPath } from '../components/my-skills/mySkillsSections.js'
import { createAssessmentSessionInitializer, productionAssessmentQuestionSource } from '../components/my-skills/assessment/assessmentSession.js'
import useAssessmentSessionRecords from '../components/my-skills/assessment/useAssessmentSessionRecords'
import { projectSkillAssessments } from '../components/my-skills/profile/skillAssessmentProfile.js'
import useSkillCollection from '../components/my-skills/profile/useSkillCollection'
import '../styles/my-skills.css'
import '../styles/my-skill-profile.css'
import '../styles/skill-assessment.css'

export default function SkillAssessmentLayout() {
  const { profile } = useUser()
  const scope = getSkillWorkspace(profile)
  const setupRoute = useMatch(`${skillAssessmentPath}/${assessmentSetupSegment}`)
  const [params] = useSearchParams()
  const [initialSelection, setInitialSelection] = useState(() => ({
    scope,
    skillId: setupRoute ? params.get('skillId') : null,
  }))
  if (initialSelection && initialSelection.scope !== scope) setInitialSelection(null)

  const initialSkillId = initialSelection?.scope === scope ? initialSelection.skillId : null
  return <AssessmentWorkspace key={scope} scope={scope} profile={profile} initialSkillId={initialSkillId} />
}

function AssessmentWorkspace({ scope, profile, initialSkillId }) {
  const [initializer] = useState(createAssessmentSessionInitializer)
  const questionSource = productionAssessmentQuestionSource
  const { capabilities } = productionAssessmentService.availability
  const collection = useSkillCollection(scope)
  const assessmentRecords = useAssessmentSessionRecords(assessmentSessionRepository, scope)
  const skills = collection.skills && projectSkillAssessments(collection.skills, assessmentRecords.records, scope, {
    loading: assessmentRecords.loading, unavailable: Boolean(assessmentRecords.error),
  })
  const [selection, setSelection] = useState({ skillId: initialSkillId, unavailable: false })
  const { skillId } = selection
  const selectedSkill = skillId?.trim() ? skills?.find(skill => skill.id === skillId) : undefined

  if (collection.skills && skillId !== null && !selectedSkill) {
    setSelection({ skillId: null, unavailable: true })
  }

  function selectSkill(id) {
    setSelection({ skillId: id, unavailable: false })
  }

  async function startAssessment({ skillId, configuration, confirmed, previousRecord }) {
    if (!capabilities.questionGeneration || (previousRecord && !capabilities.retake)) return { status: 'unavailable-source' }
    if (configuration?.difficulty === 'Adaptive' && !capabilities.adaptive) return { status: 'unavailable-adaptive' }
    const result = initializer.initialize({
      profile, scope, skillId, skills: collection.skills, configuration, confirmed, source: questionSource, previousRecord,
    })
    if (!result.session) return result
    try {
      const record = await assessmentSessionRepository.create(scope, result.session)
      return { record }
    } catch (error) {
      return { status: error.code ?? 'unavailable' }
    } finally {
      initializer.release(scope)
    }
  }

  return (
    <div className="my-skills">
      <MySkillsNavigation>
        <main className="my-skills__main skill-profile">
          <Outlet context={{
            scope, ...collection, skills, assessmentRecords, selectedSkill, selectSkill, selectionUnavailable: selection.unavailable,
            questionSource, submissionProvider: null, capabilities, startAssessment,
          }} />
        </main>
      </MySkillsNavigation>
    </div>
  )
}
