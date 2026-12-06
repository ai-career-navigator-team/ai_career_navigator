import { useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import { assessmentHistorySegment, assessmentPreviewSegment, assessmentSessionSegment, skillAssessmentPath } from '../mySkillsSections.js'
import { getSkillWorkspace } from '../../../services/skillWorkspace.js'
import { assessmentSessionRepository, previewSessionRepository } from '../../../services/assessmentSessionRepository.js'
import { getAssessmentEvaluation } from './assessmentEvaluation.js'
import { getPreviewAssessmentProfile, previewSkills, previewSource, createPreviewRetakeSource } from './assessmentPreviewFixtures.js'
import { historyPreviewSkills } from './assessmentHistoryFixtures.js'
import { createAssessmentSessionInitializer, supportsSavedAssessment } from './assessmentSession.js'
import { restoreAssessmentConfiguration } from './assessmentConfiguration.js'
import useAssessmentSessionRecords from './useAssessmentSessionRecords'
import useAssessmentRecordActions from './useAssessmentRecordActions'
import DiscardAssessmentDialog from './DiscardAssessmentDialog'

export default function AssessmentRetakeContext({ children }) {
  const context = useOutletContext()
  const [params] = useSearchParams()
  const previousId = params.get('retake')
  const preview = params.get('preview') === '1'
  const profile = preview ? getPreviewAssessmentProfile(context.scope) : null
  const scope = profile ? getSkillWorkspace(profile) : context.scope
  return (
    <RetakeData key={JSON.stringify([scope, previousId])} context={context} preview={preview} profile={profile}
      scope={scope} previousId={previousId} previousSettings={params.get('settings') === 'previous'}>
      {children}
    </RetakeData>
  )
}

function RetakeData({ context, preview, profile, scope, previousId, previousSettings, children }) {
  const repository = preview ? previewSessionRepository : assessmentSessionRepository
  const skills = preview ? [...previewSkills, ...historyPreviewSkills] : context.skills
  const source = preview ? previewSource : context.questionSource
  const { records, loading, error, reload } = useAssessmentSessionRecords(repository, scope)
  const [initializer] = useState(createAssessmentSessionInitializer)
  const history = `${skillAssessmentPath}/${assessmentHistorySegment}${preview ? '?preview=1' : ''}`
  const sessionPath = id => `${skillAssessmentPath}/${preview ? assessmentPreviewSegment : assessmentSessionSegment}?session=${encodeURIComponent(id)}`
  const actions = useAssessmentRecordActions(repository, scope, sessionPath, reload)
  const previous = records.find(record => record.id === previousId)
  const skill = skills?.find(skill => skill.id === previous?.skillId)
  const evaluation = previous?.submission?.status === 'submitted' ? getAssessmentEvaluation(previous) : null

  if (error || (!preview && context.error)) return (
    <section className="skill-profile__panel skill-assessment__setup">
      <p role="alert">Unable to load the previous assessment. Check browser storage and try again.</p>
      <button type="button" className="skill-profile__back" onClick={error ? reload : context.retry}>Retry</button>
      <Link className="skill-profile__back" to={history}>Cancel Retake</Link>
    </section>
  )
  if (loading || !skills) return <p className="skill-profile__panel" role="status">Loading previous assessment…</p>
  if (!skill || evaluation?.status !== 'completed') return (
    <section className="skill-profile__panel skill-assessment__setup">
      <p role="status">The previous evaluated attempt or its skill is unavailable in this workspace.</p>
      <Link className="skill-profile__back" to={history}>Cancel Retake</Link>
    </section>
  )

  const unfinished = records.find(record => record.skillId === skill.id && record.submission?.status !== 'submitted')
  const fallback = restoreAssessmentConfiguration(skill.id, previous.submission.snapshot.configuration)

  async function start(configuration, confirmed) {
    if (!preview) return context.startAssessment({ skillId: skill.id, configuration, confirmed, previousRecord: previous })
    const result = initializer.initialize({
      profile, scope, skillId: skill.id, skills, configuration, confirmed,
      source: createPreviewRetakeSource(), previousRecord: previous,
    })
    if (!result.session) return result
    try {
      return { record: await repository.create(scope, result.session) }
    } catch (error) {
      await reload()
      return { status: error.code ?? 'unavailable' }
    } finally {
      initializer.release(scope)
    }
  }

  if (unfinished) return (
    <section className="skill-profile__panel skill-assessment__setup">
      <h2>Resume your existing assessment</h2>
      <p>{skill.name} already has an unfinished attempt.</p>
      {actions.resumeError && <p role="alert">{actions.resumeError}</p>}
      <div className="skill-assessment__session-actions">
        {supportsSavedAssessment(source, unfinished.session) ? (
          <button className="skill-assessment__continue" type="button" disabled={actions.resuming} onClick={() => actions.resume(unfinished)}>
            {unfinished.submission?.status === 'submitting' ? 'Recover Submission' : 'Resume Existing Assessment'}
          </button>
        ) : <p>The original question source is unavailable.</p>}
        {unfinished.submission?.status !== 'submitting' && (
          <button className="skill-profile__back" type="button" disabled={actions.resuming} onClick={() => actions.select(unfinished, skill)}>Discard Assessment</button>
        )}
        <Link className="skill-profile__back" to={history}>Cancel Retake</Link>
      </div>
      <DiscardAssessmentDialog {...actions.dialog} />
    </section>
  )

  return children({
    previous, previousSettings, evaluation: evaluation.result, skill, fallback, scope,
    draftScope: JSON.stringify(['retake', scope, previous.id]),
    preview, history, sessionPath, source, start,
  })
}
