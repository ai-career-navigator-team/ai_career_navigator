import { ArrowLeft, ClipboardCheck, Sparkles } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import SkillOverview from '../components/my-skills/profile/SkillOverview'
import SkillList from '../components/my-skills/profile/SkillList'
import SkillFormModal from '../components/my-skills/profile/SkillFormModal'
import RemoveSkillModal from '../components/my-skills/profile/RemoveSkillModal'
import { createSelfReportedSkill, hasSkillName, updateSkill } from '../components/my-skills/profile/skillModel.js'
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
  const [dialog, setDialog] = useState(null)
  const addButton = useRef(null)
  const returnFocus = useRef(null)
  const selectedSkill = dialog?.id ? skills.find(skill => skill.id === dialog.id) : null

  useLayoutEffect(() => {
    if (dialog || !returnFocus.current) return
    const target = returnFocus.current.isConnected ? returnFocus.current : addButton.current
    target?.focus()
    returnFocus.current = null
  }, [dialog])

  function openDialog(type, trigger, id) {
    returnFocus.current = trigger
    setDialog({ type, id })
  }

  function closeDialog() {
    setDialog(null)
  }

  function saveSkill(fields) {
    if (selectedSkill) {
      setSkills(current => updateSkill(current, selectedSkill.id, fields))
      return
    }

    const skill = createSelfReportedSkill(fields)
    setSkills(current => hasSkillName(current, skill.name) ? current : [...current, skill])
  }

  function removeSkill(id) {
    setSkills(current => current.filter(skill => skill.id !== id))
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
          <SkillList
            skills={skills}
            addButtonRef={addButton}
            onAddSkill={event => openDialog('add', event.currentTarget)}
            onEditSkill={(id, trigger) => openDialog('edit', trigger, id)}
            onRemoveSkill={(id, trigger) => openDialog('remove', trigger, id)}
          />
          {(dialog?.type === 'add' || (dialog?.type === 'edit' && selectedSkill)) && (
            <SkillFormModal skills={skills} skill={selectedSkill} onSave={saveSkill} onDismiss={closeDialog} />
          )}
          {dialog?.type === 'remove' && selectedSkill && (
            <RemoveSkillModal skill={selectedSkill} onRemove={removeSkill} onDismiss={closeDialog} />
          )}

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
