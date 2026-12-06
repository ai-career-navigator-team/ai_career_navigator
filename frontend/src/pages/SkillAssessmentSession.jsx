import { ArrowLeft, ArrowRight, Flag, Save, Pause, Play, SkipForward } from 'lucide-react'
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react'
import { Link, useBlocker, useNavigate, useOutletContext, useSearchParams } from 'react-router-dom'
import { getSkillWorkspace } from '../services/skillWorkspace.js'
import { assessmentSessionRepository, previewSessionRepository } from '../services/assessmentSessionRepository.js'
import { createPreviewSubmissionProvider, submitAssessment } from '../components/my-skills/assessment/assessmentSubmission.js'
import { AssessmentSubmissionReview, AssessmentSubmitted } from '../components/my-skills/assessment/AssessmentSubmissionPanels'
import { historyPreviewSkills } from '../components/my-skills/assessment/assessmentHistoryFixtures.js'
import AssessmentConfirmationDialog from '../components/my-skills/assessment/AssessmentConfirmationDialog'
import ContinueAssessments from '../components/my-skills/assessment/ContinueAssessments'
import { createAssessmentSessionSaver, isAssessmentSaveConflict } from '../components/my-skills/assessment/assessmentSessionSaver.js'
import AssessmentElapsedTime from '../components/my-skills/assessment/AssessmentElapsedTime'
import AssessmentQuestionNavigator from '../components/my-skills/assessment/AssessmentQuestionNavigator'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import AssessmentQuestion from '../components/my-skills/assessment/AssessmentQuestion'
import AssessmentServicePreview from '../components/my-skills/assessment/AssessmentServicePreview'
import { ASSESSMENT_QUESTION_COUNTS, getAssessmentType } from '../components/my-skills/assessment/assessmentConfiguration'
import {
  createPreviewConfiguration, getPreviewAssessmentProfile, malformedPreviewSource, previewConfiguration, previewSkill, previewSkills, previewSource,
} from '../components/my-skills/assessment/assessmentPreviewFixtures'
import {
  applyAssessmentAction, checkpointAssessmentSession, createAssessmentSessionInitializer, getAssessmentProgress,
  getAssessmentSessionState, restoreAssessmentSessionClock, supportsSavedAssessment, updateAssessmentAnswer,
} from '../components/my-skills/assessment/assessmentSession'
import { assessmentPreviewSegment, skillAssessmentPath } from '../components/my-skills/mySkillsSections'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'

const unavailable = {
  'missing': ['Saved session unavailable', 'This session could not be found in the current workspace.'],
  'incompatible': ['Saved session format unavailable', 'The record has been kept. Use a compatible application version to recover it.'],
  'unavailable': ['Saved session could not be read', 'Check browser storage and try again.'],
  'duplicate': ['A preview session is already saved', 'Resume or discard that session before starting a new one.'],
  'unavailable-source': ['Question source unavailable', 'Return to Skill Assessment to review your setup.'],
  'invalid-session': ['Session unavailable', 'Start a session from Assessment Instructions before opening this page.'],
  'removed-skill': ['Skill unavailable', 'Choose a skill from your current profile to start another assessment.'],
  'workspace-mismatch': ['Session unavailable in this workspace', 'Return to Skill Assessment in your current workspace.'],
  'invalid-question': ['Question definition is invalid', 'Choose a supported question source and try again.'],
  'initialization-failure': ['Session could not start', 'Try starting the session again.'],
}

export default function SkillAssessmentSession() {
  const { scope, skills, error, retry, questionSource, submissionProvider } = useOutletContext()
  const [params] = useSearchParams()
  const id = params.get('session')

  return (
    <>
      <SessionHeader backTo={skillAssessmentPath} />
      {!id ? <SessionMessage state="invalid-session" /> : !skills ? (
        <SkillCollectionStatus error={error} retry={retry} />
      ) : (
        <SavedSession
          key={id} id={id} scope={scope} skills={skills} source={questionSource}
          repository={assessmentSessionRepository} provider={submissionProvider} exitTo={skillAssessmentPath}
        />
      )}
    </>
  )
}

export function SkillAssessmentSessionPreview() {
  const { scope: activeScope } = useOutletContext()
  const profile = getPreviewAssessmentProfile(activeScope)
  const scope = getSkillWorkspace(profile)
  const [params] = useSearchParams()
  const requestedCount = Number(params.get('count'))
  const count = ASSESSMENT_QUESTION_COUNTS.includes(requestedCount) ? requestedCount : previewConfiguration.questionCount
  const id = params.get('session')
  const failSave = params.get('failSave') === '1'
  const failSubmit = params.get('failSubmit') === '1'
  const servicePreview = params.get('service') === '1' && !id
  const lobbyParams = new URLSearchParams({ count })
  if (failSave) lobbyParams.set('failSave', '1')
  if (failSubmit) lobbyParams.set('failSubmit', '1')
  const lobby = `${skillAssessmentPath}/${assessmentPreviewSegment}?${lobbyParams}`
  const sessionPath = id => `${lobby}&session=${encodeURIComponent(id)}`

  return (
    <>
      <SessionHeader preview backTo={id || servicePreview ? lobby : skillAssessmentPath} />
      {id ? (
        <SavedSession
          key={`${id}:${failSave}:${failSubmit}`} id={id} scope={scope} skills={[...previewSkills, ...historyPreviewSkills]} source={previewSource}
          repository={previewSessionRepository} exitTo={lobby} preview failSave={failSave} failSubmit={failSubmit}
        />
      ) : servicePreview ? <AssessmentServicePreview key={activeScope} activeScope={activeScope} /> : (
        <DevelopmentPreview key={count} count={count} profile={profile} scope={scope} sessionPath={sessionPath} failSave={failSave} failSubmit={failSubmit} />
      )}
    </>
  )
}

function DevelopmentPreview({ count, profile, scope, sessionPath, failSave, failSubmit }) {
  const navigate = useNavigate()
  const [initializer] = useState(createAssessmentSessionInitializer)
  const [status, setStatus] = useState('ready')
  const [confirmed, setConfirmed] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const starting = status === 'starting'

  async function startPreview(source) {
    const next = initializer.initialize({
      profile, scope, skills: previewSkills, skillId: previewSkill.id,
      configuration: createPreviewConfiguration(count), confirmed, source,
    })
    if (!next.session) {
      if (next.status !== 'duplicate') setStatus(next.status)
      return
    }

    setStatus('starting')
    try {
      const record = await previewSessionRepository.create(scope, next.session)
      navigate(sessionPath(record.id))
    } catch (error) {
      setStatus(error.code === 'duplicate' ? 'duplicate' : 'initialization-failure')
      setRefresh(value => value + 1)
    } finally {
      initializer.release(scope)
    }
  }

  return (
    <>
      <ContinueAssessments
        key={refresh} repository={previewSessionRepository} scope={scope} skills={[...previewSkills, ...historyPreviewSkills]}
        source={previewSource} getResumePath={sessionPath} preview
      />
      <section className="skill-profile__panel skill-assessment__setup">
        <h2>Preview ready</h2>
        <p>Explore {count} sample prompts about project planning. Preview sessions use separate browser storage.</p>
        {failSave && <p>The first save after opening a session will simulate a storage failure.</p>}
        {failSubmit && <p>The first submission will simulate a rejection.</p>}
        {unavailable[status] && <p role="alert">{unavailable[status][0]}. {unavailable[status][1]}</p>}
        <label className="skill-assessment__option skill-assessment__confirmation">
          <input type="checkbox" required checked={confirmed} onChange={event => setConfirmed(event.target.checked)} />
          I have reviewed the preview instructions.
        </label>
        <div className="skill-assessment__session-actions">
          <button className="skill-assessment__continue" type="button" onClick={() => startPreview(previewSource)} disabled={!confirmed || starting}>
            {starting ? 'Starting preview…' : 'Start Development Preview'}
          </button>
          <button className="skill-assessment__continue" type="button" onClick={() => startPreview(malformedPreviewSource)} disabled={!confirmed || starting}>
            Test Malformed Fixture
          </button>
          <Link className="skill-profile__back" to={`${skillAssessmentPath}/${assessmentPreviewSegment}?service=1`}>Open Service Development Preview</Link>
        </div>
      </section>
    </>
  )
}

function SessionHeader({ preview = false, backTo }) {
  return (
    <AssessmentHeader
      title={preview ? 'Assessment Session Development Preview' : 'Assessment Session'}
      description={preview
        ? 'Fixed test questions for development. Preview activity does not affect your profile or assessment history.'
        : 'Review your progress and work through the assessment questions.'}
      backTo={backTo}
      backLabel={preview && backTo !== skillAssessmentPath ? 'Back to Development Preview' : 'Back to Skill Assessment'}
    />
  )
}

function SavedSession({ id, scope, skills, source, repository, provider, exitTo, preview, failSave, failSubmit }) {
  const [result, setResult] = useState({ loading: true })
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let cancelled = false
    repository.get(scope, id).then(record => {
      if (!cancelled) setResult(record ? { record } : { error: 'missing' })
    }, error => {
      if (!cancelled) setResult({ error: error.code ?? 'unavailable' })
    })
    return () => { cancelled = true }
  }, [repository, scope, id, attempt])

  if (result.loading) return <p role="status">Loading saved assessment…</p>
  if (result.error) return (
    <>
      <SessionMessage state={result.error} />
      {result.error === 'unavailable' && (
        <button type="button" className="skill-profile__back" onClick={() => {
          setResult({ loading: true })
          setAttempt(value => value + 1)
        }}>Retry loading assessment</button>
      )}
    </>
  )

  const { record } = result
  const state = getAssessmentSessionState(record.session, scope, skills)
  if (state !== 'active' && state !== 'paused') return <SessionMessage state={state} />
  if (record.submission?.status === 'submitted') {
    return <AssessmentSubmitted record={record} skill={skills.find(skill => skill.id === record.skillId)} preview={preview} />
  }
  if (!supportsSavedAssessment(source, record.session)) return <SessionMessage state="unavailable-source" />

  return (
    <PersistedSession
      record={record} scope={scope} skill={skills.find(skill => skill.id === record.skillId)}
      repository={repository} provider={provider} exitTo={exitTo} preview={preview} failSave={failSave} failSubmit={failSubmit}
    />
  )
}

const saveMessages = {
  saving: 'Saving…',
  saved: 'All changes saved.',
  unsaved: 'Unsaved changes.',
  error: 'Unable to save.',
}

function PersistedSession({ record, scope, skill, repository, provider, exitTo, preview, failSave, failSubmit }) {
  const [session, setSession] = useState(() => restoreAssessmentSessionClock(record.session, Date.now()))
  const latest = useRef(session)
  const [saver] = useState(() => {
    let failNext = failSave
    return createAssessmentSessionSaver({
      save(...args) {
        if (failNext) {
          failNext = false
          return Promise.reject(new Error('Simulated preview storage failure'))
        }
        return repository.save(...args)
      },
    }, record)
  })
  const [submissionProvider] = useState(() => preview ? createPreviewSubmissionProvider(failSubmit && !record.submission) : provider)
  const [review, setReview] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [consent, setConsent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submissionError, setSubmissionError] = useState(() => record.submission?.status === 'failed'
    ? 'The previous submission failed. Your saved answers are available to edit and submit again.' : null)
  const [submissionConflict, setSubmissionConflict] = useState(false)
  const submissionLock = useRef(false)
  const status = useSyncExternalStore(saver.subscribe, saver.getStatus)
  const [exiting, setExiting] = useState(false)
  const exitPending = useRef(false)
  const submission = status.record.submission
  const journalPending = submission?.status === 'submitting'
  const submitted = submission?.status === 'submitted'
  const editable = !journalPending && !submitted
  const blocked = useBlocker(({ currentLocation, nextLocation }) =>
    editable && !submissionLock.current &&
    (currentLocation.pathname !== nextLocation.pathname || currentLocation.search !== nextLocation.search))
  const conflict = submissionConflict || isAssessmentSaveConflict(status.error)

  useEffect(() => {
    function checkpoint() {
      if (!submissionLock.current && !exitPending.current && latest.current.status === 'active' && !saver.getStatus().error) {
        saver.queue(checkpointAssessmentSession(latest.current, Date.now()))
      }
    }

    function saveWhenHidden() {
      if (!submissionLock.current && !exitPending.current && document.visibilityState === 'hidden' && !saver.getStatus().error &&
          (latest.current.status === 'active' || saver.getStatus().phase !== 'saved')) {
        saver.flush(checkpointAssessmentSession(latest.current, Date.now()))
      }
    }

    const interval = session.status === 'active' && editable && !submitting && !conflict && !exiting ? setInterval(checkpoint, 5000) : undefined
    if (editable && !submitting && !conflict && !exiting) document.addEventListener('visibilitychange', saveWhenHidden)
    return () => {
      clearInterval(interval)
      document.removeEventListener('visibilitychange', saveWhenHidden)
    }
  }, [saver, session.status, editable, submitting, conflict, exiting])

  useEffect(() => () => saver.cancelScheduled(), [saver])

  function update(next) {
    latest.current = next
    setSession(next)
    saver.queue(next)
  }

  async function saveAndExit() {
    if (exitPending.current) return
    exitPending.current = true
    setExiting(true)
    const saved = await saver.flush(checkpointAssessmentSession(latest.current, Date.now(), 'paused'))
    if (saved) blocked.proceed()
    else {
      exitPending.current = false
      setExiting(false)
    }
  }

  function returnToQuestion(targetId) {
    if (targetId) {
      const current = latest.current
      const time = Math.max(Date.now(), Date.parse(current.updatedAt))
      const active = current.status === 'paused' ? restoreAssessmentSessionClock(current, time, true) : current
      const next = applyAssessmentAction(active, {
        sessionId: active.id, scope, questionId: active.questionRefs[active.currentQuestionIndex],
        type: 'jump', targetId, updatedAt: new Date(time).toISOString(),
      })
      if (next !== current) update(next)
    }
    setReview(false)
  }

  async function confirmSubmission() {
    if (submissionLock.current || !submissionProvider || (!journalPending && !consent)) return
    submissionLock.current = true
    setSubmitting(true)
    setSubmissionError(null)
    const before = latest.current
    const frozen = journalPending ? status.record.session : checkpointAssessmentSession(before, Date.now(), 'paused')

    function restoreEditing() {
      const restored = restoreAssessmentSessionClock(frozen, Date.now(), before.status === 'active' || journalPending)
      latest.current = restored
      setSession(restored)
    }

    latest.current = frozen
    setSession(frozen)
    setConfirm(false)
    try {
      if (!journalPending && !await saver.flush(frozen)) {
        restoreEditing()
        setSubmissionError('Unable to save the latest answers. Retry Save before submitting.')
        return
      }
      const result = await submitAssessment({
        repository, provider: submissionProvider, record: saver.getStatus().record, onRecord: saver.adopt,
      })
      if (result.submission.status === 'failed') {
        restoreEditing()
        setReview(true)
        setSubmissionError('Submission failed. Your answers are saved and can still be edited. You can retry submission.')
      }
    } catch (error) {
      if (saver.getStatus().record.submission?.status !== 'submitting') restoreEditing()
      setSubmissionConflict(isAssessmentSaveConflict(error))
      setSubmissionError(isAssessmentSaveConflict(error)
        ? 'The saved assessment changed in another tab. Reload the latest version before continuing.'
        : 'Submission could not be confirmed. Your saved answers have been preserved.')
    } finally {
      submissionLock.current = false
      setSubmitting(false)
    }
  }

  if (submitted) return <AssessmentSubmitted record={status.record} skill={skill} preview={preview} />
  if (submitting || journalPending) return (
    <section className="skill-profile__panel skill-assessment__setup">
      <h2 tabIndex={-1} ref={element => element?.focus()}>Assessment Submission</h2>
      {preview && <p>Development fixture · simulated submission</p>}
      {submitting ? <p role="status">Submitting assessment…</p> : (
        <>
          <p role="status">{submissionError ?? 'A previous submission was interrupted. Retry to confirm its outcome.'}</p>
          <button className="skill-assessment__continue" type="button" onClick={confirmSubmission} disabled={!submissionProvider || submissionConflict}>
            Retry Submission
          </button>
          {submissionConflict && <ConflictRecovery />}
          {!submissionProvider && <p>The submission provider is unavailable. Your submission is saved for recovery.</p>}
          <Link className="skill-profile__back" to={exitTo}>Back to Skill Assessment</Link>
        </>
      )}
    </section>
  )

  const { answered, total, percentage } = getAssessmentProgress(session)
  return (
    <>
      <div className="skill-profile__panel skill-assessment__save" aria-label="Assessment save status">
        <p role="status">{saveMessages[status.phase]}</p>
        <p>Last saved <time dateTime={status.record.savedAt}>{new Date(status.record.savedAt).toLocaleString()}</time></p>
        {(status.error || submissionConflict) && (
          conflict ? <ConflictRecovery /> : (
            <button type="button" className="skill-profile__back" onClick={() => saver.flush(checkpointAssessmentSession(latest.current, Date.now()))}>
              Retry Save
            </button>
          )
        )}
      </div>
      {submissionError && <p className="skill-profile__panel" role="alert">{submissionError}</p>}
      {review ? (
        <AssessmentSubmissionReview
          session={session} skill={skill} preview={preview} available={Boolean(submissionProvider)}
          readOnly={conflict} onReturn={() => returnToQuestion()} onJump={returnToQuestion}
          onSubmit={() => { setConsent(false); setConfirm(true) }}
        />
      ) : (
        <SessionLayout
          session={session} scope={scope} skill={skill} exitTo={exitTo} onUpdate={update}
          preview={preview} readOnly={conflict} onReview={() => setReview(true)}
        />
      )}
      {confirm && blocked.state !== 'blocked' && (
        <AssessmentConfirmationDialog title="Confirm Submission" cancelLabel="Continue Assessment" onCancel={() => setConfirm(false)}>
          <p>Submitted answers cannot be edited for this attempt.</p>
          {answered < total && <p>{total - answered} unanswered {total - answered === 1 ? 'question will' : 'questions will'} be included as unanswered.</p>}
          <label className="skill-assessment__option skill-assessment__confirmation">
            <input type="checkbox" required checked={consent} onChange={event => setConsent(event.target.checked)} />
            I understand and want to submit this assessment.
          </label>
          <button type="button" className="skill-assessment__continue" onClick={confirmSubmission} disabled={!consent}>
            Confirm Submission
          </button>
        </AssessmentConfirmationDialog>
      )}
      {blocked.state === 'blocked' && (
        <AssessmentConfirmationDialog title="Save & Exit" cancelLabel="Continue Assessment" busy={exiting} onCancel={blocked.reset}>
          <p>{answered} of {total} answered · {percentage}% complete</p>
          <AssessmentElapsedTime session={session} stopped={conflict} snapshot />
          {status.error && <p role="alert">Unable to save. This session is still open.</p>}
          {conflict ? <ConflictRecovery /> : (
            <button type="button" className="skill-assessment__continue" disabled={exiting} onClick={saveAndExit}>
              {exiting ? 'Saving…' : status.error ? 'Retry Save & Exit' : 'Save & Exit'}
            </button>
          )}
        </AssessmentConfirmationDialog>
      )}
    </>
  )
}

function ConflictRecovery() {
  return (
    <div>
      <p>A newer revision exists, or this session was discarded in another tab. Your unsaved changes are still open here.</p>
      <button className="skill-profile__back" type="button" onClick={() => window.location.reload()}>
        Discard unsaved changes and reload
      </button>
    </div>
  )
}

function SessionMessage({ state }) {
  const [title, detail] = unavailable[state] ?? unavailable.unavailable
  return (
    <section className="skill-profile__panel skill-assessment__setup" role="status">
      <h2>{title}</h2>
      <p>{detail}</p>
    </section>
  )
}

function SessionLayout({ session, scope, skill, exitTo, onUpdate, preview = false, readOnly, onReview }) {
  const finalNoteId = useId()
  const skillHeading = useRef(null)
  const questionHeading = useRef(null)
  const lastQuestionIndex = useRef(session.currentQuestionIndex)
  const paused = session.status === 'paused'
  const controlsDisabled = paused || readOnly
  const index = session.currentQuestionIndex
  const { total, answered, unanswered, skipped, percentage, questions } = getAssessmentProgress(session)
  const finalQuestion = index === total - 1
  const current = questions[index]
  const question = session.questions[index]

  useEffect(() => {
    const heading = questionHeading.current ?? skillHeading.current
    heading?.focus()
  }, [])

  useEffect(() => {
    if (lastQuestionIndex.current !== index) questionHeading.current?.focus()
    lastQuestionIndex.current = index
  }, [index])

  function transition(type, targetId) {
    if (readOnly) return
    const updatedAt = new Date(Math.max(Date.now(), Date.parse(session.updatedAt))).toISOString()
    const next = applyAssessmentAction(session, { sessionId: session.id, scope, questionId: question.id, type, targetId, updatedAt })
    if (next !== session) onUpdate(next)
  }

  function answerQuestion(value) {
    if (readOnly) return 'Reload the latest saved session to continue editing.'
    const time = Math.max(Date.now(), Date.parse(session.updatedAt))
    const result = updateAssessmentAnswer(session, {
      sessionId: session.id, scope, questionId: question.id, value, updatedAt: new Date(time).toISOString(),
    })
    if (result.error) return result.error
    onUpdate(result.session)
    return null
  }

  if (!question || !current) return <SessionMessage state="invalid-question" />

  return (
    <>
      <section className="skill-profile__panel skill-assessment__setup">
        <h2 className="skill-assessment__session-heading" ref={skillHeading} tabIndex={-1}>{skill.name}</h2>
        <p className="skill-assessment__details">
          {getAssessmentType(session.configuration.type).label} · {session.configuration.difficulty}
        </p>
        <div className="skill-assessment__session-meta">
          <span role="status">Question {index + 1} of {total}{paused ? ' · Paused' : ''}</span>
          <AssessmentElapsedTime session={session} stopped={readOnly} />
        </div>
        <div className="skill-assessment__progress-summary" role="status">
          <strong>{percentage}% complete</strong>
          <span>{answered} answered</span>
          <span>{unanswered} unanswered</span>
          <span>{skipped} skipped</span>
        </div>
        <progress className="skill-assessment__progress" value={answered} max={total} aria-label="Questions answered" />
      </section>
      {paused
        ? <section className="skill-profile__panel skill-assessment__setup"><h2>Assessment paused</h2><p>Resume to continue.</p></section>
        : <AssessmentQuestion
            key={question.id} question={question} preview={preview} headingRef={questionHeading} readOnly={readOnly}
            answer={session.answers.find(answer => answer.questionId === question.id)} onAnswer={answerQuestion}
          />}
      <div className="skill-profile__panel skill-assessment__setup">
        <div className="skill-assessment__session-actions">
          <button type="button" className="skill-assessment__continue" disabled={controlsDisabled || index === 0} onClick={() => transition('previous')}>
            <ArrowLeft size={17} aria-hidden="true" /> Previous Question
          </button>
          <button type="button" className="skill-assessment__continue" disabled={controlsDisabled || finalQuestion} onClick={() => transition('next')}>
            Next Question <ArrowRight size={17} aria-hidden="true" />
          </button>
          <button type="button" className="skill-assessment__continue" disabled={controlsDisabled || current.status === 'answered'} onClick={() => transition('skip')}>
            <SkipForward size={17} aria-hidden="true" /> Skip Question
          </button>
          <button
            type="button" className="skill-assessment__continue" disabled={controlsDisabled}
            aria-pressed={current.flagged} onClick={() => transition('toggle-review')}
          >
            <Flag size={17} aria-hidden="true" /> Mark for Review
          </button>
        </div>
        <AssessmentQuestionNavigator questions={questions} disabled={controlsDisabled} onJump={id => transition('jump', id)} />
        {finalQuestion && (
          <div className="skill-assessment__question-context">
            <h3>Final question</h3>
            <p id={finalNoteId}>Review your answers before submitting.</p>
            <button className="skill-assessment__continue" type="button" onClick={onReview} disabled={readOnly} aria-describedby={finalNoteId}>
              Review Assessment
            </button>
          </div>
        )}
        <div className="skill-assessment__session-actions">
          <button type="button" className="skill-assessment__continue" disabled={readOnly} onClick={() => transition(paused ? 'resume' : 'pause')}>
            {paused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}
            {paused ? 'Resume Assessment' : 'Pause Assessment'}
          </button>
          {!finalQuestion && <button className="skill-profile__back" type="button" onClick={onReview} disabled={readOnly}>Review Assessment</button>}
          <Link className="skill-profile__back" to={exitTo}>
            <Save size={17} aria-hidden="true" /> Save &amp; Exit
          </Link>
        </div>
      </div>
    </>
  )
}
