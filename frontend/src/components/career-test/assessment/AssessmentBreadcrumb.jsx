import { ChevronRight, Home } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../../lib/locale'

const titles = {
  session: ['Session', '答题'], complete: ['Completed', '已完成'], results: ['Results', '结果'],
  profile: ['My Career Profile', '我的职业档案'], guidance: ['Career Guidance', '职业指导']
}

export default function AssessmentBreadcrumb({ currentPage }) {
  const { t } = useLocale()
  const subpage = titles[currentPage]
  const inAssessment = !['profile', 'guidance'].includes(currentPage)
  return (
    <nav className="career-test-breadcrumb" aria-label={t('Breadcrumb', '页面路径')}>
      <ol>
        <li>
          <Link to="/dashboard" aria-label={t('Dashboard', '仪表板')}>
            <Home size={16} aria-hidden="true" />
          </Link>
        </li>
        <li>
          <ChevronRight size={14} aria-hidden="true" />
          <Link to="/career-test">{t('AI Career Test', 'AI 职业测评')}</Link>
        </li>
        {inAssessment && <li>
          <ChevronRight size={14} aria-hidden="true" />
          {subpage
            ? <Link to="/career-test/assessment">{t('Assessment', '测评')}</Link>
            : <span aria-current="page">{t('Assessment', '测评')}</span>}
        </li>}
        {subpage && (
          <li>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">{t(...subpage)}</span>
          </li>
        )}
      </ol>
    </nav>
  )
}
