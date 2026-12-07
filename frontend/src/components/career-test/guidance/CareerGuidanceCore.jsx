import { useEffect, useMemo, useRef, useState } from 'react'
import { createGuidanceProgressStore } from '../../../services/careerGuidance/careerGuidanceProgress'

const trackedSections = new Set([
  'goals', 'skills', 'actionPlan'
])

const completionLabels = {
  goals: 'Goal achieved',
  skills: 'Development activity completed',
  actionPlan: 'Task completed'
}

export default function CareerGuidanceCore({
  section,
  entries,
  demonstration = false,
  workspaceId,
  sourceAssessmentId,
  guidanceId,
  createdAt
}) {
  const [completed, setCompleted] = useState(new Set())
  const [personalEntries, setPersonalEntries] = useState([])
  const [priorities, setPriorities] = useState(new Map())
  const [title, setTitle] = useState('')
  const [editingId, setEditingId] = useState(null)

  const trackable = trackedSections.has(section)
  const manageable = ['goals', 'actionPlan'].includes(section)
  const persistent = trackable && !demonstration && Boolean(
    workspaceId && sourceAssessmentId && guidanceId && createdAt
  )

  const store = useMemo(() => persistent
    ? createGuidanceProgressStore({
      workspaceId, sourceAssessmentId, guidanceId,
      createdAt, section, entries
    })
    : null,
  [persistent, workspaceId, sourceAssessmentId, guidanceId,
    createdAt, section, entries])

  const [storageStatus, setStorageStatus] = useState(
    persistent ? 'loading' : 'temporary'
  )
  const [reload, setReload] = useState(0)
  const [savedBaseline, setSavedBaseline] = useState(null)
  const revision = useRef(null)
  const baseline = useRef(null)

  useEffect(() => {
    if (!store) return
    const controller = new AbortController()

    queueMicrotask(async () => {
      if (controller.signal.aborted) return
      setStorageStatus('loading')

      try {
        const result = await store.load(controller.signal)
        if (controller.signal.aborted) return

        revision.current = result.revision
        baseline.current = JSON.stringify(result.progress)
        setSavedBaseline(baseline.current)
        setPersonalEntries(result.progress.personalEntries)
        setCompleted(new Set(result.progress.completed))
        setPriorities(new Map(result.progress.priorities))
        setStorageStatus('ready')
      } catch {
        if (!controller.signal.aborted) setStorageStatus('failed')
      }
    })

    return () => controller.abort()
  }, [store, reload])

  useEffect(() => {
    if (!store || storageStatus !== 'ready') return

    const progress = {
      personalEntries,
      completed: [...completed],
      priorities: [...priorities]
    }

    const serialized = JSON.stringify(progress)
    if (serialized === baseline.current) return

    const controller = new AbortController()

    queueMicrotask(async () => {
      if (controller.signal.aborted) return

      try {
        const nextRevision = await store.save(
          progress, revision.current, controller.signal
        )

        if (controller.signal.aborted) return
        revision.current = nextRevision
        baseline.current = serialized
        setSavedBaseline(serialized)
        setStorageStatus('ready')
      } catch {
        if (!controller.signal.aborted) setStorageStatus('failed')
      }
    })

    return () => controller.abort()
  }, [store, storageStatus, personalEntries, completed, priorities])

  const pendingChanges = persistent &&
    storageStatus === 'ready' &&
    JSON.stringify({
      personalEntries,
      completed: [...completed],
      priorities: [...priorities]
    }) !== savedBaseline

  const blocked = persistent &&
    (pendingChanges || ['loading', 'failed'].includes(storageStatus))

  const allEntries = [
    ...entries.map(entry => ({
      ...entry,
      key: `recommended:${entry.id}`
    })),
    ...personalEntries.map(entry => ({
      ...entry,
      key: `personal:${entry.id}`,
      personal: true
    }))
  ]

  const total = allEntries.length
  const count = allEntries.filter(
    entry => completed.has(entry.key)
  ).length

  const percentage = total
    ? Math.round(count / total * 100)
    : 0

  function toggle(key) {
    if (blocked) return
    setCompleted(previous => {
      const next = new Set(previous)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  function saveEntry(event) {
    event.preventDefault()
    const value = title.trim()
    if (blocked || !value || value.length > 200) return
    if (!editingId && personalEntries.length >= 200) return

    if (editingId) {
      setPersonalEntries(previous => previous.map(entry =>
        entry.id === editingId
          ? { ...entry, title: value }
          : entry
      ))
    } else {
      const id = crypto.randomUUID()
      setPersonalEntries(previous => [
        ...previous, { id, title: value }
      ])
    }

    setTitle('')
    setEditingId(null)
  }

  function removeEntry(entry) {
    if (blocked) return
    setPersonalEntries(previous =>
      previous.filter(item => item.id !== entry.id)
    )

    setCompleted(previous => {
      const next = new Set(previous)
      next.delete(entry.key)
      return next
    })

    if (editingId === entry.id) {
      setEditingId(null)
      setTitle('')
    }
  }

  function setPriority(key, value) {
    if (blocked) return
    setPriorities(previous => {
      const next = new Map(previous)
      next.set(key, value)
      return next
    })
  }

  return (
    <div className="career-guidance-core">
      {persistent && storageStatus === 'loading' && (
        <p role="status">Loading saved progress…</p>
      )}

      {persistent && storageStatus === 'failed' && (
        <div role="alert">
          <p>Progress could not be saved or loaded. Reload saved progress before continuing.</p>
          <button type="button" onClick={() => {
            setTitle('')
            setEditingId(null)
            setStorageStatus('loading')
            setReload(value => value + 1)
          }}>
            Reload saved progress
          </button>
        </div>
      )}

      {pendingChanges && (
        <p role="status">Saving progress…</p>
      )}

      <fieldset
        disabled={blocked}
        hidden={persistent && storageStatus !== 'ready'}
        className="career-guidance-controls"
      >

      {trackable && (
        <div className="career-guidance-progress">
          <p role="status">
            {count} of {total} completed · {percentage}%
          </p>

          {total > 0 && (
            <progress
              aria-label="Development progress"
              value={count}
              max={total}
            />
          )}

          <p className="career-guidance-progress-note">
            {persistent
              ? 'Progress is stored on this device when saving succeeds.'
              : 'Changes are temporary and are not saved.'}
          </p>
        </div>
      )}

      {allEntries.length === 0 && (
        <p className="career-guidance-availability">
          No entries yet
        </p>
      )}

      <ul className="career-guidance-core-list">
        {allEntries.map(entry => (
          <li key={entry.key}>
            <details className="career-guidance-detail">
              <summary dir="auto">
                {entry.title}
              </summary>
              <p dir="auto">
                {entry.description ||
                  'Additional details are unavailable.'}
              </p>
            </details>

            {section === 'skills' && (
              <label className="career-guidance-priority">
                <span>Priority</span>
                <select
                  aria-label={`Priority for ${entry.title}`}
                  value={priorities.get(entry.key) ?? 'unset'}
                  onChange={event =>
                    setPriority(entry.key, event.target.value)
                  }
                >
                  <option value="unset">Not set</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </label>
            )}

            {entry.personal && (
              <div className="career-guidance-entry-actions">
                <span>Personal entry</span>
                <button
                  type="button"
                  aria-label={`Edit ${entry.title}`}
                  onClick={() => {
                    setEditingId(entry.id)
                    setTitle(entry.title)
                  }}
                >
                  Edit
                </button>
                <button
                  type="button"
                  aria-label={`Remove ${entry.title}`}
                  onClick={() => removeEntry(entry)}
                >
                  Remove
                </button>
              </div>
            )}

            {trackable && (
              <label className="career-guidance-check">
                <input
                  type="checkbox"
                  aria-label={`${completionLabels[section]}: ${entry.title}`}
                  checked={completed.has(entry.key)}
                  onChange={() => toggle(entry.key)}
                />
                <span>{completionLabels[section]}</span>
              </label>
            )}
          </li>
        ))}
      </ul>

      {manageable && (
        <form
          className="career-guidance-entry-form"
          onSubmit={saveEntry}
        >
          <label>
            <span>
              {editingId
                ? 'Edit personal entry'
                : section === 'goals'
                  ? 'Add personal goal'
                  : 'Add personal task'}
            </span>
            <input
              type="text"
              value={title}
              maxLength={200}
              required
              onChange={event => setTitle(event.target.value)}
              placeholder="Enter a title"
            />
          </label>

          <div className="career-guidance-entry-actions">
            <button
              type="submit"
              disabled={!title.trim() || (!editingId && personalEntries.length >= 200)}
            >
              {editingId ? 'Save changes' : 'Add'}
            </button>

            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null)
                  setTitle('')
                }}
              >
                Cancel
              </button>
            )}
          </div>
        </form>
      )}
      </fieldset>
    </div>
  )
}
