import { useId, useState } from 'react'
import { Brain, Compass, ListOrdered, Sparkles, Star, TrendingUp } from 'lucide-react'
import { Link } from 'react-router-dom'
import { RequestState } from '../career-demo/DemoPanel'
import useDemoResource from '../career-demo/useDemoResource'
import ResumeConsent from '../ai-assistant/ResumeConsent'
import ResumeGuidance from '../connected/ResumeGuidance'
import { emptyResumeSelection, resumeContext } from '../connected/resumeContext'
import { useMutation } from '../connected/requests'
import { careerText } from '../../lib/careers'
import { useLocale } from '../../lib/locale'
import '../../styles/connected-pages.css'

export default function SkillComparison({ skills }) {
  const { t, locale } = useLocale()
  const titleId = useId()
  const catalog = useDemoResource('/api/careers')
  const mutation = useMutation()
  const [search, setSearch] = useState('')
  const [selection, setSelection] = useState('')
  const [comparison, setComparison] = useState(null)
  const [includeAi, setIncludeAi] = useState(false)
  const [resume, setResume] = useState(emptyResumeSelection)
  const professions = catalog.data?.map((item) => ({ id: item.id, ...careerText(item, locale) }))
    .filter(item => String(item.id) === selection || item.title.toLowerCase().includes(search.trim().toLowerCase()))
    .sort((a, b) => a.title.localeCompare(b.title, locale))
  const result = comparison?.skills === skills && comparison.locale === locale && comparison.selection === selection
    ? comparison.result : null

  return <section id="skill-comparison" className="skill-profile__panel skill-insights" aria-labelledby={titleId}>
    <header className="skill-profile__feature">
      <span className="skill-profile__icon"><Sparkles size={22} aria-hidden="true" /></span>
      <div><h2 id={titleId}>{t('AI Insights', 'AI 洞察')}</h2>
        <p>{t('Compare your skills with a profession and explore learning priorities.', '比较你的技能与职业要求，探索学习重点。')}</p></div>
    </header>
    <RequestState {...catalog} retry={catalog.reload} />
    <form className="connected-form skill-comparison__form" onSubmit={(event) => {
      event.preventDefault()
      if (!selection) return
      const context = includeAi ? resumeContext(resume) : {}
      setResume(emptyResumeSelection)
      setComparison(null)
      void mutation.run(async (request) => {
        const result = await request('/api/skills/compare', { method: 'POST', body: {
          career_ids: [Number(selection)], language: locale, include_ai: includeAi, ...context
        } })
        setComparison({ result, skills, selection, locale })
      })
    }}>
      <label>{t('Search professions', '搜索职业')}<input type="search" value={search}
        onChange={event => setSearch(event.target.value)} /></label>
      <label>{t('Profession', '职业')}<select value={selection} required disabled={mutation.busy || !professions}
        onChange={(event) => setSelection(event.target.value)}>
        <option value="">{t('Choose a profession', '选择职业')}</option>
        {professions?.map((profession) => <option key={profession.id} value={profession.id}>{profession.title}</option>)}
      </select></label>
      <label><input type="checkbox" checked={includeAi} disabled={mutation.busy} onChange={(event) => {
        setIncludeAi(event.target.checked)
        if (!event.target.checked) setResume(emptyResumeSelection)
      }} /> {t('Request AI practice suggestions', '请求 AI 练习建议')}</label>
      {includeAi && <ResumeConsent schema="SkillCompare" selection={resume} onChange={setResume} disabled={mutation.busy} />}
      <button className="skill-insights__generate" disabled={!selection || mutation.busy}>{mutation.busy ? t('Comparing…', '正在比较…') : t('Compare skills', '比较技能')}</button>
    </form>
    <RequestState error={mutation.error} />
    {result && <>
      <div className="skill-insights__sections">
        {[
          [Brain, t('Skill Profile Analysis', '技能档案分析'), [t('The catalog uses planning targets. Review each role’s actual requirements.', '目录采用规划目标，请查看各岗位的实际要求。')]],
          [Star, t('Key Strengths', '主要优势'), (result.careers[0]?.requirements ?? []).filter(item => item.status === 'meets_target').map(item => item.name)],
          [TrendingUp, t('Areas for Improvement', '可改进之处'), result.prioritized_gaps.filter(item => item.current_level != null).map(item => item.name)],
          [Compass, t('Missing or Unrated Skills', '缺失或未评级的技能'), result.prioritized_gaps.filter(item => item.current_level == null).map(item => item.name)],
          [ListOrdered, t('Learning Priorities', '学习重点'), result.guidance.recommendations.map(item => item.action)]
        ].map(([Icon, title, items]) => <div className="skill-insights__section" key={title}>
          <Icon size={17} aria-hidden="true" /><div><h3>{title}</h3>
          {items.length ? <ul>{items.map((item, index) => <li key={index}>{item}</li>)}</ul>
            : <p>{t('No items identified.', '暂无相关项目。')}</p>}</div>
        </div>)}
      </div>
      <ul className="skill-insights__sections">
        {(result.careers[0]?.requirements ?? []).map(item => {
          const saved = skills?.find(skill => skill.id === String(item.skill_id))
          return <li key={item.key}>
            {item.name} · {item.status === 'missing' ? t('Missing', '缺失') : item.current_level ?? t('Unrated', '未评级')}
            {' · '}{t('Planning target', '规划目标')} {item.target_level}/5
            {item.evidence === 'practical' && t(' · Assessed', ' · 实操评估')}
            {item.evidence === 'self_reported' && t(' · Self-reported', ' · 自评')}
            {saved && item.status !== 'meets_target' && <>{' '}<Link to={`/my-skills/development?skillId=${saved.id}`}>
              {t('Develop this skill', '提升此技能')}
            </Link></>}
          </li>
        })}
      </ul>
      <p className="skill-insights__note">{result.guidance.status === 'ai' ? t('AI practice suggestions', 'AI 练习建议')
        : result.guidance.status === 'fallback' ? t('Rule-based suggestions', '基于规则的建议') : null}</p>
      <ResumeGuidance guidance={result.resume_guidance} />
    </>}
    <div className="skill-insights__actions">
      <Link to="/my-skills/comparison/compare">{t('Compare saved skills', '比较已记录技能')}</Link>
      <Link to="/my-skills/development">{t('View Skill Development', '查看技能发展')}</Link>
    </div>
  </section>
}
