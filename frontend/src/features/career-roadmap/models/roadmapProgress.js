
import {
  calculateRoadmapProgress,
  getRoadmapTasks,
  calculateMilestoneProgress
} from './roadmapResponse.js'

export function summarizeSavedRoadmaps(records) {
  const roadmaps = records.map(record => ({
    ...record,
    progress: calculateRoadmapProgress(record.roadmap)
  }))

  const tasks = roadmaps.flatMap(record =>
    getRoadmapTasks(record.roadmap)
  )

  const progress = calculateRoadmapProgress({
    phases: [{ milestones: [{ tasks }] }]
  })

  const milestones = roadmaps.flatMap(record =>
    record.roadmap.phases.flatMap(phase => phase.milestones)
  )

  const completedMilestones = milestones.filter(
    milestone => calculateMilestoneProgress(milestone).status === 'completed'
  ).length

  const totalHours = tasks.reduce(
    (sum, task) => sum + (task.estimatedHours ?? 0), 0
  )

  const completedHours = tasks.reduce(
    (sum, task) => sum + (
      task.status === 'completed' ? (task.estimatedHours ?? 0) : 0
    ), 0
  )

  return {
    ...progress,
    totalMilestones: milestones.length,
    completedMilestones,
    totalHours,
    completedHours,
    remainingHours: Math.max(0, totalHours - completedHours),
    roadmaps,
    totalRoadmaps: roadmaps.length,
    completedRoadmaps: roadmaps.filter(
      record => record.progress.status === 'completed'
    ).length,
    activeRoadmaps: roadmaps.filter(
      record => record.progress.status === 'in-progress'
    ).length
  }
}


export function selectProgressRecords(records, includeDemo = false) {
  return records.filter(record =>
    includeDemo ||
    (!record.isDemo && record.roadmap.id !== 'demo-ai-engineer')
  )
}
