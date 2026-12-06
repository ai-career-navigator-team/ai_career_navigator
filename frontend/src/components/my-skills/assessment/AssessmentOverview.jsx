import { ClipboardCheck, Clock, Layers } from 'lucide-react'
import SkillMetrics from '../profile/SkillMetrics'
import { isSkillAssessed } from '../profile/skillModel.js'

export default function AssessmentOverview({ skills }) {
  let completed = 0
  let inProgress = 0
  for (const skill of skills) {
    if (isSkillAssessed(skill)) completed += 1
    if (skill.assessmentActivity?.unfinished || skill.assessment?.status === 'in-progress') inProgress += 1
  }

  const metrics = [
    { label: 'Available Skills', value: skills.length, icon: Layers },
    { label: 'Completed', value: completed, icon: ClipboardCheck },
    { label: 'In Progress', value: inProgress, icon: Clock },
  ]
  return <SkillMetrics title="Assessment Overview" metrics={metrics} />
}
