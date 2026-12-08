import { useState, useRef, useEffect } from 'react'
import { useUser } from '../context/UserContext'
import { saveRoadmap, getSavedRoadmap, createRoadmapStorage } from '../services/roadmapRepository.js'
import { generateRoadmap } from '../services/roadmapGenerationService.js'
import { createRoadmapRequest } from '../features/career-roadmap/models/roadmapRequest.js'
import { getRoadmapErrorPresentation } from '../features/career-roadmap/models/roadmapErrors.js'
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
import RoadmapEditor from '../components/career-roadmap/RoadmapEditor'
import TaskLearningResources from '../components/career-roadmap/TaskLearningResources'
import {
  validateRoadmapResponse,
  calculateRoadmapHours,
  calculateRoadmapProgress,
  calculateMilestoneProgress,
  calculatePhaseProgress,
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
  const location = useLocation()
  const { cvWorkspace } = useUser()

  return <GeneratedRoadmapLoader
    key={JSON.stringify([cvWorkspace, location.key])}
    location={location}
    workspace={cvWorkspace}
  />
}

function GeneratedRoadmapLoader({ location, workspace }) {
  const [storage] = useState(() =>
    createRoadmapStorage(workspace, import.meta.env.DEV)
  )
  const { key, state, search } = location

  const savedId = new URLSearchParams(search).get('saved')
  const [savedResult] = useState(() => {
    if (!savedId) return null
    try {
      return { record: getSavedRoadmap(savedId, storage) }
    } catch {
      return { record: null }
    }
  })

  const isDemo =
    import.meta.env.DEV && (
      savedResult?.record?.isDemo ||
      savedId === 'demo-ai-engineer' ||
      (!savedId && new URLSearchParams(search).get('preview') === 'demo')
    )

  if (savedId && (
    !savedResult?.record ||
    (!import.meta.env.DEV && (
      savedId === 'demo-ai-engineer' ||
      savedResult.record.isDemo
    ))
  )) {
    return (
      <div className="generated-roadmap-page">
        <CareerRoadmapHeader />
        <main className="generated-roadmap-main">
          <section className="generated-roadmap-section" role="alert">
            <h2>Saved roadmap unavailable</h2>
            <p>This roadmap could not be loaded from this browser.</p>
            <Link to="/roadmap/my-roadmaps">Back to My Roadmaps</Link>
          </section>
        </main>
      </div>
    )
  }

  return (
    <GeneratedRoadmapSession
      key={key}
      initialRoadmap={savedId ? savedResult.record.roadmap : isDemo ? demoRoadmap : state?.roadmap}
      fromSaved={Boolean(savedId)}
      storage={storage}
      startEditing={Boolean(savedId) &&
        new URLSearchParams(search).get('edit') === '1'}
      roadmapType={savedId ? savedResult.record.roadmap.type : state?.roadmapType}
      initialRecord={savedResult?.record ?? null}
      setupForm={savedId ? savedResult.record.setup : state?.form}
      isDemo={isDemo}
    />
  )
}

function GeneratedRoadmapSession({ initialRoadmap, isDemo, roadmapType, setupForm, fromSaved, startEditing, storage, initialRecord }) {
  const [roadmap, setRoadmap] = useState(initialRoadmap)
  const [editing, setEditing] = useState(startEditing ?? false)
  const [saveMessage, setSaveMessage] = useState(null)
  const [savedRecord, setSavedRecord] = useState(initialRecord)

  function handleSaveRoadmap() {
    try {
      const result = saveRoadmap(roadmap, storage, {
        expectedRecord: savedRecord,
        setup: setupForm,
        isDemo
      })
      setSavedRecord(result.record)
      setSaveMessage({
        success: true,
        text: result.updated
          ? 'Your saved roadmap has been updated.'
          : 'Your roadmap has been saved on this device.'
      })
    } catch (error) {
      setSaveMessage({
        success: false,
        text: error.code === 'SAVE_CONFLICT'
          ? 'This roadmap was changed or deleted elsewhere. Your current edits remain available. Export them before reopening the saved roadmap.'
          : 'Unable to save your roadmap. Your current changes have been preserved.'
      })
    }
  }
  const [regenerating, setRegenerating] = useState(false)
  const [generationError, setGenerationError] = useState(null)
  const [candidate, setCandidate] = useState(null)
  const [generationMessage, setGenerationMessage] = useState('')
  const generationRef = useRef(null)

  useEffect(() => {
    return () => {
      const controller = generationRef.current
      generationRef.current = null
      controller?.abort()
    }
  }, [])

  const canRegenerate = !isDemo &&
    roadmap?.type === roadmapType &&
    createRoadmapRequest(roadmapType, setupForm).success

  async function regenerate() {
    if (!canRegenerate || generationRef.current || candidate) return

    if (!window.confirm(
      'Generate an alternative using your original setup? Your current roadmap will remain unchanged until you accept the new plan.'
    )) return

    const controller = new AbortController()
    generationRef.current = controller
    setRegenerating(true)
    setGenerationError(null)
    setGenerationMessage('')

    try {
      const result = await generateRoadmap(
        roadmapType,
        setupForm,
        { signal: controller.signal }
      )

      if (generationRef.current !== controller) return
      setCandidate(result)
    } catch (error) {
      if (generationRef.current !== controller) return
      setGenerationError(getRoadmapErrorPresentation(error))
    } finally {
      if (generationRef.current === controller) {
        generationRef.current = null
        setRegenerating(false)
      }
    }
  }

  function cancelRegeneration() {
    const controller = generationRef.current
    generationRef.current = null
    controller?.abort()
    setRegenerating(false)
    setGenerationMessage('Generation cancelled. Your roadmap is unchanged.')
  }

  function acceptCandidate() {
    if (!candidate || validateRoadmapResponse(candidate).length) return

    if (!window.confirm(
      'Replace your current roadmap? Existing edits and progress will be replaced by the new plan.'
    )) return

    setSaveMessage(null)
    setRoadmap({ ...candidate, id: roadmap.id })
    setExpandedPhases(new Set())
    setCandidate(null)
    setGenerationMessage('Your new roadmap is ready.')
  }

  const changeTaskStatus = (taskId, status) => {
    setSaveMessage(null)
    setRoadmap(previous => updateRoadmapTaskStatus(previous, taskId, status))
  }

  const isValid = validateRoadmapResponse(roadmap).length === 0

  const [expandedPhases, setExpandedPhases] = useState(() => new Set())

  const phaseIds = isValid
    ? roadmap.phases.map(phase => phase.id)
    : []

  const expandedCount = expandedPhases.size

  const expandAllPhases = () => {
    setExpandedPhases(new Set(phaseIds))
  }

  const collapseAllPhases = () => {
    setExpandedPhases(new Set())
  }

  const togglePhase = (phaseId, isOpen) => {
    setExpandedPhases(previous => {
      if (previous.has(phaseId) === isOpen) {
        return previous
      }

      const expanded = new Set(previous)
      if (isOpen) {
        expanded.add(phaseId)
      } else {
        expanded.delete(phaseId)
      }

      return expanded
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
      value: progress?.notStartedTasks ?? '—',
      icon: Circle,
      color: 'neutral'
    }
  ]


  const actions = [
    {
      label: 'Save Roadmap',
      description: 'Keep your personalized plan',
      icon: Bookmark,
      primary: true,
      enabled: true
    },
    {
      label: 'Edit Roadmap',
      description: 'Customize your learning path',
      icon: Pencil,
      enabled: true
    },
    {
      label: 'Regenerate',
      description: 'Create an alternative plan',
      icon: RefreshCw,
      enabled: canRegenerate    },
    {
      label: 'Export PDF',
      description: 'Download your roadmap',
      icon: FileDown,
      enabled: true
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


  if (editing && isValid) {
    return (
      <RoadmapEditor
        roadmap={roadmap}
        isDemo={isDemo}
        onCancel={() => setEditing(false)}
        onSave={updated => {
          if (validateRoadmapResponse(updated).length !== 0) return
          setSaveMessage(null)
          setRoadmap(updated)
          setExpandedPhases(new Set())
          setEditing(false)
        }}
      />
    )
  }

  return (
    <div className="generated-roadmap-page">
      <CareerRoadmapHeader />

      <main className="generated-roadmap-main">
        {isValid && (
          <article className="roadmap-print-document">
            <h1>{roadmap.title}</h1>
            {isDemo && <p>Development Preview — Demonstration data.</p>}
            <p>{roadmap.description}</p>
            <p>Duration: {roadmap.duration}</p>
            <p>Learning hours: {calculateRoadmapHours(roadmap)}</p>
            <p>Progress: {progress.percentage}%</p>

            {roadmap.phases.map((phase, index) => (
              <section key={phase.id}>
                <h2>Phase {index + 1}: {phase.title}</h2>
                <p>{phase.description}</p>

                {phase.milestones.map(milestone => (
                  <section key={milestone.id}>
                    <h3>{milestone.title}</h3>

                    {milestone.tasks.map(task => (
                      <div className="roadmap-print-task" key={task.id}>
                        <h4>{task.title}</h4>
                        <p>{task.description}</p>
                        <p>{task.estimatedHours} hours · {task.status}</p>
                        {task.resources.map((resource, index) => (
                          <p key={index}>
                            {resource.title}: {resource.url}
                          </p>
                        ))}
                      </div>
                    ))}
                  </section>
                ))}
              </section>
            ))}
          </article>
        )}


        <Link
          to={fromSaved ? "/roadmap/my-roadmaps" : "/roadmap/generator"}
          className="generated-roadmap-back"
        >
          <ArrowLeft size={18} />
          {fromSaved ? 'Back to My Roadmaps' : 'Back to Generator'}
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

            <div className="generated-roadmap-progress-summary" aria-live="polite" aria-atomic="true">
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
                const phaseProgress = calculatePhaseProgress(phase)
                const phaseHours = calculateRoadmapHours({ phases: [phase] })
                const statusClass = phaseProgress.status
                const { label: status } = taskStatusOptions.find(option => option.value === statusClass)
                const completed = statusClass === TASK_STATUS.COMPLETED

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
                        open={expandedPhases.has(phase.id)}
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
                              const {
                                totalTasks, completedTasks, percentage, status: milestoneStatusClass
                              } = calculateMilestoneProgress(milestone)
                              const { label: milestoneStatus } = taskStatusOptions.find(
                                option => option.value === milestoneStatusClass
                              )
                              const isCompleted = milestoneStatusClass === TASK_STATUS.COMPLETED

                              return (
                              <li
                                key={milestone.id}
                                className="generated-roadmap-milestone-item"
                              >
                                <article className="generated-roadmap-milestone-card">
                                  <div className={`generated-roadmap-milestone-icon ${milestoneStatusClass}`}>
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


        <section className="generated-roadmap-section roadmap-no-print">
          <h2>Manage Your Roadmap</h2>

          <p>Make your roadmap work for you.</p>

          <div className="generated-roadmap-actions">
            {actions.map(action => {
              const Icon = action.icon

              return (
                <button
                  key={action.label}
                  type="button"
                  disabled={!isValid || !action.enabled || regenerating || Boolean(candidate)}
                  onClick={() => {
                    if (action.label === 'Export PDF') window.print()
                    if (action.label === 'Save Roadmap') handleSaveRoadmap()
                    if (action.label === 'Edit Roadmap') setEditing(true)
                    if (action.label === 'Regenerate') regenerate()
                  }}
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

          <div className="roadmap-regeneration-panel">
            {saveMessage && (
              <div role={saveMessage.success ? 'status' : 'alert'}>
                <h3>{saveMessage.success ? 'Roadmap Saved' : 'Save Failed'}</h3>
                <p>{saveMessage.text}</p>
                <button type="button" onClick={() => setSaveMessage(null)}>
                  Dismiss
                </button>
              </div>
            )}
            {regenerating && (
              <div role="status">
                <h3>Generating an alternative roadmap...</h3>
                <p>Your current roadmap remains unchanged.</p>
                <button type="button" onClick={cancelRegeneration}>
                  Cancel Generation
                </button>
              </div>
            )}

            {generationError && (
              <div role="alert">
                <h3>{generationError.title}</h3>
                <p>{generationError.description}</p>
                <p>Your current roadmap has been preserved.</p>
                {generationError.retryable && (
                  <button type="button" onClick={regenerate}>
                    Try Again
                  </button>
                )}
                <button type="button" onClick={() => setGenerationError(null)}>
                  Dismiss
                </button>
              </div>
            )}

            {candidate && (
              <div>
                <h3>Alternative Roadmap Ready</h3>
                <strong>{candidate.title}</strong>
                <p>{candidate.description}</p>
                <p>{candidate.duration} · {candidate.phases.length} phases · {getRoadmapTasks(candidate).length} tasks</p>
                <p>Replacing your roadmap will replace its existing progress and edits.</p>
                <button type="button" onClick={() => {
                  setCandidate(null)
                  setGenerationMessage('Your original roadmap has been kept.')
                }}>
                  Keep Current Roadmap
                </button>
                <button type="button" onClick={acceptCandidate}>
                  Use New Roadmap
                </button>
              </div>
            )}

            {generationMessage && <p role="status">{generationMessage}</p>}
          </div>

          <p className="generated-roadmap-action-note">
            Save your roadmap on this device. Changes must be saved again after editing. Export PDF lets you print or save your roadmap as a PDF.
            {!canRegenerate && ' Regeneration requires an original generation setup and is unavailable in demo mode.'}
          </p>
        </section>

      </main>
    </div>
  )
}

export default GeneratedRoadmap
