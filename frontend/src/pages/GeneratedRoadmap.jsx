import { useState } from 'react'
import {
  ArrowLeft,
  ChevronsDown,
  ChevronsUp,
  Sparkles,
  CalendarDays,
  Clock,
  Layers,
  Flag,
  ListChecks,
  BookOpen,
  CheckCircle2,
  Circle,
  TrendingUp,
  Bookmark,
  Pencil,
  RefreshCw,
  FileDown
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import CareerRoadmapHeader from '../components/career-roadmap/CareerRoadmapHeader'
import TaskLearningResources from '../components/career-roadmap/TaskLearningResources'
import {
  validateRoadmapResponse,
  calculateRoadmapHours,
  calculateRoadmapProgress,
  getRoadmapTasks,
  TASK_STATUS,
  updateRoadmapTaskStatus
} from '../features/career-roadmap/models/roadmapResponse.js'
import mascot from '../assets/mascot.webp'
import { demoRoadmap } from '../features/career-roadmap/fixtures/demoRoadmap.js'
import '../styles/generated-roadmap.css'

const taskStatusOptions = [
  { value: TASK_STATUS.NOT_STARTED, label: 'Not Started', icon: Circle },
  { value: TASK_STATUS.IN_PROGRESS, label: 'In Progress', icon: Clock },
  { value: TASK_STATUS.COMPLETED, label: 'Completed', icon: CheckCircle2 }
]

function GeneratedRoadmap() {
  const { key, state, search } = useLocation()

  const isDemo =
    import.meta.env.DEV &&
    new URLSearchParams(search).get('preview') === 'demo'

  return (
    <GeneratedRoadmapSession
      key={key}
      initialRoadmap={isDemo ? demoRoadmap : state?.roadmap}
      isDemo={isDemo}
    />
  )
}

function GeneratedRoadmapSession({ initialRoadmap, isDemo }) {
  const [roadmap, setRoadmap] = useState(initialRoadmap)

  const changeTaskStatus = (taskId, status) => {
    setRoadmap(previous => updateRoadmapTaskStatus(previous, taskId, status))
  }

  const isValid = validateRoadmapResponse(roadmap).length === 0

  const [expandedPhases, setExpandedPhases] = useState({})

  const phaseIds = isValid
    ? roadmap.phases.map(phase => phase.id)
    : []

  const expandedCount = phaseIds.filter(
    id => expandedPhases[id]
  ).length

  const expandAllPhases = () => {
    setExpandedPhases(
      Object.fromEntries(phaseIds.map(id => [id, true]))
    )
  }

  const collapseAllPhases = () => {
    setExpandedPhases({})
  }

  const togglePhase = (phaseId, isOpen) => {
    setExpandedPhases(previous => {
      if (Boolean(previous[phaseId]) === isOpen) {
        return previous
      }

      return {
        ...previous,
        [phaseId]: isOpen
      }
    })
  }

  const tasks = isValid ? getRoadmapTasks(roadmap) : []

  const progress = isValid
    ? calculateRoadmapProgress(roadmap)
    : null

  const progressStatistics = [
    {
      label: 'Completed',
      value: progress?.completedTasks ?? '—',
      icon: CheckCircle2,
      color: 'green'
    },
    {
      label: 'In Progress',
      value: progress?.inProgressTasks ?? '—',
      icon: Clock,
      color: 'yellow'
    },
    {
      label: 'Not Started',
      value: progress
        ? progress.totalTasks -
          progress.completedTasks -
          progress.inProgressTasks
        : '—',
      icon: Circle,
      color: 'blue'
    }
  ]


  const actions = [
    {
      label: 'Save Roadmap',
      description: 'Keep your personalized plan',
      icon: Bookmark,
      primary: true
    },
    {
      label: 'Edit Roadmap',
      description: 'Customize your learning path',
      icon: Pencil
    },
    {
      label: 'Regenerate',
      description: 'Create an alternative plan',
      icon: RefreshCw
    },
    {
      label: 'Export PDF',
      description: 'Download your roadmap',
      icon: FileDown
    }
  ]

  const statistics = [
    {
      label: 'Estimated Duration',
      value: isValid ? roadmap.duration : '—',
      icon: CalendarDays,
      color: 'purple'
    },
    {
      label: 'Learning Hours',
      value: isValid
        ? `${Number(calculateRoadmapHours(roadmap).toFixed(2))} h`
        : '—',
      icon: Clock,
      color: 'yellow'
    },
    {
      label: 'Learning Phases',
      value: isValid ? roadmap.phases.length : '—',
      icon: Layers,
      color: 'blue'
    },
    {
      label: 'Milestones',
      value: isValid
        ? roadmap.phases.reduce(
            (total, phase) => total + phase.milestones.length,
            0
          )
        : '—',
      icon: Flag,
      color: 'green'
    },
    {
      label: 'Learning Tasks',
      value: isValid ? tasks.length : '—',
      icon: ListChecks,
      color: 'purple'
    },
    {
      label: 'Learning Resources',
      value: isValid
        ? tasks.reduce(
            (total, task) => total + task.resources.length,
            0
          )
        : '—',
      icon: BookOpen,
      color: 'orange'
    }
  ]


  return (
    <div className="generated-roadmap-page">
      <CareerRoadmapHeader />

      <main className="generated-roadmap-main">

        <Link
          to="/roadmap/generator"
          className="generated-roadmap-back"
        >
          <ArrowLeft size={18} />
          Back to Generator
        </Link>

        {isDemo && (
          <div
            className="generated-roadmap-preview"
            role="status"
          >
            Development Preview — Demonstration data.
            This roadmap was not generated by AI.
          </div>
        )}

        {!isValid && (
          <div className="generated-roadmap-preview">
            Design preview — no AI-generated roadmap loaded.
          </div>
        )}

        <section className="generated-roadmap-hero">

          <div className="generated-roadmap-hero-content">

            <div className="generated-roadmap-label">
              <Sparkles size={17} />
              YOUR PERSONALIZED ROADMAP
            </div>

            <h1>
              {isValid
                ? roadmap.title
                : 'Your future starts with a plan.'}
            </h1>

            <p>
              {isValid
                ? roadmap.description
                : 'Turn your ambitions into achievements with a clear and personalized learning journey.'}
            </p>

          </div>

          <img
            src={mascot}
            alt=""
            className="generated-roadmap-mascot"
          />

        </section>

        <section className="generated-roadmap-section">
          <h2>Roadmap Overview</h2>
          <p>
            Understand your journey, goals and learning commitment.
          </p>

          <div className="generated-roadmap-statistics">
            {statistics.map(stat => {
              const Icon = stat.icon

              return (
                <article
                  key={stat.label}
                  className="generated-roadmap-stat-card"
                >
                  <div
                    className={`generated-roadmap-stat-icon ${stat.color}`}
                  >
                    <Icon size={23} aria-hidden="true" />
                  </div>

                  <strong>{stat.value}</strong>
                  <span>{stat.label}</span>
                </article>
              )
            })}
          </div>

        </section>

        <section className="generated-roadmap-section">
          <h2>Your Progress</h2>
          <p>
            Track your achievements along the way.
          </p>

          <div className="generated-roadmap-progress-panel">
            <div className="generated-roadmap-progress-heading">
              <span>Overall Roadmap Progress</span>
              <TrendingUp size={22} aria-hidden="true" />
            </div>

            <div className="generated-roadmap-progress-summary">
              <strong>
                {progress ? `${progress.percentage}%` : '—'}
              </strong>

              <span>
                {progress
                  ? `${progress.completedTasks} of ${progress.totalTasks} tasks completed`
                  : 'No roadmap loaded'}
              </span>
            </div>

            <div
              className="generated-roadmap-progress-track"
              role={progress ? 'progressbar' : undefined}
              aria-label={progress ? 'Overall roadmap progress' : undefined}
              aria-valuemin={progress ? 0 : undefined}
              aria-valuemax={progress ? 100 : undefined}
              aria-valuenow={progress?.percentage}
            >
              <div
                className="generated-roadmap-progress-fill"
                style={{
                  width: `${progress?.percentage ?? 0}%`
                }}
              />
            </div>

            <div className="generated-roadmap-progress-statistics">
              {progressStatistics.map(stat => {
                const Icon = stat.icon

                return (
                  <article
                    key={stat.label}
                    className="generated-roadmap-stat-card"
                  >
                    <div
                      className={`generated-roadmap-stat-icon ${stat.color}`}
                    >
                      <Icon size={22} aria-hidden="true" />
                    </div>

                    <strong>{stat.value}</strong>
                    <span>{stat.label}</span>
                  </article>
                )
              })}
            </div>
          </div>

        </section>

        <section className="generated-roadmap-section">
          <h2>Your Learning Journey</h2>
          <p>
            Explore the phases and milestones of your roadmap.
          </p>

          {isValid && (
            <div className="generated-roadmap-phase-controls">
              <div className="generated-roadmap-phase-control-buttons">
                <button
                  type="button"
                  className="generated-roadmap-phase-control-button"
                  onClick={expandAllPhases}
                  disabled={expandedCount === phaseIds.length}
                >
                  <ChevronsDown size={17} aria-hidden="true" />
                  Expand All
                </button>

                <button
                  type="button"
                  className="generated-roadmap-phase-control-button"
                  onClick={collapseAllPhases}
                  disabled={expandedCount === 0}
                >
                  <ChevronsUp size={17} aria-hidden="true" />
                  Collapse All
                </button>
              </div>

              <span
                className="generated-roadmap-expanded-count"
                aria-live="polite"
              >
                {expandedCount} of {phaseIds.length} phases expanded
              </span>
            </div>
          )}

          {isValid ? (
            <ol className="generated-roadmap-timeline">
              {roadmap.phases.map((phase, index) => {
                const phaseRoadmap = { phases: [phase] }

                const phaseProgress =
                  calculateRoadmapProgress(phaseRoadmap)

                const phaseHours =
                  calculateRoadmapHours(phaseRoadmap)

                const completed =
                  phaseProgress.completedTasks ===
                  phaseProgress.totalTasks

                const started =
                  phaseProgress.completedTasks > 0 ||
                  phaseProgress.inProgressTasks > 0

                const status = completed
                  ? 'Completed'
                  : started
                    ? 'In Progress'
                    : 'Not Started'

                const statusClass = completed
                  ? 'completed'
                  : started
                    ? 'in-progress'
                    : 'not-started'

                return (
                  <li
                    key={phase.id}
                    className="generated-roadmap-timeline-item"
                  >
                    <div
                      className={`generated-roadmap-timeline-number ${statusClass}`}
                      aria-hidden="true"
                    >
                      {completed
                        ? <CheckCircle2 size={23} />
                        : String(index + 1).padStart(2, '0')}
                    </div>

                    <article className="generated-roadmap-phase">

                      <div className="generated-roadmap-phase-header">
                        <span>
                          PHASE {String(index + 1).padStart(2, '0')}
                        </span>

                        <span
                          className={`generated-roadmap-phase-status ${statusClass}`}
                        >
                          {status}
                        </span>
                      </div>

                      <h3>{phase.title}</h3>

                      <p>{phase.description}</p>

                      <div className="generated-roadmap-phase-meta">
                        <span>
                          <Clock size={16} aria-hidden="true" />
                          {Number(phaseHours.toFixed(2))} h
                        </span>

                        <span>
                          <Flag size={16} aria-hidden="true" />
                          {phase.milestones.length} milestones
                        </span>

                        <span>
                          <ListChecks size={16} aria-hidden="true" />
                          {phaseProgress.totalTasks} tasks
                        </span>
                      </div>

                      <div className="generated-roadmap-phase-progress">
                        <span>Phase progress</span>
                        <strong>
                          {phaseProgress.percentage}%
                        </strong>
                      </div>

                      <div
                        className="generated-roadmap-progress-track"
                        role="progressbar"
                        aria-label={`${phase.title} progress`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={phaseProgress.percentage}
                      >
                        <div
                          className={`generated-roadmap-progress-fill ${statusClass}`}
                          style={{
                            width: `${phaseProgress.percentage}%`
                          }}
                        />
                      </div>

                      <details
                        className="generated-roadmap-phase-details"
                        open={Boolean(expandedPhases[phase.id])}
                        onToggle={event => {
                          togglePhase(
                            phase.id,
                            event.currentTarget.open
                          )
                        }}
                      >
                        <summary className="generated-roadmap-phase-toggle">
                          <Layers size={18} aria-hidden="true" />

                          <span className="generated-roadmap-show-milestones">
                            View Milestones
                          </span>

                          <span className="generated-roadmap-hide-milestones">
                            Hide Milestones
                          </span>

                          <span>
                            ({phase.milestones.length})
                          </span>

                          <span
                            className="generated-roadmap-phase-chevron"
                            aria-hidden="true"
                          />
                        </summary>

                        <div className="generated-roadmap-phase-details-content">
                          <ul className="generated-roadmap-milestone-list">
                            {phase.milestones.map((milestone, milestoneIndex) => {
                              const { totalTasks, completedTasks, inProgressTasks, percentage } =
                                calculateRoadmapProgress({ phases: [{ milestones: [milestone] }] })

                              const isCompleted = totalTasks > 0 &&
                                completedTasks === totalTasks

                              const isStarted = completedTasks > 0 ||
                                inProgressTasks > 0

                              const milestoneStatus = isCompleted
                                ? 'Completed'
                                : isStarted ? 'In Progress' : 'Not Started'

                              const milestoneStatusClass = isCompleted
                                ? 'completed'
                                : isStarted ? 'in-progress' : 'not-started'

                              return (
                              <li
                                key={milestone.id}
                                className="generated-roadmap-milestone-item"
                              >
                                <article className="generated-roadmap-milestone-card">
                                  <div className="generated-roadmap-milestone-icon">
                                    {isCompleted
                                      ? <CheckCircle2 size={22} aria-hidden="true" />
                                      : <Flag size={22} aria-hidden="true" />
                                    }
                                  </div>

                                  <div className="generated-roadmap-milestone-content">
                                    <span className="generated-roadmap-milestone-number">
                                      MILESTONE {String(milestoneIndex + 1).padStart(2, '0')}
                                    </span>

                                    <h4>{milestone.title}</h4>

                                    <span className={`generated-roadmap-milestone-status ${milestoneStatusClass}`}>
                                      {milestoneStatus}
                                    </span>

                                    <div className="generated-roadmap-milestone-stats">
                                      <div className="generated-roadmap-milestone-stat">
                                        <Clock size={17} aria-hidden="true" />
                                        <strong>
                                          {Number(milestone.tasks.reduce(
                                            (total, task) => total + task.estimatedHours,
                                            0
                                          ).toFixed(2))} h
                                        </strong>
                                        <span>Estimated time</span>
                                      </div>

                                      <div className="generated-roadmap-milestone-stat">
                                        <ListChecks size={17} aria-hidden="true" />
                                        <strong>{milestone.tasks.length}</strong>
                                        <span>Tasks</span>
                                      </div>

                                      <div className="generated-roadmap-milestone-stat">
                                        <BookOpen size={17} aria-hidden="true" />
                                        <strong>
                                          {milestone.tasks.reduce(
                                            (total, task) => total + task.resources.length,
                                            0
                                          )}
                                        </strong>
                                        <span>Resources</span>
                                      </div>
                                    </div>

                                    <div className="generated-roadmap-milestone-progress">
                                      <div className="generated-roadmap-milestone-progress-header">
                                        <span>Milestone progress</span>
                                        <strong>{percentage}%</strong>
                                      </div>

                                      <div
                                        className="generated-roadmap-milestone-progress-track"
                                        role="progressbar"
                                        aria-label={`${milestone.title} progress`}
                                        aria-valuemin={0}
                                        aria-valuemax={100}
                                        aria-valuenow={percentage}
                                      >
                                        <div
                                          className={`generated-roadmap-milestone-progress-fill ${milestoneStatusClass}`}
                                          style={{ width: `${percentage}%` }}
                                        />
                                      </div>

                                      <span className="generated-roadmap-milestone-completed-tasks">
                                        {completedTasks} of {totalTasks} tasks completed
                                      </span>
                                    </div>

                                    <details className="generated-roadmap-milestone-details">
                                      <summary className="generated-roadmap-milestone-toggle">
                                        <ListChecks size={17} aria-hidden="true" />

                                        <span className="generated-roadmap-show-tasks">
                                          View Tasks
                                        </span>

                                        <span className="generated-roadmap-hide-tasks">
                                          Hide Tasks
                                        </span>

                                        <span>({totalTasks})</span>

                                        <span
                                          className="generated-roadmap-milestone-chevron"
                                          aria-hidden="true"
                                        />
                                      </summary>

                                      <ul className="generated-roadmap-task-list">
                                        {milestone.tasks.map(task => {
                                          const { label: taskStatus, icon: TaskIcon } =
                                            taskStatusOptions.find(option => option.value === task.status)

                                          return (
                                            <li
                                              key={task.id}
                                              className="generated-roadmap-task-item"
                                            >
                                              <article className="generated-roadmap-task-card">
                                                <div className="generated-roadmap-task-header">
                                                  <div className={`generated-roadmap-task-icon ${task.status}`}>
                                                    <TaskIcon size={21} aria-hidden="true" />
                                                  </div>

                                                  <div className="generated-roadmap-task-content">
                                                    <h5>{task.title}</h5>

                                                    <span className={`generated-roadmap-task-status ${task.status}`}>
                                                      {taskStatus}
                                                    </span>
                                                  </div>
                                                </div>

                                                <div className="generated-roadmap-task-meta">
                                                  <span>
                                                    <Clock size={15} aria-hidden="true" />
                                                    {task.estimatedHours} h
                                                  </span>

                                                  <span>
                                                    <BookOpen size={15} aria-hidden="true" />
                                                    {task.resources.length}
                                                    {' '}
                                                    {task.resources.length === 1
                                                      ? 'resource'
                                                      : 'resources'}
                                                  </span>
                                                </div>

                                                <fieldset
                                                  className="generated-roadmap-task-status-control"
                                                  aria-label={`Task Status for ${task.title}`}
                                                >
                                                  <legend>Task Status</legend>
                                                  <div className="generated-roadmap-task-status-options">
                                                    {taskStatusOptions.map(({ value, label, icon: Icon }) => (
                                                      <label key={value}>
                                                        <input
                                                          type="radio"
                                                          name={`task-status-${task.id}`}
                                                          value={value}
                                                          checked={task.status === value}
                                                          onChange={event => changeTaskStatus(task.id, event.target.value)}
                                                        />
                                                        <span className={`generated-roadmap-task-status ${value}`}>
                                                          <Icon size={15} aria-hidden="true" />
                                                          {label}
                                                        </span>
                                                      </label>
                                                    ))}
                                                  </div>
                                                </fieldset>

                                                <details className="generated-roadmap-task-details">
                                                  <summary className="generated-roadmap-task-toggle">
                                                    <ListChecks size={16} aria-hidden="true" />

                                                    <span className="generated-roadmap-show-task-details">
                                                      View Details
                                                    </span>

                                                    <span className="generated-roadmap-hide-task-details">
                                                      Hide Details
                                                    </span>

                                                    <span
                                                      className="generated-roadmap-task-chevron"
                                                      aria-hidden="true"
                                                    />
                                                  </summary>

                                                  <div className="generated-roadmap-task-description">
                                                    <h6>Task Description</h6>
                                                    <p>{task.description}</p>
                                                  </div>
                                                  <TaskLearningResources resources={task.resources} />
                                                </details>
                                              </article>
                                            </li>
                                          )
                                        })}
                                      </ul>
                                    </details>
                                  </div>
                                </article>
                              </li>
                              )
                            })}
                          </ul>
                        </div>
                      </details>

                    </article>
                  </li>
                )
              })}
            </ol>
          ) : (
            <div className="generated-roadmap-timeline-empty">
              <Layers size={36} aria-hidden="true" />
              <h3>Your learning journey awaits</h3>
              <p>
                Generate a roadmap to explore your personalized
                learning phases and milestones.
              </p>
              <Link to="/roadmap/generator">
                Go to Roadmap Generator
              </Link>
            </div>
          )}

        </section>


        <section className="generated-roadmap-section">
          <h2>Manage Your Roadmap</h2>

          <p>Make your roadmap work for you.</p>

          <div className="generated-roadmap-actions">
            {actions.map(action => {
              const Icon = action.icon

              return (
                <button
                  key={action.label}
                  type="button"
                  disabled
                  className={`generated-roadmap-action ${
                    action.primary ? 'primary' : ''
                  }`}
                >
                  <Icon size={26} aria-hidden="true" />
                  <strong>{action.label}</strong>
                  <span>{action.description}</span>
                </button>
              )
            })}
          </div>

          <p className="generated-roadmap-action-note">
            Roadmap management features are coming soon.
          </p>
        </section>

      </main>
    </div>
  )
}

export default GeneratedRoadmap
