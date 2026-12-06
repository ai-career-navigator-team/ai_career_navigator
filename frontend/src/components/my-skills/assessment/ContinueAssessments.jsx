import { evaluationLabels, getAssessmentEvaluation } from './assessmentEvaluation.js'
import { getAssessmentType } from './assessmentConfiguration.js'
import { formatAssessmentElapsed, getAssessmentProgress, supportsSavedAssessment } from './assessmentSession.js'
import { getSkillCategory } from '../profile/skillDefinitions.js'
import DiscardAssessmentDialog from './DiscardAssessmentDialog'
import useAssessmentRecordActions from './useAssessmentRecordActions'
import useAssessmentSessionRecords from './useAssessmentSessionRecords'

export default function ContinueAssessments(props) {
  const snapshot = useAssessmentSessionRecords(props.repository, props.scope)
  return <SavedAssessments {...props} snapshot={snapshot} />
}

export function SavedAssessments({ repository, scope, skills, source, getResumePath, preview = false, snapshot }) {
  const { records, incompatible, loading, error, reload } = snapshot
  const actions = useAssessmentRecordActions(repository, scope, getResumePath, reload)
  const sessions = records.map(record => {
    const skill = skills.find(skill => skill.id === record.skillId)
    return { record, skill, canResume: Boolean(skill) && supportsSavedAssessment(source, record.session) }
  })

  if (!loading && !error && !incompatible && !records.length && !actions.dialog.selected && !actions.resumeError) return null

  return (
    <section className="skill-profile__panel skill-assessment__setup">
      <h2>{preview ? 'Continue Development Preview' : 'Continue Your Assessments'}</h2>
      {actions.resumeError && <p role="alert">{actions.resumeError}</p>}
      {loading && <p role="status">Loading saved assessments…</p>}
      {error && (
        <div role="alert">
          <p>Saved assessments could not be read. Check browser storage and try again.</p>
          <button type="button" className="skill-profile__back" onClick={reload}>Retry loading assessments</button>
        </div>
      )}
      {incompatible > 0 && <p role="status">Some saved assessments use an invalid or unsupported format. The records have been kept.</p>}
      {!error && sessions.map(({ record, skill, canResume }) => {
        const { session, submission } = record
        const submitted = submission?.status === 'submitted'
        const pending = submission?.status === 'submitting'
        const canOpen = canResume || (submitted && Boolean(skill))
        const { answered, total, percentage } = getAssessmentProgress(session)
        return (
          <article className="skill-assessment__question-context" key={record.id}>
            <h3>{skill?.name ?? 'Skill unavailable'}</h3>
            <p>{getSkillCategory(skill?.category)?.label ?? 'Uncategorized'} · {getAssessmentType(session.configuration.type).label} · {session.configuration.difficulty}</p>
            <p>{answered} of {total} answered · {percentage}% complete · Elapsed time {formatAssessmentElapsed(session.elapsedMs)}</p>
            <p>Last saved <time dateTime={record.savedAt}>{new Date(record.savedAt).toLocaleString()}</time></p>
            {submitted && <p>Submitted · {evaluationLabels[getAssessmentEvaluation(record).status]}</p>}
            {pending && <p>Submission pending confirmation.</p>}
            {!canOpen && (
              <p>{skill ? 'The original question source is unavailable.' : 'This skill is no longer available in the current profile.'}</p>
            )}
            <div className="skill-assessment__session-actions">
              {canOpen && <button type="button" className="skill-assessment__continue" disabled={actions.resuming} onClick={() => actions.resume(record)}>
                {submitted ? 'View Submission' : pending ? 'Recover Submission' : 'Resume Assessment'}
              </button>}
              {!submitted && !pending && <button type="button" className="skill-profile__back" disabled={actions.resuming} onClick={() => actions.select(record, skill)}>Discard Assessment</button>}
            </div>
          </article>
        )
      })}
      <DiscardAssessmentDialog {...actions.dialog} />
    </section>
  )
}
