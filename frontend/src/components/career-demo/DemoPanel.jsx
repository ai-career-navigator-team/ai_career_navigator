import { BriefcaseBusiness } from 'lucide-react'
import ProfessionAnalysis from '../career-match/ProfessionAnalysis'
import DashboardLayout from '../dashboard/DashboardLayout'
import { careerText } from '../../lib/careers'
import { apiErrorText, useLocale } from '../../lib/locale'
import '../../styles/career-demo.css'

export function RequestState({ loading, error, retry }) {
  const { t } = useLocale()
  if (loading) return <p role="status">{t('Loading…', '正在加载…')}</p>
  if (!error) return null

  const message = [400, 404].includes(error.status)
    ? t('This item could not be opened. Check the link or return to the list.', '无法打开此项目。请检查链接或返回列表。')
    : error.status === 409
      ? t('The request conflicts with the current progress. Reload before trying again.', '请求与当前进度冲突，请重新加载后重试。')
      : apiErrorText(error, t)
  return <div role="alert"><p>{message}</p>{retry && <button onClick={retry}>{t('Retry', '重试')}</button>}</div>
}

export default function DemoPanel({ title, children }) {
  return <DashboardLayout>
    <section className="career-demo">
      <h1>{title}</h1>
      {children}
    </section>
  </DashboardLayout>
}

export function Recommendations({ data, cardLayout = false, careerAction }) {
  const { t } = useLocale()
  return <>
    {data.personalization?.status === 'ai' && <p role="status">{data.personalization.ranking_source === 'ai'
      ? t('AI-ranked career recommendations', '由 AI 排序的职业推荐')
      : t('AI guidance added to your assessment results', '已为你的测评结果添加 AI 指导')}</p>}
    {data.personalization?.status === 'fallback' && <p role="status">{t(
      'These recommendations use your assessment results. AI personalization is unavailable.',
      '这些建议基于您的测评结果。AI 个性化分析暂不可用。'
    )}</p>}
    {data.personalization?.overview && <p>{data.personalization.overview}</p>}
    <ul className={cardLayout ? 'my-matches-results' : 'career-demo-results'}>
      {data.professions?.map((career) => {
        const { title, summary, field } = careerText(career, data.language)
        return <li key={career.slug ?? career.id ?? title} className={cardLayout ? 'my-matches-card' : undefined}>
          {cardLayout && <div className="my-matches-card__top">
            <span className="my-matches-card__icon"><BriefcaseBusiness size={21} aria-hidden="true" /></span>
            {field && <span className="my-matches-card__category">{field}</span>}
          </div>}
          <h3 className={cardLayout ? 'my-matches-card__title' : undefined}>{title}</h3>
          {summary && <p className={cardLayout ? 'my-matches-card__description' : undefined}>{summary}</p>}
          {career.reason && <p>{career.reason}</p>}
          {career.ai_explanation && <p>{career.ai_explanation}</p>}
          <ProfessionAnalysis career={career} />
          {careerAction?.(career)}
        </li>
      })}
    </ul>
  </>
}
