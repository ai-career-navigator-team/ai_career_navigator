import { ArrowLeft, ArrowRight, ClipboardCheck } from 'lucide-react'
import { useLayoutEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useUser } from '../context/UserContext'
import { getSkillWorkspace } from '../services/skillWorkspace.js'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import {
  assessmentHistorySegment, assessmentPreviewSegment, assessmentResultsPath, assessmentRetakePath, assessmentSessionSegment,
  assessmentSetupSegment, skillAssessmentPath, skillProfilePath,
} from '../components/my-skills/mySkillsSections.js'
import { assessmentSessionRepository, previewSessionRepository } from '../services/assessmentSessionRepository.js'
import { historyPreviewSkills, seedProfileAssessmentPreview } from '../components/my-skills/assessment/assessmentHistoryFixtures.js'
import { getPreviewAssessmentProfile, previewSkills, previewSource } from '../components/my-skills/assessment/assessmentPreviewFixtures.js'
import { productionAssessmentQuestionSource, supportsSavedAssessment } from '../components/my-skills/assessment/assessmentSession.js'
import useAssessmentRecordActions from '../components/my-skills/assessment/useAssessmentRecordActions'
import useAssessmentSessionRecords from '../components/my-skills/assessment/useAssessmentSessionRecords'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'
import AIInsights from '../components/my-skills/profile/AIInsights'
import SkillOverview from '../components/my-skills/profile/SkillOverview'
import SkillList from '../components/my-skills/profile/SkillList'
import SkillFormModal from '../components/my-skills/profile/SkillFormModal'
import RemoveSkillModal from '../components/my-skills/profile/RemoveSkillModal'
import useSkillCollection from '../components/my-skills/profile/useSkillCollection'
import { projectSkillAssessments } from '../components/my-skills/profile/skillAssessmentProfile.js'
import '../styles/my-skills.css'
import '../styles/my-skill-profile.css'

export default function MySkillProfile() {
  const { profile } = useUser()
  const scope = getSkillWorkspace(profile)
  const [params] = useSearchParams()
  const scenario = params.get('preview')
  const preview = ['1', 'other-profile', 'other-workspace'].includes(scenario)
  return (
    <div className="my-skills">
      <MySkillsNavigation>
        <main className="my-skills__main skill-profile">
          <div className="skill-profile__intro">
            <Link className="skill-profile__back" to={preview ? skillProfilePath : '/my-skills'}>
              <ArrowLeft size={17} aria-hidden="true" />
              {preview ? 'Back to My Skill Profile' : 'Back to My Skills'}
            </Link>
            <h1>{preview ? 'My Skill Profile Development Preview' : 'My Skill Profile'}</h1>
            <p>{preview ? 'Sample skills and simulated assessment results.' : 'Discover your strengths and understand your professional abilities.'}</p>
          </div>
          {preview
            ? <ProfilePreview key={JSON.stringify([scope, scenario])} activeScope={scope} scenario={scenario} />
            : <SkillWorkspace key={scope} scope={scope} careerGoal={profile?.careerGoal} />}
        </main>
      </MySkillsNavigation>
    </div>
  )
}

const assessmentHistoryPath = `${skillAssessmentPath}/${assessmentHistorySegment}`

function useProfileAssessments(skills, scope, preview = false) {
  const repository = preview ? previewSessionRepository : assessmentSessionRepository
  const source = preview ? previewSource : productionAssessmentQuestionSource
  const { records, incompatible, loading, error, reload } = useAssessmentSessionRecords(repository, scope)
  const resume = useAssessmentRecordActions(repository, scope, id => (
    `${skillAssessmentPath}/${preview ? assessmentPreviewSegment : assessmentSessionSegment}?session=${encodeURIComponent(id)}`
  ), reload)
  const projected = skills && projectSkillAssessments(skills, records, scope, { preview, loading, unavailable: Boolean(error) })

  function assessmentActions(skill) {
    if (loading || error) return []
    const { unfinished, resultId, submissionId } = skill.assessmentActivity
    const actions = []
    const results = resultId ?? submissionId
    if (results) actions.push({ label: 'View Results', to: assessmentResultsPath(results, preview) })
    if (unfinished && supportsSavedAssessment(source, unfinished.session)) {
      actions.push({
        label: unfinished.submission?.status === 'submitting' ? 'Recover Submission' : 'Resume Assessment',
        onClick: () => resume.resume(unfinished),
        disabled: resume.resuming,
      })
    }
    if (!unfinished && resultId) actions.push({ label: 'Retake Assessment', to: assessmentRetakePath(resultId, preview) })
    if (!unfinished && !resultId && !preview) actions.push({
      label: 'Assess Skill', to: `${skillAssessmentPath}/${assessmentSetupSegment}?skillId=${encodeURIComponent(skill.id)}`,
    })
    return actions
  }

  return { projected, incompatible, loading, error, reload, resumeError: resume.resumeError, assessmentActions }
}

function AssessmentStorageStatus({ assessment }) {
  if (assessment.error) return (
    <div className="skill-profile__panel skill-profile__storage" role="alert">
      <p>Saved assessment information could not be refreshed.</p>
      <button type="button" onClick={assessment.reload}>Retry loading assessments</button>
    </div>
  )
  return (
    <>
      {assessment.incompatible > 0 && <p className="skill-profile__panel" role="status">Some saved assessment records use an unsupported format.</p>}
      {assessment.resumeError && <p className="skill-profile__panel" role="alert">{assessment.resumeError}</p>}
    </>
  )
}

function SkillWorkspace({ scope, careerGoal }) {
  const { skills, error, retry, save, remove } = useSkillCollection(scope)
  const assessment = useProfileAssessments(skills, scope)
  const [dialog, setDialog] = useState(null)
  const addButton = useRef(null)
  const returnFocus = useRef(null)
  const selectedSkill = dialog?.id ? skills?.find(skill => skill.id === dialog.id) : null
  const selectedAssessment = assessment.projected?.find(skill => skill.id === selectedSkill?.id)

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
    <>
      {skills && <AssessmentStorageStatus assessment={assessment} />}
      {skills ? (
        <>
          <SkillOverview skills={assessment.projected} />
          <SkillList
            skills={assessment.projected}
            assessmentActions={assessment.assessmentActions}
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
        <SkillFormModal skills={skills} skill={selectedSkill} assessmentSkill={selectedAssessment}
          onSave={fields => save(fields, selectedSkill)} onDismiss={closeDialog} />
      )}
      {dialog?.type === 'remove' && selectedSkill && (
        <RemoveSkillModal skill={selectedSkill}
          hasAttempts={Boolean(selectedAssessment?.assessmentActivity.submissionId || selectedAssessment?.assessmentActivity.unfinished)}
          onRemove={remove} onDismiss={closeDialog} />
      )}

      <div className="skill-profile__features">
        <Link className="skill-profile__panel skill-profile__feature skill-profile__assessment-link" to={skillAssessmentPath}>
          <span className="skill-profile__icon"><ClipboardCheck size={22} aria-hidden="true" /></span>
          <div>
            <h2>Skill Assessment</h2>
            <p>Evaluate your professional skills.</p>
          </div>
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <AIInsights scope={scope}
          skills={assessment.loading || assessment.error ? null : assessment.projected}
          careerGoal={careerGoal} storageError={error || assessment.error} />
      </div>
      <div className="skill-profile__assessment-actions">
        <Link className="skill-profile__back" to={assessmentHistoryPath}>Assessment History</Link>
        <Link className="skill-profile__back" to="?preview=1">Open Profile Development Preview</Link>
      </div>
    </>
  )
}

const sampleSkills = [
  ...previewSkills,
  ...historyPreviewSkills.map(skill => ({ ...skill, proficiency: 'Elementary' })),
  { id: 'profile-unassessed', name: 'Meeting Facilitation', category: 'soft', proficiency: null },
]

function ProfilePreview({ activeScope, scenario }) {
  const profile = getPreviewAssessmentProfile(activeScope)
  if (scenario === 'other-profile') profile.id += '-alternate'
  if (scenario === 'other-workspace') profile.workspaceId += ':alternate'
  const scope = getSkillWorkspace(profile)
  const assessment = useProfileAssessments(sampleSkills, scope, true)
  const [seedStatus, setSeedStatus] = useState(null)

  async function loadSamples() {
    setSeedStatus('loading')
    try {
      await seedProfileAssessmentPreview(previewSessionRepository, profile, scope)
      await assessment.reload()
      setSeedStatus('loaded')
    } catch {
      setSeedStatus('error')
    }
  }

  return (
    <>
      <section className="skill-profile__panel skill-profile__storage" aria-label="Development preview controls">
        <p>{scenario === '1' ? 'Sample profile and workspace' : scenario === 'other-profile' ? 'Different sample profile' : 'Different sample workspace'}</p>
        <div className="skill-profile__assessment-actions">
          <Link className="skill-profile__back" to="?preview=1" aria-current={scenario === '1' ? 'page' : undefined}>Sample Workspace</Link>
          <Link className="skill-profile__back" to="?preview=other-profile" aria-current={scenario === 'other-profile' ? 'page' : undefined}>Different Profile</Link>
          <Link className="skill-profile__back" to="?preview=other-workspace" aria-current={scenario === 'other-workspace' ? 'page' : undefined}>Different Workspace</Link>
          {scenario === '1' && <Link className="skill-profile__back" to={`${assessmentHistoryPath}?preview=1`}>Sample Assessment History</Link>}
        </div>
        {scenario === '1' && <button type="button" onClick={loadSamples} disabled={seedStatus === 'loading'}>
          {seedStatus === 'loading' ? 'Loading sample assessments…' : 'Load Sample Assessments'}
        </button>}
        {seedStatus === 'error' && <p role="alert">Sample assessments could not be loaded. Try again.</p>}
        {seedStatus === 'loaded' && <p role="status">Sample assessments loaded. The removed sample skill is visible in Sample Assessment History.</p>}
      </section>
      <AssessmentStorageStatus assessment={assessment} />
      <SkillOverview skills={assessment.projected} />
      <SkillList skills={assessment.projected} assessmentActions={assessment.assessmentActions} readOnly />
    </>
  )
}
