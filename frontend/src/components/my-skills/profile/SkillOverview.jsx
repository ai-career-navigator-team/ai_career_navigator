import { Award, ClipboardCheck, Layers } from 'lucide-react'
import SkillMetrics from './SkillMetrics'
import { getSkillStatistics } from './skillModel.js'

export default function SkillOverview({ skills }) {
  const { total, assessed, advanced } = getSkillStatistics(skills)
  const metrics = [
    { label: 'Total Skills', value: total, icon: Layers },
    { label: 'Assessed Skills', value: assessed, icon: ClipboardCheck },
    { label: 'Advanced Skills', value: advanced, icon: Award },
  ]

  return <SkillMetrics title="Skill Overview" metrics={metrics} />
}
