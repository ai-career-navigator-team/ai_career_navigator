import { CheckCircle2, Clock3, History, Hourglass, Search } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useOutletContext, useSearchParams } from 'react-router-dom'
import AssessmentHeader from '../components/my-skills/assessment/AssessmentHeader'
import DiscardAssessmentDialog from '../components/my-skills/assessment/DiscardAssessmentDialog'
import { ASSESSMENT_DIFFICULTIES, ASSESSMENT_TYPES, getAssessmentType } from '../components/my-skills/assessment/assessmentConfiguration.js'
import { historyPreviewSkills, seedHistoryPreview } from '../components/my-skills/assessment/assessmentHistoryFixtures.js'
import { emptyHistoryFilters, historySorts, historyStatuses, queryAssessmentHistory, selectAssessmentHistory } from '../components/my-skills/assessment/assessmentHistoryQuery.js'
import { getPreviewAssessmentProfile, previewSkills, previewSource } from '../components/my-skills/assessment/assessmentPreviewFixtures.js'
import { formatAssessmentElapsed, supportsSavedAssessment } from '../components/my-skills/assessment/assessmentSession.js'
import useAssessmentRecordActions from '../components/my-skills/assessment/useAssessmentRecordActions'
import useAssessmentSessionRecords from '../components/my-skills/assessment/useAssessmentSessionRecords'
import { assessmentHistorySegment, assessmentPreviewSegment, assessmentResultsPath, assessmentRetakePath, assessmentSessionSegment, skillAssessmentPath } from '../components/my-skills/mySkillsSections.js'
import { SKILL_CATEGORIES } from '../components/my-skills/profile/skillDefinitions.js'
import SkillCollectionStatus from '../components/my-skills/profile/SkillCollectionStatus'
import SkillMetrics from '../components/my-skills/profile/SkillMetrics'
import { assessmentSessionRepository, previewSessionRepository } from '../services/assessmentSessionRepository.js'
import { getSkillWorkspace } from '../services/skillWorkspace.js'

const historyPath = `${skillAssessmentPath}/${assessmentHistorySegment}`
const previewPath = `${skillAssessmentPath}/${assessmentPreviewSegment}`

export default function SkillAssessmentHistory() {
  const { scope, skills, error, retry, questionSource } = useOutletContext()
  const [params] = useSearchParams()
  const preview = params.get('preview') === '1'
  const profile = getPreviewAssessmentProfile(scope)
  const heading = useRef(null)
  useEffect(() => { heading.current?.focus() }, [preview])

  return (
    <>
      <AssessmentHeader
        title="Assessment History" description="Find previous assessment attempts, check evaluation status, and resume saved progress."
        backTo={preview ? historyPath : skillAssessmentPath}
        backLabel={preview ? 'Back to Assessment History' : 'Back to Skill Assessment'} headingRef={heading}
      />
      {skills || preview ? (
        <HistoryContent
          key={JSON.stringify([scope, preview])}
          scope={preview ? getSkillWorkspace(profile) : scope} skills={preview ? [...previewSkills, ...historyPreviewSkills] : skills}
          repository={preview ? previewSessionRepository : assessmentSessionRepository}
          source={preview ? previewSource : questionSource} preview={preview} profile={profile}
        />
      ) : <SkillCollectionStatus error={error} retry={retry} />}
    </>
  )
}

function HistoryContent({ scope, skills, repository, source, preview, profile }) {
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState(emptyHistoryFilters)
  const [sort, setSort] = useState('newest')
  const [seeding, setSeeding] = useState(false)
  const [seedError, setSeedError] = useState(false)
  const { records, incompatible, loading, error, reload } = useAssessmentSessionRecords(repository, scope)
  const actions = useAssessmentRecordActions(repository, scope, id => {
    const path = preview ? previewPath : `${skillAssessmentPath}/${assessmentSessionSegment}`
    return `${path}?session=${encodeURIComponent(id)}`
  }, reload)

  async function seed() {
    setSeeding(true)
    setSeedError(false)
    try {
      await seedHistoryPreview(repository, profile, scope)
      await reload()
    } catch {
      setSeedError(true)
      await reload()
    } finally {
      setSeeding(false)
    }
  }

  function changeFilter(name, value) {
    setFilters(previous => ({ ...previous, [name]: value }))
  }

  const { attempts, statistics } = selectAssessmentHistory(records, skills, scope)
  const { invalidDateRange, matches } = queryAssessmentHistory(attempts, search, filters, sort)
  const skillOptions = [...new Map(attempts.filter(attempt => attempt.skill).map(({ skill }) => [skill.id, skill.name]))]
    .sort((a, b) => a[1].localeCompare(b[1]))
  const seeded = records.some(record => record.id === 'history-fixture-1' && record.submission?.status === 'submitted' && record.evaluation)

  return (
    <>
      <section className="skill-profile__panel skill-assessment__setup">
        {preview ? (
          <>
            <h2>Assessment History Development Preview</h2>
            <p className="skill-assessment__fixture-label">Development fixtures · simulated assessment history</p>
            {!loading && !error && !seeded && (
              <button className="skill-assessment__continue" type="button" onClick={seed} disabled={seeding}>
                {seeding ? 'Loading sample attempts…' : 'Load Sample Attempts'}
              </button>
            )}
            {seedError && !seeded && <p role="alert">Some sample attempts could not be loaded. Try loading them again.</p>}
          </>
        ) : (
          <Link className="skill-profile__back" to={`${historyPath}?preview=1`}>Open History Development Preview</Link>
        )}
      </section>
      {loading && <p className="skill-profile__panel" role="status">Loading assessment history…</p>}
      {error && (
        <section className="skill-profile__panel skill-assessment__setup">
          <p role="alert">Unable to load assessment history. Check browser storage and try again.</p>
          <button className="skill-profile__back" type="button" onClick={reload}>Retry</button>
        </section>
      )}
      {!loading && !error && (
        <>
          <SkillMetrics title="Assessment Overview" metrics={[
            { label: 'Total Assessments', value: statistics.total, icon: History },
            { label: 'Completed Assessments', value: statistics.completed, icon: CheckCircle2 },
            { label: 'In Progress Assessments', value: statistics.inProgress, icon: Clock3 },
            { label: 'Awaiting Evaluation', value: statistics.awaiting, icon: Hourglass },
          ]} />
          {incompatible > 0 && <p className="skill-profile__panel" role="status">Some assessment records use an invalid or unsupported format. Those records have been kept.</p>}
          {actions.resumeError && <p className="skill-profile__panel" role="alert">{actions.resumeError}</p>}
          {!attempts.length ? (
            <section className="skill-profile__panel skill-assessment__setup">
              <h2>No assessments yet.</h2>
              <Link className="skill-assessment__continue" to={preview ? previewPath : skillAssessmentPath}>Start an Assessment</Link>
            </section>
          ) : (
            <>
              <section className="skill-profile__panel skill-assessment__setup">
                <h2>Find Assessment Attempts</h2>
                <div className="skill-assessment__history-fields">
                  <label className="skill-profile__field">
                    Search by skill name
                    <span className="skill-profile__search">
                      <Search size={17} aria-hidden="true" />
                      <input type="search" value={search} onChange={event => setSearch(event.target.value)} />
                    </span>
                  </label>
                  <HistorySelect label="Sort by" value={sort} onChange={setSort} options={Object.entries(historySorts)} />
                </div>
                <div className="skill-assessment__history-fields" role="group" aria-label="Assessment filters">
                  <HistorySelect label="Skill" value={filters.skill} onChange={value => changeFilter('skill', value)} options={skillOptions} all="All skills" />
                  <HistorySelect label="Skill category" value={filters.category} onChange={value => changeFilter('category', value)} options={SKILL_CATEGORIES.map(({ id, label }) => [id, label])} all="All categories" />
                  <HistorySelect label="Assessment type" value={filters.type} onChange={value => changeFilter('type', value)} options={ASSESSMENT_TYPES.map(({ id, label }) => [id, label])} all="All types" />
                  <HistorySelect label="Assessment status" value={filters.status} onChange={value => changeFilter('status', value)} options={Object.entries(historyStatuses)} all="All statuses" />
                  <HistorySelect label="Difficulty" value={filters.difficulty} onChange={value => changeFilter('difficulty', value)} options={ASSESSMENT_DIFFICULTIES.map(value => [value, value])} all="All difficulties" />
                  <HistoryDate label="From date" value={filters.from} onChange={value => changeFilter('from', value)} invalid={invalidDateRange} />
                  <HistoryDate label="To date" value={filters.to} onChange={value => changeFilter('to', value)} invalid={invalidDateRange} />
                </div>
                {invalidDateRange && <p id="assessment-history-date-error" role="alert">From date must be on or before To date. The date filter is temporarily ignored.</p>}
                <div className="skill-assessment__session-actions">
                  <button className="skill-profile__back" type="button" disabled={!search} onClick={() => setSearch('')}>Clear Search</button>
                  <button className="skill-profile__back" type="button" disabled={!Object.values(filters).some(Boolean)} onClick={() => setFilters(emptyHistoryFilters)}>Clear Filters</button>
                </div>
              </section>
              <p role="status">{matches.length ? `${matches.length} ${matches.length === 1 ? 'attempt' : 'attempts'}` : 'No matching assessments.'}</p>
              {matches.map(attempt => (
                <HistoryCard key={attempt.record.id} attempt={attempt} source={source} preview={preview} actions={actions} />
              ))}
            </>
          )}
        </>
      )}
      <DiscardAssessmentDialog {...actions.dialog} />
    </>
  )
}

function HistorySelect({ label, value, onChange, options, all }) {
  return (
    <label className="skill-profile__field">
      {label}
      <select value={value} onChange={event => onChange(event.target.value)}>
        {all && <option value="">{all}</option>}
        {options.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  )
}

function HistoryDate({ label, value, onChange, invalid }) {
  return (
    <label className="skill-profile__field">
      {label}
      <input type="date" value={value} onChange={event => onChange(event.target.value)}
        aria-invalid={invalid} aria-describedby={invalid ? 'assessment-history-date-error' : undefined} />
    </label>
  )
}

function HistoryCard({ attempt, source, preview, actions }) {
  const { record, skill, category, status, submitted, date, score, proficiency, progress } = attempt
  const { configuration, elapsedMs } = record.session
  const canResume = !submitted && Boolean(skill) && supportsSavedAssessment(source, record.session)
  const results = assessmentResultsPath(record.id, preview)
  const StatusIcon = status === 'completed' ? CheckCircle2 : submitted ? Hourglass : Clock3

  return (
    <article className="skill-profile__panel skill-assessment__setup">
      <div className="skill-assessment__session-meta">
        <h2>{skill?.name ?? 'Skill unavailable'}</h2>
        <span><StatusIcon size={17} aria-hidden="true" /> {historyStatuses[status]}</span>
      </div>
      <p>{category?.label ?? 'Category unavailable'} · {getAssessmentType(configuration.type).label} · {configuration.difficulty}</p>
      <dl className="skill-assessment__summary">
        <div><dt>Assessment date</dt><dd><time dateTime={date}>{new Date(date).toLocaleDateString()}</time></dd></div>
        <div><dt>Overall score</dt><dd>{score === null ? 'Unavailable' : `${score} / 100`}</dd></div>
        <div><dt>Assessed proficiency</dt><dd>{proficiency ?? 'Unavailable'}</dd></div>
        <div><dt>Answered</dt><dd>{progress.answered} of {progress.total}</dd></div>
        <div><dt>Active elapsed time</dt><dd>{formatAssessmentElapsed(elapsedMs)}</dd></div>
      </dl>
      {!skill && <p>This skill is no longer available in the current profile.</p>}
      {!submitted && skill && !canResume && <p>The original question source is unavailable.</p>}
      <div className="skill-assessment__session-actions">
        {submitted && skill && (
          <>
            <Link className="skill-assessment__continue" to={results}>{status === 'completed' ? 'View Results' : 'View Status'}</Link>
            {status === 'completed' && <Link className="skill-profile__back" to={`${results}&review=1`}>Review Answers</Link>}
          </>
        )}
        {canResume && (
          <button className="skill-assessment__continue" type="button" disabled={actions.resuming} onClick={() => actions.resume(record)}>
            {status === 'submitting' ? 'Recover Submission' : 'Resume Assessment'}
          </button>
        )}
        {!submitted && status !== 'submitting' && (
          <button className="skill-profile__back" type="button" disabled={actions.resuming} onClick={() => actions.select(record, skill)}>
            Discard Assessment
          </button>
        )}
        {status === 'completed' && skill && (
          <Link className="skill-profile__back" to={assessmentRetakePath(record.id, preview)}>Retake Assessment</Link>
        )}
      </div>
    </article>
  )
}
