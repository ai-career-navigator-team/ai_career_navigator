import {
  ROADMAP_TYPES,
  ROADMAP_SCHEMA_VERSION
} from './roadmapRequest.js'

export const TASK_STATUS = Object.freeze({
  NOT_STARTED: 'not-started',
  IN_PROGRESS: 'in-progress',
  COMPLETED: 'completed'
})

function isObject(value) {
  return value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value)
}

function isText(value) {
  return typeof value === 'string' &&
    value.trim().length > 0
}

export function parseRoadmapResourceUrl(value) {
  if (typeof value !== 'string' || /[\s\\]/u.test(value)) {
    return null
  }

  // Require an explicit HTTPS authority without user information.
  const authority = /^https:\/\/([^/?#]+)/i.exec(value)?.[1]
  if (!authority || authority.includes('@')) {
    return null
  }

  try {
    const url = new URL(value)
    return url.protocol === 'https:' && url.hostname ? url : null
  } catch {
    return null
  }
}

export function validateRoadmapResponse(roadmap) {
  const errors = []
  const ids = new Set()

  function requireText(value, path) {
    if (!isText(value)) {
      errors.push(`${path} is required.`)
    }
  }

  function validateId(value, path) {
    requireText(value, path)

    if (isText(value)) {
      if (ids.has(value)) {
        errors.push(`${path} contains a duplicate ID.`)
      }
      ids.add(value)
    }
  }

  function validateHours(value, path) {
    if (!Number.isFinite(value) || value < 0) {
      errors.push(`${path} must be a non-negative number.`)
    }
  }

  function validateList(value, path, validator) {
    if (!Array.isArray(value) || value.length === 0) {
      errors.push(`${path} must contain at least one item.`)
      return
    }

    value.forEach((item, index) => {
      const itemPath = `${path}[${index}]`

      if (!isObject(item)) {
        errors.push(`${itemPath} is invalid.`)
        return
      }

      validator(item, itemPath)
    })
  }

  if (!isObject(roadmap)) {
    return ['Invalid roadmap response.']
  }

  if (roadmap.schemaVersion !== ROADMAP_SCHEMA_VERSION) {
    errors.push('Unsupported roadmap schema version.')
  }

  if (!Object.values(ROADMAP_TYPES).includes(roadmap.type)) {
    errors.push('Unsupported roadmap type.')
  }

  validateId(roadmap.id, 'roadmap.id')
  requireText(roadmap.title, 'roadmap.title')
  requireText(roadmap.description, 'roadmap.description')
  requireText(roadmap.duration, 'roadmap.duration')

  validateList(roadmap.phases, 'phases', (phase, path) => {
    validateId(phase.id, `${path}.id`)
    requireText(phase.title, `${path}.title`)
    requireText(phase.description, `${path}.description`)

    validateList(
      phase.milestones,
      `${path}.milestones`,
      (milestone, milestonePath) => {
        validateId(milestone.id, `${milestonePath}.id`)
        requireText(milestone.title, `${milestonePath}.title`)

        validateList(
          milestone.tasks,
          `${milestonePath}.tasks`,
          (task, taskPath) => {
            validateId(task.id, `${taskPath}.id`)
            requireText(task.title, `${taskPath}.title`)
            requireText(task.description, `${taskPath}.description`)
            validateHours(task.estimatedHours, `${taskPath}.estimatedHours`)

            if (!Object.values(TASK_STATUS).includes(task.status)) {
              errors.push(`${taskPath}.status is invalid.`)
            }

            if (!Array.isArray(task.resources)) {
              errors.push(`${taskPath}.resources must be an array.`)
            } else {
              task.resources.forEach((resource, index) => {
                const resourcePath = `${taskPath}.resources[${index}]`

                if (!isObject(resource)) {
                  errors.push(`${resourcePath} is invalid.`)
                  return
                }

                requireText(resource.title, `${resourcePath}.title`)

                if (!parseRoadmapResourceUrl(resource.url)) {
                  errors.push(`${resourcePath}.url must be a valid HTTPS URL.`)
                }
              })
            }
          }
        )
      }
    )
  })

  return errors
}

function getPhaseTasks(phase) {
  return (phase?.milestones ?? []).flatMap(milestone => milestone.tasks ?? [])
}

export function getRoadmapTasks(roadmap) {
  return (roadmap?.phases ?? []).flatMap(getPhaseTasks)
}

export function updateRoadmapTaskStatus(roadmap, taskId, status) {
  if (!Object.values(TASK_STATUS).includes(status)) {
    return roadmap
  }

  for (const [phaseIndex, phase] of (roadmap?.phases ?? []).entries()) {
    for (const [milestoneIndex, milestone] of phase.milestones.entries()) {
      const taskIndex = milestone.tasks.findIndex(task => task.id === taskId)
      if (taskIndex === -1) {
        continue
      }

      const task = milestone.tasks[taskIndex]
      if (task.status === status) {
        return roadmap
      }

      const tasks = [...milestone.tasks]
      tasks[taskIndex] = { ...task, status }
      const milestones = [...phase.milestones]
      milestones[milestoneIndex] = { ...milestone, tasks }
      const phases = [...roadmap.phases]
      phases[phaseIndex] = { ...phase, milestones }

      return { ...roadmap, phases }
    }
  }

  return roadmap
}

function summarizeTaskProgress(tasks) {
  const totalTasks = tasks.length
  let completedTasks = 0
  let inProgressTasks = 0

  for (const task of tasks) {
    if (task.status === TASK_STATUS.COMPLETED) {
      completedTasks++
    } else if (task.status === TASK_STATUS.IN_PROGRESS) {
      inProgressTasks++
    }
  }

  const remainingTasks = totalTasks - completedTasks
  const status = totalTasks > 0 && remainingTasks === 0
    ? TASK_STATUS.COMPLETED
    : completedTasks > 0 || inProgressTasks > 0
      ? TASK_STATUS.IN_PROGRESS
      : TASK_STATUS.NOT_STARTED

  // Round to the nearest integer and reserve 0% and 100% for the true endpoints.
  const percentage = completedTasks === 0
    ? 0
    : remainingTasks === 0
      ? 100
      : Math.max(1, Math.min(99, Math.round(completedTasks / totalTasks * 100)))

  return {
    totalTasks,
    completedTasks,
    inProgressTasks,
    notStartedTasks: remainingTasks - inProgressTasks,
    remainingTasks,
    percentage,
    status
  }
}

export function calculateMilestoneProgress(milestone) {
  return summarizeTaskProgress(milestone?.tasks ?? [])
}

export function calculatePhaseProgress(phase) {
  return summarizeTaskProgress(getPhaseTasks(phase))
}

export function calculateRoadmapProgress(roadmap) {
  return summarizeTaskProgress(getRoadmapTasks(roadmap))
}

export function calculateRoadmapHours(roadmap) {
  return getRoadmapTasks(roadmap).reduce(
    (total, task) => total + task.estimatedHours,
    0
  )
}
