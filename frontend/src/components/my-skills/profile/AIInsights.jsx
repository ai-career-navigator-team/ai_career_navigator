import { Brain, Compass, ListOrdered, Sparkles, Star, Target, TrendingUp } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { aiInsightsService } from '../../../services/aiInsightsService.js'
import { buildAIInsightsInput, getAIInsightsState } from './aiInsightsModel.js'

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' })

const states = {
  'profile-loading': ['Loading skill profile', 'Retrieving your saved skills.'],
  'profile-unavailable': ['Skill profile unavailable', 'Retry loading your saved skills to continue.'],
  empty: ['Your skill profile is empty', 'Add a skill in My Skills to get started.'],
  insufficient: ['More skill information needed', 'Add a skill name, category and proficiency before generating insights.'],
  'not-generated': ['Insights not generated', 'Generate insights when you are ready.'],
  loading: ['Generating insights', 'Your skill profile is being analyzed.'],
  failed: ['Generation failed', 'The latest request could not be completed.'],
  outdated: ['Insights are outdated', 'Your profile data has changed since these insights were generated.'],
  unavailable: ['AI service unavailable', 'Insights can be generated when the AI service is connected.'],
}

const sections = [
  { title: 'Skill Profile Analysis', icon: Brain, description: 'A summary of your skill profile.' },
  { title: 'Key Strengths', icon: Star, description: 'Skills that stand out in your profile.', field: 'strengths' },
  { title: 'Areas for Improvement', icon: TrendingUp, description: 'Existing skills you could develop further.', field: 'improvements' },
  { title: 'Skill Recommendations', icon: Compass, description: 'Additional skills to consider.', field: 'recommendedSkills' },
  { title: 'Learning Priorities', icon: ListOrdered, description: 'What to focus on first.', field: 'learningPriorities', ordered: true },
]

function InsightSection({ section, result }) {
  const { title, icon: Icon, description, field, ordered } = section
  const List = ordered ? 'ol' : 'ul'
  const items = result?.[field]

  return (
    <div className="skill-insights__section">
      <Icon size={17} aria-hidden="true" />
      <div>
        <h3>{title}</h3>
        <p>{description}</p>
        {result && (field ? (
          items?.length ? (
            <List>
              {items.map((item, index) => (
                <li key={index}><strong>{item.title}</strong> {item.explanation}</li>
              ))}
            </List>
          ) : <p>No items were identified.</p>
        ) : <p>{result.analysisSummary}</p>)}
      </div>
    </div>
  )
}

export default function AIInsights({
  scope, skills, careerGoal, storageError, savedResponse, service = aiInsightsService, developmentPath,
}) {
  const titleId = useId()
  const statusId = useId()
  const activeRequest = useRef(null)
  const [request, setRequest] = useState(null)
  const [generated, setGenerated] = useState(null)
  const input = skills ? buildAIInsightsInput(scope, skills, careerGoal) : null
  const available = typeof service.generate === 'function'
  const response = generated?.scope === scope ? generated : savedResponse
  const { state, result } = getAIInsightsState(input, response, {
    available,
    pending: request?.scope === scope && request.status === 'pending',
    failed: request?.scope === scope && request.revision === input?.skillCollectionRevision && request.status === 'failed',
    storageError,
  })
  const message = states[state]
  const blocked = ['profile-loading', 'profile-unavailable', 'empty', 'insufficient', 'loading'].includes(state)
  const canGenerate = available && !blocked
  const loading = state === 'loading'
  const updatedAt = result?.generatedAt ? new Date(result.generatedAt) : null
  const hasTimestamp = updatedAt && Number.isFinite(updatedAt.getTime())
  const staleResult = result && result.skillCollectionRevision !== input.skillCollectionRevision

  useEffect(() => () => {
    activeRequest.current?.abort()
    activeRequest.current = null
  }, [scope])

  async function generate() {
    if (!canGenerate || activeRequest.current) return
    const controller = new AbortController()
    const revision = input.skillCollectionRevision
    activeRequest.current = controller
    setRequest({ scope, revision, status: 'pending' })

    try {
      const next = await service.generate(input, { signal: controller.signal })
      if (controller.signal.aborted) return
      if (next?.status !== 'succeeded' || next.scope !== scope || next.skillCollectionRevision !== revision) {
        throw new Error('Invalid insights response')
      }
      setGenerated(next)
      setRequest(null)
    } catch {
      if (!controller.signal.aborted) setRequest({ scope, revision, status: 'failed' })
    } finally {
      if (activeRequest.current === controller) activeRequest.current = null
    }
  }

  return (
    <section className="skill-profile__panel skill-insights" aria-labelledby={titleId}>
      <header className="skill-profile__feature">
        <span className="skill-profile__icon"><Sparkles size={22} aria-hidden="true" /></span>
        <div>
          <h2 id={titleId}>AI Insights</h2>
          <p>Discover your strengths and areas for improvement.</p>
        </div>
      </header>

      <div id={statusId} className="skill-insights__status" role="status">
        {message && <p><strong>{message[0]}</strong> {message[1]}</p>}
        {state === 'succeeded' && <p>Insights are ready.</p>}
        {staleResult && state !== 'outdated' && <p>The results shown are outdated.</p>}
        {!available && (result || state === 'failed') && <p>Generation is unavailable until the AI service is connected.</p>}
      </div>

      <div className="skill-insights__sections" aria-busy={loading}>
        {sections.map(section => <InsightSection key={section.title} section={section} result={result} />)}
      </div>

      <p className="skill-insights__note">Self-reported proficiency is listed separately from assessment results.</p>
      <p className="skill-insights__updated">
        <strong>Last Updated</strong>{' '}
        {hasTimestamp
          ? <time dateTime={result.generatedAt}>{dateFormat.format(updatedAt)}</time>
          : '—'}
      </p>
      <div className="skill-insights__actions">
        <button
          type="button"
          onClick={generate}
          disabled={!canGenerate && !(available && loading)}
          aria-disabled={available && loading ? true : undefined}
          aria-describedby={statusId}
        >
          {result ? 'Regenerate Insights' : 'Generate AI Insights'}
        </button>
        {developmentPath ? <Link to={developmentPath}>View Skill Development</Link> : (
          <button type="button" disabled aria-describedby={`${titleId}-development`}>
            <Target size={15} aria-hidden="true" /> View Skill Development
          </button>
        )}
      </div>
      {!developmentPath && <p id={`${titleId}-development`} className="skill-insights__note">Skill Development is currently unavailable.</p>}
    </section>
  )
}
