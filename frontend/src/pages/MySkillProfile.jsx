import { ArrowLeft, ClipboardCheck } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useUser } from '../context/UserContext'
import { getSkillWorkspace } from '../services/skillWorkspace.js'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import AIInsights from '../components/my-skills/profile/AIInsights'
import SkillOverview from '../components/my-skills/profile/SkillOverview'
import SkillList from '../components/my-skills/profile/SkillList'
import SkillFormModal from '../components/my-skills/profile/SkillFormModal'
import RemoveSkillModal from '../components/my-skills/profile/RemoveSkillModal'
import useSkillCollection from '../components/my-skills/profile/useSkillCollection'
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
  const { profile } = useUser()
  const scope = getSkillWorkspace(profile)
  return <SkillWorkspace key={scope} scope={scope} careerGoal={profile?.careerGoal} />
}

function SkillWorkspace({ scope, careerGoal }) {
  const { skills, error, retry, save, remove } = useSkillCollection(scope)
  const [dialog, setDialog] = useState(null)
  const addButton = useRef(null)
  const returnFocus = useRef(null)
  const selectedSkill = dialog?.id ? skills?.find(skill => skill.id === dialog.id) : null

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

          {skills ? (
            <>
              <SkillOverview skills={skills} />
              <SkillList
                skills={skills}
                addButtonRef={addButton}
                onAddSkill={event => openDialog('add', event.currentTarget)}
                onEditSkill={(id, trigger) => openDialog('edit', trigger, id)}
                onRemoveSkill={(id, trigger) => openDialog('remove', trigger, id)}
              />
            </>
          ) : (
            <div className="skill-profile__panel skill-profile__storage">
              {error ? (
                <>
                  <p role="alert">
                    {error.code === 'unavailable'
                      ? 'Local skill storage is unavailable. Check browser storage and try again.'
                      : 'Saved skills could not be loaded. Try again to retrieve them.'}
                  </p>
                  <button type="button" onClick={retry}>Retry</button>
                </>
              ) : <p role="status">Loading saved skills…</p>}
            </div>
          )}
          {(dialog?.type === 'add' || (dialog?.type === 'edit' && selectedSkill)) && (
            <SkillFormModal skills={skills} skill={selectedSkill} onSave={fields => save(fields, selectedSkill)} onDismiss={closeDialog} />
          )}
          {dialog?.type === 'remove' && selectedSkill && (
            <RemoveSkillModal skill={selectedSkill} onRemove={remove} onDismiss={closeDialog} />
          )}

          <div className="skill-profile__features">
            <SkillProfilePanel icon={ClipboardCheck} title="Skill Assessment">
              Evaluate your professional skills.
            </SkillProfilePanel>
            <AIInsights scope={scope} skills={skills} careerGoal={careerGoal} storageError={error} />
          </div>
        </main>
      </MySkillsNavigation>
    </div>
  )
}
