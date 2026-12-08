import { useState, useEffect } from 'react'
import { useUser } from '../context/UserContext'
import { Link } from 'react-router-dom'
import {
  ArrowLeft, Folder, Plus, Search, Clock,
  Layers, ArrowRight, CheckCircle2, Route, Pencil, Copy, Trash2
} from 'lucide-react'
import CareerRoadmapHeader from '../components/career-roadmap/CareerRoadmapHeader'
import { listSavedRoadmaps, duplicateRoadmap, deleteSavedRoadmap, createRoadmapStorage } from '../services/roadmapRepository.js'
import { calculateRoadmapProgress } from '../features/career-roadmap/models/roadmapResponse.js'
import '../styles/my-roadmaps.css'

const typeLabels = {
  'career-path': 'Career Path',
  'career-transition': 'Career Transition',
  'career-growth': 'Career Growth',
  'custom-roadmap': 'Custom Roadmap'
}

function loadRoadmaps(storage) {
  try {
    return { records: listSavedRoadmaps(storage), error: false }
  } catch {
    return { records: [], error: true }
  }
}

function MyRoadmaps() {
  const { cvWorkspace } = useUser()
  return <MyRoadmapsLibrary
    key={cvWorkspace ?? 'unavailable'}
    workspace={cvWorkspace}
  />
}

function MyRoadmapsLibrary({ workspace }) {
  const [storage] = useState(() =>
    createRoadmapStorage(workspace, import.meta.env.DEV)
  )
  const [result, setResult] = useState(() => loadRoadmaps(storage))

  useEffect(() => {
    function refresh() {
      setResult(loadRoadmaps(storage))
    }
    window.addEventListener('storage', refresh)
    return () => window.removeEventListener('storage', refresh)
  }, [storage])
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('all')
  const [type, setType] = useState('all')
  const [sort, setSort] = useState('recent')
  const [message, setMessage] = useState(null)

  function handleDuplicate(roadmap) {
    try {
      duplicateRoadmap(roadmap.id, storage)
      setResult(loadRoadmaps(storage))
      setMessage({
        success: true,
        text: 'Roadmap duplicated with zero progress.'
      })
    } catch {
      setMessage({
        success: false,
        text: 'Unable to duplicate this roadmap.'
      })
    }
  }

  function handleDelete(roadmap) {
    if (!window.confirm(
      `Permanently delete "${roadmap.title}"?`
    )) return

    try {
      if (!deleteSavedRoadmap(roadmap.id, storage)) {
        throw new Error('Roadmap not found.')
      }
      setResult(loadRoadmaps(storage))
      setMessage({
        success: true,
        text: 'Roadmap deleted.'
      })
    } catch {
      setMessage({
        success: false,
        text: 'Unable to delete this roadmap.'
      })
    }
  }

  const records = result.records
    .filter(record => import.meta.env.DEV ||
      (!record.isDemo && record.roadmap.id !== 'demo-ai-engineer'))
    .map(record => ({
      ...record,
      progress: calculateRoadmapProgress(record.roadmap)
    }))

  const completed = records.filter(
    record => record.progress.status === 'completed'
  ).length

  const active = records.filter(
    record => record.progress.status === 'in-progress'
  ).length

  const visible = records.filter(({ roadmap, progress }) => {
    const text = [
      roadmap.title, roadmap.description, typeLabels[roadmap.type]
    ].join(' ').toLowerCase()

    return text.includes(query.trim().toLowerCase()) &&
      (filter === 'all' || progress.status === filter) &&
      (type === 'all' || roadmap.type === type)
  }).sort((a, b) => {
    if (sort === 'title') {
      return a.roadmap.title.localeCompare(b.roadmap.title)
    }
    if (sort === 'progress') {
      return b.progress.percentage - a.progress.percentage
    }
    return Date.parse(b.updatedAt) - Date.parse(a.updatedAt)
  })

  return (
    <div className="my-roadmaps-page">
      <CareerRoadmapHeader />
      <main className="mr-main">
        <Link className="mr-back" to="/roadmap">
          <ArrowLeft size={18} /> Back to AI Career Roadmap
        </Link>

        <section className="mr-hero">
          <div>
            <Folder size={30} aria-hidden="true" />
            <h1>My Roadmaps</h1>
            <p>Manage your plans and continue your career journey.</p>
          </div>
          <Link className="mr-create" to="/roadmap/generator">
            <Plus size={20} /> Create Roadmap
          </Link>
        </section>

        {!result.error && (
          <div className="mr-stats">
            {[
              ['Total Roadmaps', records.length, Folder],
              ['Active', active, Route],
              ['Saved', records.length - active - completed, Clock],
              ['Completed', completed, CheckCircle2]
            ].map(([label, count, Icon]) => (
              <article key={label}>
                <Icon size={23} aria-hidden="true" />
                <strong>{count}</strong>
                <span>{label}</span>
              </article>
            ))}
          </div>
        )}

        <section className="mr-library">
          <h2>Your Roadmaps</h2>
          {message && (
            <div className="mr-message"
              role={message.success ? 'status' : 'alert'}>
              <span>{message.text}</span>
              <button type="button"
                onClick={() => setMessage(null)}>
                Dismiss
              </button>
            </div>
          )}
          <p>Roadmaps saved in this browser workspace. Account sync is not available yet.</p>

          {result.error ? (
            <div className="mr-empty" role="alert">
              <h3>Unable to load your roadmaps</h3>
              <p>Your stored data has not been changed.</p>
              <button onClick={() => setResult(loadRoadmaps(storage))}>Try Again</button>
            </div>
          ) : (
            <>
              <div className="mr-filters">
                <label>
                  Search
                  <span className="mr-search">
                    <Search size={18} aria-hidden="true" />
                    <input value={query} placeholder="Search roadmaps..."
                      onChange={event => setQuery(event.target.value)} />
                  </span>
                </label>
                <label>
                  Status
                  <select value={filter} onChange={event => setFilter(event.target.value)}>
                    <option value="all">All statuses</option>
                    <option value="not-started">Saved</option>
                    <option value="in-progress">Active</option>
                    <option value="completed">Completed</option>
                  </select>
                </label>
                <label>
                  Roadmap Type
                  <select value={type} onChange={event => setType(event.target.value)}>
                    <option value="all">All types</option>
                    {Object.entries(typeLabels).map(([value, label]) => (
                      <option key={value} value={value}>{label}</option>
                    ))}
                  </select>
                </label>
                <label>
                  Sort by
                  <select value={sort} onChange={event => setSort(event.target.value)}>
                    <option value="recent">Recently updated</option>
                    <option value="title">Name A–Z</option>
                    <option value="progress">Highest progress</option>
                  </select>
                </label>
              </div>

              <p role="status">{visible.length} of {records.length} roadmaps</p>

              <div className="mr-grid">
                {visible.map(({ roadmap, progress, updatedAt, isDemo }) => (
                  <article className="mr-card" key={roadmap.id}>
                    <div className="mr-card-top">
                      <Route size={24} aria-hidden="true" />
                      <span className="mr-status">
                        {progress.status === 'completed' ? 'Completed' :
                          progress.status === 'in-progress' ? 'Active' : 'Saved'}
                      </span>
                    </div>
                    <small>{typeLabels[roadmap.type]}</small>
                    {(isDemo || roadmap.id === 'demo-ai-engineer') && <small>Development demo</small>}
                    <h3>{roadmap.title}</h3>
                    <p>{roadmap.description}</p>
                    <div className="mr-meta">
                      <span><Clock size={16} /> {roadmap.duration}</span>
                      <span><Layers size={16} /> {roadmap.phases.length} phases</span>
                    </div>
                    <div className="mr-progress-label">
                      <span>Progress</span>
                      <strong>{progress.percentage}%</strong>
                    </div>
                    <progress aria-label={roadmap.title + ' progress'}
                      max={100} value={progress.percentage} />
                    <small>{progress.completedTasks} of {progress.totalTasks} tasks completed</small>
                    <small>Updated {new Date(updatedAt).toLocaleDateString()}</small>
                    <Link className="mr-open"
                      to={'/roadmap/generated?saved=' + encodeURIComponent(roadmap.id)}>
                      Open Roadmap <ArrowRight size={18} />
                    </Link>

                    <div className="mr-card-actions">
                      <Link to={'/roadmap/generated?saved=' +
                        encodeURIComponent(roadmap.id) + '&edit=1'}>
                        <Pencil size={16} /> Edit
                      </Link>
                      <button type="button"
                        onClick={() => handleDuplicate(roadmap)}>
                        <Copy size={16} /> Duplicate
                      </button>
                      <button type="button" className="mr-delete"
                        onClick={() => handleDelete(roadmap)}>
                        <Trash2 size={16} /> Delete
                      </button>
                    </div>
                  </article>
                ))}
              </div>

              {!visible.length && (
                <div className="mr-empty">
                  <Folder size={38} aria-hidden="true" />
                  <h3>{records.length ? 'No matching roadmaps' : 'Your journey starts here'}</h3>
                  {records.length ? (
                    <button onClick={() => {
                      setQuery('')
                      setFilter('all')
                      setType('all')
                    }}>Clear Filters</button>
                  ) : (
                    <Link className="mr-create" to="/roadmap/generator">
                      Create Your First Roadmap
                    </Link>
                  )}
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  )
}

export default MyRoadmaps
