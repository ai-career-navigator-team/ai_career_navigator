import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { useUser } from '../../context/UserContext'
import { isCVWorkspaceActive } from '../../services/cvWorkspace'
import LearningHubNavigation from './LearningHubNavigation'
import { learningPaths, resources } from './learningCatalog'
import './learning-hub.css'
import './learning-sections.css'

const hub = '/learning-hub'
const sections = {
  explore: 'Explore Learning',
  'my-learning': 'My Learning',
  paths: 'Learning Paths',
  projects: 'Practice Projects',
  saved: 'Saved Resources',
  certificates: 'Certificates',
}
const levels = ['Beginner', 'Intermediate']
const types = [...new Set(resources.map(resource => resource.type))]

function readLearning(key) {
  const stored = localStorage.getItem(key)
  if (stored === null) return { saved: [], started: [], completed: [], certificates: [] }
  const state = JSON.parse(stored)
  if (!state || !['saved', 'started', 'completed', 'certificates'].every(field => Array.isArray(state[field]))) {
    throw new Error('Invalid learning data')
  }
  return state
}

export default function LearningSection() {
  const { section } = useParams()
  const { cvWorkspace } = useUser()
  if (!Object.hasOwn(sections, section)) return <Navigate to="/404" replace />
  if (!isCVWorkspaceActive(cvWorkspace)) return <p role="alert">Workspace unavailable.</p>
  return <LearningWorkspace key={cvWorkspace} workspace={cvWorkspace} section={section} />
}

function LearningWorkspace({ workspace, section }) {
  const storageKey = `ai-carrer:learning:v1:${workspace}`
  const [state, setState] = useState(() => {
    try { return readLearning(storageKey) } catch { return null }
  })
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [level, setLevel] = useState('')
  const [type, setType] = useState('')

  function update(change) {
    try {
      if (!isCVWorkspaceActive(workspace)) throw new Error('Inactive workspace')
      const next = change(readLearning(storageKey))
      localStorage.setItem(storageKey, JSON.stringify(next))
      setState(next)
      setError('')
      return true
    } catch {
      setError('Could not save your changes on this device.')
      return false
    }
  }

  function toggleSaved(id) {
    update(current => ({
      ...current,
      saved: current.saved.includes(id) ? current.saved.filter(item => item !== id) : [...current.saved, id],
    }))
  }

  function progress(id, completed) {
    update(current => ({
      ...current,
      started: current.started.includes(id) ? current.started : [...current.started, id],
      completed: completed
        ? [...new Set([...current.completed, id])]
        : current.completed.filter(item => item !== id),
    }))
  }

  function addCertificate(event) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    const title = fields.get('title').trim()
    const issuer = fields.get('issuer').trim()
    if (!title || !issuer) {
      setError('Enter a certificate name and issuer.')
      return
    }
    const certificate = { id: crypto.randomUUID(), title, issuer, date: fields.get('date') }
    if (update(current => ({ ...current, certificates: [...current.certificates, certificate] }))) {
      event.currentTarget.reset()
    }
  }

  function renderResource(resource) {
    return <ResourceCard key={resource.id} resource={resource} state={state} onSave={toggleSaved} onProgress={progress} />
  }

  let items = resources
  if (section === 'explore') {
    const term = query.trim().toLowerCase()
    items = resources.filter(item =>
      (!level || item.level === level) &&
      (!type || item.type === type) &&
      `${item.title} ${item.description}`.toLowerCase().includes(term))
  }
  if (section === 'projects') items = resources.filter(item => item.type === 'Project')
  if (section === 'saved') items = resources.filter(item => state?.saved.includes(item.id))
  if (section === 'my-learning') items = resources.filter(item => state?.started.includes(item.id))
  const emptyMessages = {
    explore: 'No resources match your filters.',
    saved: 'No saved resources yet. Save one from Explore Learning.',
    'my-learning': 'Start a resource to see and track it here.',
  }

  return (
    <div className="learning-hub learning-sections">
      <div className="learning-sections-header"><LearningHubNavigation /></div>
      <main className="learning-hub-content">
        <Link to={hub}>← Learning Hub</Link>
        <h1>{sections[section]}</h1>
        <nav aria-label="Learning sections" className="learning-section-links">
          {Object.entries(sections).map(([slug, title]) => (
            <Link key={slug} to={`${hub}/${slug}`} aria-current={section === slug ? 'page' : undefined}>{title}</Link>
          ))}
        </nav>
        {error && <p role="alert">{error}</p>}
        {!state ? <p role="alert">Your learning data is unavailable on this device.</p> : (
          <>
            {section === 'explore' && (
              <div className="learning-section-filters">
                <label>Search resources<input type="search" value={query} onChange={event => setQuery(event.target.value)} /></label>
                <label><span id="learning-filter-type">Type</span><select aria-labelledby="learning-filter-type" value={type} onChange={event => setType(event.target.value)}>
                  <option value="">All types</option>
                  {types.map(item => <option key={item}>{item}</option>)}
                </select></label>
                <label><span id="learning-filter-level">Level</span><select aria-labelledby="learning-filter-level" value={level} onChange={event => setLevel(event.target.value)}>
                  <option value="">All levels</option>
                  {levels.map(item => <option key={item}>{item}</option>)}
                </select></label>
              </div>
            )}
            {section === 'paths' ? learningPaths.map(path => (
              <section className="learning-path" key={path.title}>
                <h2>{path.title}</h2>
                <p>{path.steps.filter(id => state.completed.includes(id)).length} of {path.steps.length} activities completed</p>
                <ol>{path.steps.map(id => <li key={id}>{renderResource(resources.find(item => item.id === id))}</li>)}</ol>
              </section>
            )) : section === 'certificates' ? (
              <section className="learning-section-panel">
                <h2>Add an earned certificate</h2>
                <p>Keep a personal record of certificates you earned elsewhere.</p>
                <form className="learning-section-filters" onSubmit={addCertificate}>
                  <label>Certificate name<input name="title" required maxLength="120" /></label>
                  <label>Issuer<input name="issuer" required maxLength="120" /></label>
                  <label>Date earned<input name="date" type="date" /></label>
                  <button type="submit">Add certificate</button>
                </form>
                <h2>My certificates</h2>
                {state.certificates.length ? (
                  <ul>{state.certificates.map(item => <li key={item.id}><strong>{item.title}</strong> · {item.issuer}{item.date && <> · <time dateTime={item.date}>{item.date}</time></>}</li>)}</ul>
                ) : <p>No certificates recorded yet.</p>}
              </section>
            ) : (
              <>
                {section === 'my-learning' && <p>{items.filter(item => state.completed.includes(item.id)).length} of {items.length} started activities completed</p>}
                {items.length === 0 ? <p>{emptyMessages[section]}</p> : <div className="learning-section-grid">{items.map(renderResource)}</div>}
              </>
            )}
          </>
        )}
      </main>
    </div>
  )
}

function ResourceCard({ resource, state, onSave, onProgress }) {
  const saved = state.saved.includes(resource.id)
  const started = state.started.includes(resource.id)
  const complete = state.completed.includes(resource.id)

  return (
    <article className="learning-section-panel">
      <h3>{resource.title}</h3>
      <p className="learning-resource-meta">{resource.type} · {resource.level} · {resource.minutes} min</p>
      <p>{resource.description}</p>
      <details>
        <summary>{resource.type === 'Project' ? 'Project brief' : 'Activity instructions'}</summary>
        <ol>{resource.steps.map(step => <li key={step}>{step}</li>)}</ol>
      </details>
      <div className="learning-section-buttons">
        <button type="button" onClick={() => onSave(resource.id)}>{saved ? 'Remove from saved' : 'Save resource'}</button>
        <button type="button" onClick={() => onProgress(resource.id, started && !complete)}>
          {complete ? 'Reopen activity' : started ? 'Mark complete' : 'Start learning'}
        </button>
      </div>
    </article>
  )
}
