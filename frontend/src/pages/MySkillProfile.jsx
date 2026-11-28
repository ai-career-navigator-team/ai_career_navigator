import { ArrowLeft, ClipboardCheck, Sparkles } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import SkillOverview from '../components/my-skills/profile/SkillOverview'
import SkillList from '../components/my-skills/profile/SkillList'
import AddSkillModal from '../components/my-skills/profile/AddSkillModal'
import { createSelfReportedSkill, hasSkillName } from '../components/my-skills/profile/skillModel.js'
import '../styles/my-skills.css'
import '../styles/my-skill-profile.css'

function SkillProfilePanel({ icon: Icon, title, children }) {
  return (
    <section className="skill-profile__panel skill-profile__feature">
      <span className="skill-profile__icon">
        <Icon size={22} aria-hidden="true" />
      </span>
      <div>
        <h2>{title}</h2>
        <p>{children}</p>
      </div>
    </section>
  )
}

export default function MySkillProfile() {
  /** @type {import('../components/my-skills/profile/skillModel.js').Skill[]} */
  const initialSkills = []
  const [skills, setSkills] = useState(initialSkills)
  const [isAddSkillOpen, setIsAddSkillOpen] = useState(false)
  const addSkillTrigger = useRef(null)

  function openAddSkill(event) {
    addSkillTrigger.current = event.currentTarget
    setIsAddSkillOpen(true)
  }

  function closeAddSkill() {
    setIsAddSkillOpen(false)
    addSkillTrigger.current?.focus()
  }

  function addSkill(fields) {
    const skill = createSelfReportedSkill(fields)
    setSkills(current => hasSkillName(current, skill.name) ? current : [...current, skill])
  }

  return (
    <div className="my-skills">
      <MySkillsNavigation>
        <main className="my-skills__main skill-profile">
          <div className="skill-profile__intro">
            <Link className="skill-profile__back" to="/my-skills">
              <ArrowLeft size={17} aria-hidden="true" />
              Back to My Skills
            </Link>
            <h1>My Skill Profile</h1>
            <p>Discover your strengths and understand your professional abilities.</p>
          </div>

          <SkillOverview skills={skills} />
          <SkillList skills={skills} onAddSkill={openAddSkill} />
          {isAddSkillOpen && <AddSkillModal skills={skills} onAdd={addSkill} onDismiss={closeAddSkill} />}

          <div className="skill-profile__features">
            <SkillProfilePanel icon={ClipboardCheck} title="Skill Assessment">
              Evaluate your professional skills.
            </SkillProfilePanel>
            <SkillProfilePanel icon={Sparkles} title="AI Insights">
              Discover your strengths and areas for improvement.
            </SkillProfilePanel>
          </div>
        </main>
      </MySkillsNavigation>
    </div>
  )
}
