import { useState } from 'react'
import { ArrowLeft, Plus, Trash2, Pencil, Check, ArrowUp, ArrowDown } from 'lucide-react'
import CareerRoadmapHeader from './CareerRoadmapHeader'
import { validateRoadmapResponse, TASK_STATUS } from '../../features/career-roadmap/models/roadmapResponse.js'
import '../../styles/roadmap-editor.css'

function newTask() {
  return {
    id: crypto.randomUUID(),
    title: 'New Task',
    description: 'Describe your learning task.',
    estimatedHours: 1,
    status: TASK_STATUS.NOT_STARTED,
    resources: []
  }
}

function newMilestone() {
  return {
    id: crypto.randomUUID(),
    title: 'New Milestone',
    tasks: [newTask()]
  }
}

function newPhase() {
  return {
    id: crypto.randomUUID(),
    title: 'New Phase',
    description: 'Describe this learning phase.',
    milestones: [newMilestone()]
  }
}

function Field({ label, value, onChange, multiline, numeric }) {
  return (
    <label className="re-field">
      <span>{label}</span>
      {multiline ? (
        <textarea required rows={3} value={value} onChange={e => onChange(e.target.value)} />
      ) : (
        <input
          required
          type={numeric ? 'number' : 'text'}
          min={numeric ? 0 : undefined}
          step={numeric ? 'any' : undefined}
          value={value}
          onChange={e => onChange(e.target.value)}
        />
      )}
    </label>
  )
}

function moveItem(items, index, direction) {
  const target = index + direction
  if (target < 0 || target >= items.length) return
  ;[items[index], items[target]] = [items[target], items[index]]
}

function Reorder({ label, index, count, onMove }) {
  return (
    <div className="re-toolbar">
      <button type="button"
        disabled={index === 0}
        onClick={() => onMove(-1)}>
        <ArrowUp size={16} aria-hidden="true" />
        Move {label} Up
      </button>
      <button type="button"
        disabled={index === count - 1}
        onClick={() => onMove(1)}>
        <ArrowDown size={16} aria-hidden="true" />
        Move {label} Down
      </button>
    </div>
  )
}

function Remove({ label, disabled, onClick }) {
  return (
    <button
      type="button"
      className="re-remove"
      disabled={disabled}
      onClick={() => {
        if (window.confirm(`Remove ${label}?`)) onClick()
      }}
    >
      <Trash2 size={16} aria-hidden="true" /> Remove {label}
    </button>
  )
}

export default function RoadmapEditor({ roadmap, isDemo, onCancel, onSave }) {
  const [draft, setDraft] = useState(() => structuredClone(roadmap))
  const [errors, setErrors] = useState([])

  function update(change) {
    setDraft(previous => {
      const next = structuredClone(previous)
      change(next)
      return next
    })
    setErrors([])
  }

  function cancel() {
    if (JSON.stringify(draft) === JSON.stringify(roadmap) ||
        window.confirm('Discard unsaved changes?')) onCancel()
  }

  function save(event) {
    event.preventDefault()
    const next = structuredClone(draft)
    for (const field of ['title', 'description', 'duration']) {
      next[field] = next[field].trim()
    }
    for (const phase of next.phases) {
      phase.title = phase.title.trim()
      phase.description = phase.description.trim()
      for (const milestone of phase.milestones) {
        milestone.title = milestone.title.trim()
        for (const task of milestone.tasks) {
          task.title = task.title.trim()
          task.description = task.description.trim()
          task.estimatedHours = String(task.estimatedHours).trim() === ''
            ? NaN : Number(task.estimatedHours)
        }
      }
    }
    const result = validateRoadmapResponse(next)
    setErrors(result)
    if (!result.length) onSave(next)
  }

  return (
    <div className="generated-roadmap-page roadmap-editor">
      <CareerRoadmapHeader />
      <main className="generated-roadmap-main">
        <button type="button" onClick={cancel}>
          <ArrowLeft size={18} /> Back to Roadmap
        </button>

        {isDemo && <p role="status">Development Preview — Demonstration data.</p>}

        <section className="re-hero">
          <Pencil size={28} />
          <h1>Edit Your Roadmap</h1>
          <p>Customize your learning journey.</p>
        </section>

        <form onSubmit={save}>
          <section className="generated-roadmap-section">
            <h2>Roadmap Information</h2>
            {['title', 'description', 'duration'].map(field => (
              <Field key={field}
                label={field[0].toUpperCase() + field.slice(1)}
                value={draft[field]}
                multiline={field === 'description'}
                onChange={value => update(next => { next[field] = value })}
              />
            ))}
          </section>

          <section className="generated-roadmap-section">
            <div className="re-toolbar">
              <h2>Learning Journey</h2>
              <button type="button" onClick={() => {
                const phase = newPhase()
                update(next => next.phases.push(phase))
              }}>
                <Plus size={18} /> Add Phase
              </button>
            </div>

            {draft.phases.map((phase, pi) => (
              <details className="re-phase" key={phase.id}>
                <summary>Phase {pi + 1} — {phase.title}</summary>
                <Reorder label="Phase" index={pi}
                  count={draft.phases.length}
                  onMove={direction => update(next => {
                    moveItem(next.phases, pi, direction)
                  })} />
                <Field label="Phase Title" value={phase.title}
                  onChange={value => update(next => { next.phases[pi].title = value })} />
                <Field label="Phase Description" value={phase.description} multiline
                  onChange={value => update(next => { next.phases[pi].description = value })} />

                {phase.milestones.map((milestone, mi) => (
                  <details className="re-milestone" key={milestone.id}>
                    <summary>Milestone {mi + 1} — {milestone.title}</summary>
                    <Reorder label="Milestone" index={mi}
                      count={phase.milestones.length}
                      onMove={direction => update(next => {
                        moveItem(next.phases[pi].milestones, mi, direction)
                      })} />
                    <Field label="Milestone Title" value={milestone.title}
                      onChange={value => update(next => {
                        next.phases[pi].milestones[mi].title = value
                      })} />

                    {milestone.tasks.map((task, ti) => (
                      <details className="re-task" key={task.id}>
                        <summary>Task {ti + 1} — {task.title}</summary>
                        <Reorder label="Task" index={ti}
                          count={milestone.tasks.length}
                          onMove={direction => update(next => {
                            moveItem(next.phases[pi].milestones[mi].tasks, ti, direction)
                          })} />
                        {['title', 'description', 'estimatedHours'].map(field => (
                          <Field key={field}
                            label={{title:'Task Title', description:'Task Description', estimatedHours:'Estimated Hours'}[field]}
                            value={task[field]}
                            multiline={field === 'description'}
                            numeric={field === 'estimatedHours'}
                            onChange={value => update(next => {
                              next.phases[pi].milestones[mi].tasks[ti][field] = value
                            })}
                          />
                        ))}
                        <p>Status: {task.status} · {task.resources.length} resources</p>
                        <Remove label="Task" disabled={milestone.tasks.length <= 1}
                          onClick={() => update(next => {
                            next.phases[pi].milestones[mi].tasks.splice(ti, 1)
                          })} />
                      </details>
                    ))}

                    <div className="re-toolbar">
                      <button type="button" onClick={() => {
                        const task = newTask()
                        update(next => next.phases[pi].milestones[mi].tasks.push(task))
                      }}><Plus size={16} /> Add Task</button>
                      <Remove label="Milestone" disabled={phase.milestones.length <= 1}
                        onClick={() => update(next => {
                          next.phases[pi].milestones.splice(mi, 1)
                        })} />
                    </div>
                  </details>
                ))}

                <div className="re-toolbar">
                  <button type="button" onClick={() => {
                    const milestone = newMilestone()
                    update(next => next.phases[pi].milestones.push(milestone))
                  }}><Plus size={16} /> Add Milestone</button>
                  <Remove label="Phase" disabled={draft.phases.length <= 1}
                    onClick={() => update(next => next.phases.splice(pi, 1))} />
                </div>
              </details>
            ))}
          </section>

          {errors.length > 0 && (
            <section className="generated-roadmap-section" role="alert">
              <h2>Please review your changes</h2>
              <ul>{errors.map((error, index) => <li key={index}>{error}</li>)}</ul>
            </section>
          )}

          <section className="generated-roadmap-section">
            <p>Changes apply to this session only.</p>
            <div className="re-toolbar">
              <button type="button" onClick={cancel}>Cancel</button>
              <button type="submit" className="re-save">
                <Check size={18} /> Save Changes
              </button>
            </div>
          </section>
        </form>
      </main>
    </div>
  )
}
