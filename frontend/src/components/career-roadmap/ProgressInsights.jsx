
import { Link } from 'react-router-dom'
import {
  CheckCircle2, Clock, Target, ListChecks
} from 'lucide-react'
import {
  calculateMilestoneProgress
} from '../../features/career-roadmap/models/roadmapResponse.js'

const formatHours = value =>
  new Intl.NumberFormat('en', {
    maximumFractionDigits: 2
  }).format(value)

export default function ProgressInsights({ data }) {
  const statuses = [
    ['Completed', data.completedTasks, 'completed'],
    ['In Progress', data.inProgressTasks, 'active'],
    ['Not Started', data.notStartedTasks, 'pending']
  ]

  const milestonePercentage = data.totalMilestones
    ? data.completedMilestones / data.totalMilestones * 100
    : 0

  const hoursPercentage = data.totalHours
    ? Math.min(100, data.completedHours / data.totalHours * 100)
    : 0

  return (
    <>
      <div className="mp-insights-grid">
        <section className="mp-panel">
          <div className="mp-heading">
            <h2>Task Completion</h2>
            <ListChecks size={22} aria-hidden="true" />
          </div>

          <div className="mp-task-chart" aria-hidden="true">
            {statuses.map(([label, count, status]) => (
              <div
                key={label}
                className={'mp-segment mp-' + status}
                style={{
                  width: data.totalTasks
                    ? count / data.totalTasks * 100 + '%'
                    : '0%'
                }}
              />
            ))}
          </div>

          <div className="mp-chart-legend">
            {statuses.map(([label, count, status]) => (
              <div key={label} className="mp-legend-row">
                <span className={'mp-dot mp-' + status}
                  aria-hidden="true" />
                <span>{label}</span>
                <strong>{count}</strong>
              </div>
            ))}
          </div>
        </section>

        <section className="mp-panel">
          <div className="mp-heading">
            <h2>Milestones</h2>
            <Target size={22} aria-hidden="true" />
          </div>

          <div className="mp-big-number">
            {data.completedMilestones}
            <small> / {data.totalMilestones}</small>
          </div>

          <progress
            aria-label="Milestones completed"
            max={100}
            value={milestonePercentage}
          />

          <p>Milestones achieved</p>
        </section>

        <section className="mp-panel">
          <div className="mp-heading">
            <h2>Learning Hours</h2>
            <Clock size={22} aria-hidden="true" />
          </div>

          <div className="mp-big-number">
            {formatHours(data.completedHours)}
            <small> h</small>
          </div>

          <progress
            aria-label="Estimated hours of completed tasks"
            max={100}
            value={hoursPercentage}
          />

          <div className="mp-legend-row">
            <span>Estimated total</span>
            <strong>{formatHours(data.totalHours)} h</strong>
          </div>

          <div className="mp-legend-row">
            <span>Estimated remaining</span>
            <strong>{formatHours(data.remainingHours)} h</strong>
          </div>

          <small>Task estimates, not recorded study time.</small>
        </section>
      </div>

      <section className="mp-panel">
        <div className="mp-heading">
          <h2>Milestone Tracking</h2>
          <CheckCircle2 size={22} aria-hidden="true" />
        </div>

        {!data.roadmaps.length ? (
          <p>Your milestones will appear here after saving a roadmap.</p>
        ) : (
          <div className="mp-milestone-list">
            {data.roadmaps.map(({ roadmap, isDemo }) => (
              <details key={roadmap.id} className="mp-milestone-group">
                <summary>
                  {roadmap.title}
                  {(isDemo || roadmap.id === 'demo-ai-engineer') &&
                    <small> (Development demo)</small>}
                </summary>

                {roadmap.phases.map(phase => (
                  <div key={phase.id} className="mp-phase">
                    <h3>{phase.title}</h3>

                    {phase.milestones.map(milestone => {
                      const progress = calculateMilestoneProgress(milestone)

                      return (
                        <div key={milestone.id} className="mp-milestone">
                          <div className="mp-legend-row">
                            <span>{milestone.title}</span>
                            <strong>{progress.percentage}%</strong>
                          </div>

                          <progress
                            aria-label={milestone.title + ' completion'}
                            max={100}
                            value={progress.percentage}
                          />

                          <small>
                            {progress.completedTasks} / {progress.totalTasks}
                            {' tasks completed'}
                          </small>
                        </div>
                      )
                    })}
                  </div>
                ))}

                <Link className="mp-button"
                  to={'/roadmap/generated?saved=' +
                    encodeURIComponent(roadmap.id)}>
                  Manage Tasks
                </Link>
              </details>
            ))}
          </div>
        )}
      </section>
    </>
  )
}
