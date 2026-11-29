import { useLocale } from '../../../lib/locale'
import { Award, ClipboardCheck, Layers } from 'lucide-react'
import SkillMetrics from './SkillMetrics'
import { getSkillStatistics } from './skillModel.js'

export default function SkillOverview({ skills }) {
  const { t } = useLocale()
  const { total, assessed, advanced } = getSkillStatistics(skills)
  const metrics = [
    { label: t('Total Skills','技能总数'), value: total, icon: Layers },
    { label: t('Assessed Skills','已评估技能'), value: assessed, icon: ClipboardCheck },
    { label: t('Advanced Skills','高级技能'), value: advanced, icon: Award },
  ]

  return <SkillMetrics title={t('Skill Overview','技能概览')} metrics={metrics} />
}
