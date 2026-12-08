
import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowLeft, ArrowRight, TrendingUp,
  Route, CheckCircle2, ListChecks, Clock
} from 'lucide-react'
import { useUser } from '../context/UserContext'
import CareerRoadmapHeader from '../components/career-roadmap/CareerRoadmapHeader'
import {
  createRoadmapStorage,
  listSavedRoadmaps
} from '../services/roadmapRepository.js'
import { isCVWorkspaceActive } from '../services/cvWorkspace.js'
import { summarizeSavedRoadmaps, selectProgressRecords } from '../features/career-roadmap/models/roadmapProgress.js'
import ProgressInsights from '../components/career-roadmap/ProgressInsights'
import '../styles/my-progress.css'

function loadProgress(workspace, includeDemo = false) {
  try {
    if (!isCVWorkspaceActive(workspace)) {
      throw new Error('Workspace unavailable.')
    }

    const storage = createRoadmapStorage(
      workspace, import.meta.env.DEV
    )

    const records = selectProgressRecords(
      listSavedRoadmaps(storage),
      import.meta.env.DEV && includeDemo
    )

    return {
      data: summarizeSavedRoadmaps(records),
      error: false
    }
  } catch {
    return { data: null, error: true }
  }
}

export default function MyProgress() {
  const { cvWorkspace } = useUser()

  return <ProgressDashboard
    key={cvWorkspace ?? 'unavailable'}
    workspace={cvWorkspace}
  />
}

function ProgressDashboard({ workspace }) {
  const [includeDemo, setIncludeDemo] = useState(false)
  const [result, setResult] = useState(
    () => loadProgress(workspace)
  )

  function changeDemoVisibility(checked) {
    setIncludeDemo(checked)
    setResult(loadProgress(workspace, checked))
  }

  useEffect(() => {
    function refresh() {
      setResult(loadProgress(workspace, includeDemo))
    }

    function onVisibilityChange() {
      if (document.visibilityState === 'visible') {
        refresh()
      }
    }

    window.addEventListener('storage', refresh)
    window.addEventListener('focus', refresh)
    window.addEventListener('pageshow', refresh)
    document.addEventListener(
      'visibilitychange', onVisibilityChange
    )

    return () => {
      window.removeEventListener('storage', refresh)
      window.removeEventListener('focus', refresh)
      window.removeEventListener('pageshow', refresh)
      document.removeEventListener(
        'visibilitychange', onVisibilityChange
      )
    }
  }, [workspace, includeDemo])

  const data = result.data

  return (
    <div className="mp-page">
      <CareerRoadmapHeader />

      <main className="mp-main">
        <Link className="mp-back" to="/roadmap">
          <ArrowLeft size={18} /> Back to AI Career Roadmap
        </Link>

        <section className="mp-hero">
          <TrendingUp size={34} aria-hidden="true" />
          <h1>My Progress</h1>
          <p>Track your achievements and keep moving toward your career goals.</p>
        </section>

        <div className="mp-toolbar">
          <div>
            <strong>Saved Progress</strong>
            <p>Save changes in your roadmaps to update this dashboard.</p>
            <small>Local browser workspace only. Account sync is not connected.</small>
          </div>

          <button
            className="mp-refresh"
            onClick={() => setResult(
              loadProgress(workspace, includeDemo)
            )}
          >
            Refresh Progress
          </button>

          {import.meta.env.DEV && (
            <label className="mp-demo-toggle">
              <input
                type="checkbox"
                checked={includeDemo}
                onChange={event =>
                  changeDemoVisibility(event.target.checked)
                }
              />
              Include development demos
            </label>
          )}
        </div>

        {includeDemo && import.meta.env.DEV && (
          <p className="mp-demo-notice" role="status">
            Development preview: statistics may include demo roadmaps.
          </p>
        )}

        {result.error ? (
          <section className="mp-panel" role="alert">
            <h2>Unable to load your progress</h2>
            <p>Your saved data has not been changed.</p>
            <button className="mp-button"
              onClick={() => setResult(loadProgress(workspace, includeDemo))}>
              Try Again
            </button>
          </section>
        ) : (
          <>
            <div className="mp-stats">
              {[
                ['Total Roadmaps', data.totalRoadmaps, Route],
                ['Completed Roadmaps', data.completedRoadmaps, CheckCircle2],
                ['Completed Tasks', data.completedTasks, ListChecks],
                ['Active Roadmaps', data.activeRoadmaps, Clock]
              ].map(([label, value, Icon]) => (
                <article className="mp-stat" key={label}>
                  <Icon size={24} aria-hidden="true" />
                  <strong>{value}</strong>
                  <span>{label}</span>
                </article>
              ))}
            </div>

            <section className="mp-panel">
              <div className="mp-heading">
                <h2>Overall Progress</h2>
                <strong>{data.percentage}%</strong>
              </div>

              <progress
                aria-label="Overall task completion"
                max={100}
                value={data.percentage}
              />

              <p>{data.completedTasks} of {data.totalTasks} tasks completed</p>
              <small>Based on your saved roadmaps in this browser workspace.</small>
            </section>

            <ProgressInsights data={data} />

            <section className="mp-panel">
              <div className="mp-heading">
                <h2>Roadmap Progress</h2>
                <Link to="/roadmap/my-roadmaps">My Roadmaps</Link>
              </div>

              {!data.roadmaps.length ? (
                <div className="mp-empty">
                  <Route size={36} aria-hidden="true" />
                  <h3>Start your career journey</h3>
                  <p>Create and save a roadmap to track your progress.</p>
                  <Link className="mp-button" to="/roadmap/generator">
                    Create Roadmap
                  </Link>
                </div>
              ) : (
                <div className="mp-roadmaps">
                  {data.roadmaps.map(({ roadmap, progress, isDemo }) => (
                    <article className="mp-roadmap" key={roadmap.id}>
                      <div className="mp-heading">
                        <h3>{roadmap.title}</h3>
                        <strong>{progress.percentage}%</strong>
                      </div>

                      {(isDemo || roadmap.id === 'demo-ai-engineer') &&
                        <small>Development demo</small>}

                      <progress
                        aria-label={roadmap.title + ' progress'}
                        max={100}
                        value={progress.percentage}
                      />

                      <p>{progress.completedTasks} of {progress.totalTasks} tasks completed</p>

                      <Link to={'/roadmap/generated?saved=' +
                        encodeURIComponent(roadmap.id)}>
                        Open Roadmap <ArrowRight size={16} />
                      </Link>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  )
}
