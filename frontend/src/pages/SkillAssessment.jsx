import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useUser } from '../context/UserContext'
import { getSkillWorkspace } from '../services/skillWorkspace.js'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import { skillProfilePath } from '../components/my-skills/mySkillsSections.js'
import AssessmentHistory from '../components/my-skills/assessment/AssessmentHistory'
import AssessmentOverview from '../components/my-skills/assessment/AssessmentOverview'
import AssessmentStart from '../components/my-skills/assessment/AssessmentStart'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'
import useSkillCollection from '../components/my-skills/profile/useSkillCollection'
import '../styles/my-skills.css'
import '../styles/my-skill-profile.css'
import '../styles/skill-assessment.css'

export default function SkillAssessment() {
  const { profile } = useUser()
  const scope = getSkillWorkspace(profile)
  return <AssessmentWorkspace key={scope} scope={scope} />
}

function AssessmentWorkspace({ scope }) {
  const { skills, error, retry } = useSkillCollection(scope, { observeChanges: true })

  return (
    <div className="my-skills">
      <MySkillsNavigation>
        <main className="my-skills__main skill-profile">
          <div className="skill-profile__intro">
            <Link className="skill-profile__back" to={skillProfilePath}>
              <ArrowLeft size={17} aria-hidden="true" />
              Back to My Skill Profile
            </Link>
            <h1>Skill Assessment</h1>
            <p>Evaluate your skills and understand your proficiency.</p>
          </div>

          {skills
            ? <AssessmentOverview skills={skills} />
            : <SkillCollectionStatus error={error} retry={retry} />}
          <AssessmentStart skills={skills} />
          <AssessmentHistory />
        </main>
      </MySkillsNavigation>
    </div>
  )
}
