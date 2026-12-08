
import {
  calculateRoadmapProgress,
  getRoadmapTasks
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

  return {
    ...progress,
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
