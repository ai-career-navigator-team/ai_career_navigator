import { useState } from 'react'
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
  const catalog = useDemoResource('/api/careers')
  const mutation = useMutation()
  const [selection, setSelection] = useState('')
  const [comparison, setComparison] = useState(null)
  const [includeAi, setIncludeAi] = useState(false)
  const [resume, setResume] = useState(emptyResumeSelection)
  const professions = catalog.data?.map((item) => ({ id: item.id, ...careerText(item, locale) }))
    .sort((a, b) => a.title.localeCompare(b.title, locale))
  const result = comparison?.skills === skills && comparison.locale === locale && comparison.selection === selection
    ? comparison.result : null

  return <section id="skill-comparison" className="skill-profile__panel">
    <h2>{t('Compare skills with a profession', '比较职业所需技能')}</h2>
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
      <button disabled={!selection || mutation.busy}>{mutation.busy ? t('Comparing…', '正在比较…') : t('Compare skills', '比较技能')}</button>
    </form>
    <RequestState error={mutation.error} />
    {result && <>
      <ResumeGuidance guidance={result.resume_guidance} />
      <p>{t('The catalog uses a planning target. Check the requirements for each role separately.', '目录使用规划目标。请确认各岗位的实际要求。')}</p>
      {result.careers[0]?.requirements_status === 'unavailable' ? <p>{t('No skill requirements are available for this role.', '此职业暂无技能要求。')}</p>
        : result.prioritized_gaps.length === 0 && <p>{t('No gaps in this comparison.', '此比较中没有发现技能差距。')}</p>}
      {result.guidance.recommendations.length > 0 && <p>{result.guidance.status === 'ai' ? t('AI practice suggestions', 'AI 练习建议')
        : t('Rule-based suggestions', '基于规则的建议')}</p>}
      <ul className="skill-comparison__results">{result.prioritized_gaps.map((gap) => <li key={gap.key}>
        <strong>{gap.name}</strong>
        <p>{gap.current_level == null ? t('No level recorded', '尚未记录等级') : t(`Current level: ${gap.current_level}/5`, `当前等级：${gap.current_level}/5`)}</p>
        <p>{result.guidance.recommendations.find((item) => item.skill_key === gap.key)?.action}</p>
      </li>)}</ul>
    </>}
  </section>
}
