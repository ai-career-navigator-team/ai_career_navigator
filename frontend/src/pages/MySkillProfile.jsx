import { ArrowLeft, ArrowRight, ClipboardCheck } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useSession } from '../session/session'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import { skillAssessmentSegment } from '../components/my-skills/mySkillsSections.js'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'
import SkillsInsights from '../components/my-skills/SkillComparison'
import { useLocale } from '../lib/locale'
import SkillOverview from '../components/my-skills/profile/SkillOverview'
import SkillList from '../components/my-skills/profile/SkillList'
import SkillFormModal from '../components/my-skills/profile/SkillFormModal'
import RemoveSkillModal from '../components/my-skills/profile/RemoveSkillModal'
import useSkillCollection from '../components/my-skills/profile/useSkillCollection'
import '../styles/my-skills.css'
import '../styles/my-skill-profile.css'

export default function MySkillProfile() {
  const { user } = useSession()
  const scope = String(user.id)
  return <SkillWorkspace key={scope} scope={scope}  />
}

function SkillWorkspace({ scope }) {
  const { t } = useLocale()
  const { hash } = useLocation()
  useLayoutEffect(() => {
    if (hash === '#skill-comparison') document.getElementById('skill-comparison')?.scrollIntoView()
  }, [hash])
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
              {t('Back to My Skills', '返回我的技能')}
            </Link>
            <h1>{t('My Skill Profile', '我的技能档案')}</h1>
            <p>{t('Discover your strengths and understand your professional abilities.', '了解你的优势与专业能力。')}</p>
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
            <SkillCollectionStatus error={error} retry={retry} />
          )}
          {(dialog?.type === 'add' || (dialog?.type === 'edit' && selectedSkill)) && (
            <SkillFormModal skills={skills} skill={selectedSkill} onSave={fields => save(fields, selectedSkill)} onDismiss={closeDialog} />
          )}
          {dialog?.type === 'remove' && selectedSkill && (
            <RemoveSkillModal skill={selectedSkill} onRemove={remove} onDismiss={closeDialog} />
          )}

          <div className="skill-profile__features">
            <Link className="skill-profile__panel skill-profile__feature skill-profile__assessment-link" to={skillAssessmentSegment}>
              <span className="skill-profile__icon"><ClipboardCheck size={22} aria-hidden="true" /></span>
              <div>
                <h2>{t('Skill Assessment','技能评估')}</h2>
                <p>{t('Evaluate your professional skills.','评估你的专业技能。')}</p>
              </div>
              <ArrowRight size={18} aria-hidden="true" />
            </Link>
            <SkillsInsights skills={skills} />
          </div>
        </main>
      </MySkillsNavigation>
    </div>
  )
}
