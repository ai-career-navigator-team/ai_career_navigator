import { ClipboardCheck, Clock, Layers } from 'lucide-react'
import SkillMetrics from '../profile/SkillMetrics'
import { useLocale } from '../../../lib/locale'

export default function AssessmentOverview({ skills, attempts }) {
  const { t } = useLocale()
  const completed = attempts?.filter(attempt => attempt.completed_at).length
  const metrics = [
    { label: t('Available Skills', '可评估技能'), value: skills.length, icon: Layers },
    { label: t('Recent completed', '近期已完成'), value: completed ?? '—', icon: ClipboardCheck },
    { label: t('Recent drafts', '近期草稿'), value: attempts ? attempts.length - completed : '—', icon: Clock },
  ]
  return <SkillMetrics title={t('Assessment Overview', '评估概览')} metrics={metrics} />
}
