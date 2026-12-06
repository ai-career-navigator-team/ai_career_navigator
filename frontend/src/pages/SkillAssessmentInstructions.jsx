import { useId, useState } from 'react'
import { Link, useLocation, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import AssessmentConfigurationSummary from '../components/my-skills/assessment/AssessmentConfigurationSummary'
import AssessmentRetakeContext from '../components/my-skills/assessment/AssessmentRetakeContext'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import { getAssessmentType } from '../components/my-skills/assessment/assessmentConfiguration'
import useAssessmentDraft from '../components/my-skills/assessment/useAssessmentDraft'
import { assessmentPreviewSegment, assessmentRetakePath, assessmentSessionSegment, assessmentSetupSegment, skillAssessmentPath } from '../components/my-skills/mySkillsSections'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'
import { useUser } from '../context/UserContext'

const typeInstructions = {
  knowledge: 'Expect questions about core concepts and terminology. Read each question carefully and choose or explain the answer that best reflects what you know.',
  practical: 'Expect tasks that apply the skill. Consider the steps you would take and explain your approach when a question asks for it.',
  scenario: 'Expect realistic situations where you need to choose a course of action. Use the details and constraints in each scenario to guide your response.',
  mixed: 'Expect a combination of concept questions, practical tasks, and realistic scenarios. Read each prompt to see what kind of response it calls for.',
}

export default function SkillAssessmentInstructions() {
  const [params] = useSearchParams()
  return params.has('retake') ? (
    <AssessmentRetakeContext>{retake => <InstructionsPage retake={retake} />}</AssessmentRetakeContext>
  ) : <InstructionsPage />
}

function InstructionsPage({ retake }) {
  const { scope, skills, error, retry } = useOutletContext()
  const { key: locationKey } = useLocation()
  const [params] = useSearchParams()
  const skillId = params.get('skillId')
  const skill = retake?.skill ?? (skillId?.trim() ? skills?.find(entry => entry.id === skillId) : undefined)

  return (
    <>
      <AssessmentHeader
        title="Assessment Instructions"
        description="Review what to expect before you begin."
        backTo={retake ? assessmentRetakePath(retake.previous.id, retake.preview, retake.previousSettings ? undefined : assessmentSetupSegment) : { pathname: `${skillAssessmentPath}/${assessmentSetupSegment}`, search: params.toString() }}
        backLabel={retake?.previousSettings ? 'Back to Retake Assessment' : 'Back to Assessment Setup'}
      />
      {!retake && !skills && <SkillCollectionStatus error={error} retry={retry} />}
      {skills && !skill && (
        <section className="skill-profile__panel skill-assessment__setup">
          <h2>{skillId ? 'Skill unavailable' : 'Select a skill first'}</h2>
          <p role="status">Return to Skill Assessment and choose a skill from your current profile.</p>
        </section>
      )}
      {skill && (
        <Instructions key={JSON.stringify([scope, skill.id, locationKey])} scope={retake?.draftScope ?? scope} skill={skill} retake={retake} />
      )}
    </>
  )
}

function Instructions({ scope, skill, retake }) {
  if (retake?.previousSettings) return retake.fallback ? (
    <InstructionDetails configuration={retake.fallback} skill={skill} retake={retake} />
  ) : (
    <section className="skill-profile__panel skill-assessment__setup">
      <p role="status">The previous settings are unavailable. Customize this attempt to continue.</p>
      <Link className="skill-assessment__continue" to={assessmentRetakePath(retake.previous.id, retake.preview, assessmentSetupSegment)}>Customize Assessment</Link>
    </section>
  )
  return <DraftInstructions scope={scope} skill={skill} retake={retake} />
}

function DraftInstructions({ scope, skill, retake }) {
  const { configuration, failure, retry } = useAssessmentDraft(scope, skill.id, { observeChanges: true, fallback: retake?.fallback })

  if (failure) {
    return (
      <div className="skill-profile__panel skill-profile__storage">
        <p role="alert">Your assessment preferences could not be loaded.</p>
        <button type="button" onClick={retry}>Retry loading draft</button>
      </div>
    )
  }

  return <InstructionDetails configuration={configuration} skill={skill} retake={retake} />
}

function InstructionDetails({ configuration, skill, retake }) {
  return (
    <>
      <AssessmentConfigurationSummary skill={skill} configuration={configuration} />
      <section className="skill-profile__panel skill-assessment__setup">
        <h2>General instructions</h2>
        <ul className="skill-assessment__instructions-list">
          <li>Set aside the estimated time so you can work through the assessment without interruptions.</li>
          <li>Read each prompt before answering and respond based on your current understanding of the skill.</li>
        </ul>
        <h2>{getAssessmentType(configuration.type).label} instructions</h2>
        <p>{typeInstructions[configuration.type]}</p>
      </section>
      <Confirmation key={JSON.stringify([skill.revision, configuration])} configuration={configuration} retake={retake} />
    </>
  )
}

function Confirmation({ configuration, retake }) {
  const { questionSource, capabilities, startAssessment } = useOutletContext()
  const navigate = useNavigate()
  const { profile } = useUser()
  const [confirmation, setConfirmation] = useState({ profile, checked: false })
  const availabilityId = useId()
  const [startError, setStartError] = useState(null)
  const [starting, setStarting] = useState(false)
  const checked = confirmation.profile === profile && confirmation.checked
  const source = retake ? retake.source : questionSource
  const adaptiveUnavailable = configuration.difficulty === 'Adaptive' && !capabilities.adaptive
  const sourceAvailable = (retake?.preview || (capabilities.questionGeneration && (!retake || capabilities.retake) && !adaptiveUnavailable)) &&
    typeof source?.getQuestionRefs === 'function' &&
    typeof source?.getQuestion === 'function'

  if (confirmation.profile !== profile) setConfirmation({ profile, checked: false })

  async function start() {
    setStarting(true)
    setStartError(null)
    try {
      const result = retake ? await retake.start(configuration, checked)
        : await startAssessment({ skillId: configuration.skillId, configuration, confirmed: checked })
      if (result.record) navigate(retake ? retake.sessionPath(result.record.id) : `${skillAssessmentPath}/${assessmentSessionSegment}?session=${encodeURIComponent(result.record.id)}`)
      else setStartError(result.status)
    } finally {
      setStarting(false)
    }
  }

  return (
    <div className="skill-profile__panel skill-assessment__setup">
      <label className="skill-assessment__option skill-assessment__confirmation">
        <input
          type="checkbox"
          required
          checked={checked}
          onChange={event => setConfirmation({ profile, checked: event.target.checked })}
        />
        I have read and understood the assessment instructions.
      </label>
      <button type="button" className="skill-assessment__continue" disabled={!sourceAvailable || !checked || starting} onClick={start} aria-describedby={availabilityId}>
        Start Assessment
      </button>
      <p id={availabilityId}>
        {sourceAvailable
          ? 'Confirm the instructions to continue.'
          : 'Assessments require a question source. No supported source is connected.'}
      </p>
      {adaptiveUnavailable && <p>{retake?.preview
        ? 'This preview uses fixed sample questions. Adaptive progression is unavailable.'
        : 'Adaptive assessment requires a provider that supports it.'}</p>}
      {startError && (
        <p role="alert">{startError === 'duplicate'
          ? 'This skill already has a saved assessment. Resume it from Skill Assessment.'
          : 'The session could not be started. Review your setup and try again.'}</p>
      )}
      {!retake && <Link className="skill-profile__back" to={`${skillAssessmentPath}/${assessmentPreviewSegment}`}>Open Development Preview</Link>}
    </div>
  )
}
