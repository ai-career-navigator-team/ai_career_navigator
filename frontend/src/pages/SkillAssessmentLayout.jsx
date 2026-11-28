import { useState } from 'react'
import { Outlet, useMatch, useSearchParams } from 'react-router-dom'
import { useUser } from '../context/UserContext'
import { getSkillWorkspace } from '../services/skillWorkspace.js'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import { assessmentSetupSegment, skillAssessmentPath } from '../components/my-skills/mySkillsSections.js'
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
  return <AssessmentWorkspace key={scope} scope={scope} initialSkillId={initialSkillId} />
}

function AssessmentWorkspace({ scope, initialSkillId }) {
  const collection = useSkillCollection(scope, { observeChanges: true })
  const [selection, setSelection] = useState({ skillId: initialSkillId, unavailable: false })
  const { skillId } = selection
  const selectedSkill = skillId?.trim() ? collection.skills?.find(skill => skill.id === skillId) : undefined

  if (collection.skills && skillId !== null && !selectedSkill) {
    setSelection({ skillId: null, unavailable: true })
  }

  function selectSkill(id) {
    setSelection({ skillId: id, unavailable: false })
  }

  return (
    <div className="my-skills">
      <MySkillsNavigation>
        <main className="my-skills__main skill-profile">
          <Outlet context={{ scope, ...collection, selectedSkill, selectSkill, selectionUnavailable: selection.unavailable }} />
        </main>
      </MySkillsNavigation>
    </div>
  )
}
