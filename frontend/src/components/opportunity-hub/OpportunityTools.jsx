import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../lib/locale'
import { useSession } from '../../session/session'
import { RequestState } from '../career-demo/DemoPanel'
import useDemoResource from '../career-demo/useDemoResource'
import { ExternalLink } from '../connected/ConnectedControls'
import { httpsLink, useMutation } from '../connected/requests'

export function OrganizationSearch() {
  const { t, locale } = useLocale()
  const [query, setQuery] = useState('')
  const search = useDemoResource(query ? '/api/jobs/organizations?' + new URLSearchParams({ q: query, language: locale }) : null)
  return <section className="opportunity-hub-categories career-demo opportunity-hub-workspace" id="organization-search">
    <h2>{t('Explore Organizations', '探索组织')}</h2>
    <p>{t('Search the Research Organization Registry for research and educational organizations.', '在研究机构注册库中查询科研和教育组织。')}</p>
    <form className="connected-form" onSubmit={(event) => {
      event.preventDefault()
      const next = new FormData(event.currentTarget).get('q').trim()
      if (!next) return
      if (query === next) search.reload()
      else setQuery(next)
    }}>
      <label>{t('Organization name', '组织名称')}<input name="q" required maxLength={120} /></label>
      <button disabled={search.loading}>{t('Search organizations', '搜索组织')}</button>
    </form>
    <RequestState {...search} retry={search.reload} />
    {search.data?.availability === 'not_configured' && <p>{t('The organization registry is not configured.', '尚未配置组织注册库。')}</p>}
    {search.data?.availability === 'available' && !search.data.organizations.length && <p>{t('No matching organizations.', '没有匹配的组织。')}</p>}
    <ul className="career-demo-results">{search.data?.organizations.map((item) => <li key={item.id}>
      <h3><ExternalLink url={item.id}>{item.name}</ExternalLink></h3>
      <p>{[item.location, item.country, item.provider].filter(Boolean).join(' · ')}</p>
    </li>)}</ul>
  </section>
}

export function OpportunityAnalysis({ jobs, professions, onLoadJobs, loadingJobs }) {
  const { t, locale } = useLocale()
  const { user } = useSession()
  const resumes = useDemoResource(user.is_guest ? null : '/api/resumes')
  const mutation = useMutation()
  const resumePaging = useMutation()
  const [savedId, setSavedId] = useState('')
  const [resumeId, setResumeId] = useState('')
  const [consent, setConsent] = useState(false)
  const [result, setResult] = useState(null)
  const bodyLocale = result?.language
  return <section className="opportunity-hub-categories career-demo opportunity-hub-workspace" id="opportunity-analysis">
    <h2>{t('Opportunity Analyzer', '机会分析')}</h2>
    {user.is_guest ? <Link to="/signup">{t('Create an account to analyze opportunities.', '创建账户以分析机会。')}</Link> : <>
      <p>{t('Paste an opportunity description to compare it with your recorded skills and goals. The analysis is not saved.', '粘贴机会描述，与已记录的技能和目标进行比较。分析结果不会保存。')}</p>
      <form className="connected-form" onSubmit={(event) => {
        event.preventDefault()
        const form = event.currentTarget
        const fields = new FormData(form)
        const description = fields.get('description').trim()
        const title = fields.get('title')?.trim()
        const url = fields.get('url')?.trim()
        const profession = fields.get('profession_slug')
        if (!description || (!savedId && !title)) return
        if (url && !httpsLink(url)) {
          form.elements.namedItem('url').setCustomValidity(t('Enter a valid HTTPS link.', '请输入有效的 HTTPS 链接。'))
          form.reportValidity()
          return
        }
        setResult(null)
        setConsent(false)
        void mutation.run(async (request) => setResult(await request('/api/jobs/analyze', {
          method: 'POST', body: {
            ...(savedId ? { saved_job_id: savedId } : { title, ...(url ? { url } : {}) }),
            description, language: locale,
            ...(profession ? { profession_slug: profession } : {}),
            ...(resumeId && consent ? { resume_context: { resume_id: resumeId, consent: true } } : {})
          }
        })))
      }}>
        <fieldset disabled={mutation.busy}>
          <label>{t('Saved opportunity', '已保存的机会')}<select value={savedId} onChange={(event) => setSavedId(event.target.value)}>
            <option value="">{t('Enter an opportunity', '输入机会信息')}</option>
            {jobs.map((job) => <option value={job.id} key={job.id}>{job.title}</option>)}
          </select></label>
          {onLoadJobs && <button type="button" disabled={loadingJobs} onClick={onLoadJobs}>{t('Load more opportunities', '加载更多机会')}</button>}
          {!savedId && <>
            <label>{t('Opportunity title', '机会名称')}<input name="title" required maxLength={200} /></label>
            <label>{t('Opportunity link (optional)', '机会链接（可选）')}<input name="url" type="url" maxLength={2048}
              onInput={(event) => event.currentTarget.setCustomValidity('')} /></label>
          </>}
          <label>{t('Opportunity description', '机会描述')}<textarea name="description" required maxLength={10000} /></label>
          <label>{t('Related profession', '相关职业')}<select name="profession_slug">
            <option value="">{t('None', '无')}</option>
            {professions.map(({ slug, title }) => <option key={slug} value={slug}>{title}</option>)}
          </select></label>
          <label>{t('Résumé context (optional)', '简历背景（可选）')}<select value={resumeId} onChange={(event) => {
            setResumeId(event.target.value)
            setConsent(false)
          }}>
            <option value="">{t('Do not use a résumé', '不使用简历')}</option>
            {resumes.data?.resumes.map((resume) => <option key={resume.id} value={resume.id}>{resume.title}</option>)}
          </select></label>
          {resumes.data?.next_offset != null && <button type="button" disabled={resumePaging.busy} onClick={() =>
            resumePaging.run(async (request) => {
              const next = await request('/api/resumes?offset=' + resumes.data.next_offset)
              resumes.setData({ ...next, resumes: [...resumes.data.resumes, ...next.resumes] })
            })
          }>{t('Load more résumés', '加载更多简历')}</button>}
          {resumeId && <label><input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} />
            {t('Allow résumé excerpts to be used for this analysis only.', '仅允许本次分析使用简历摘录。')}</label>}
          <button>{t('Analyze opportunity', '分析机会')}</button>
        </fieldset>
      </form>
      <RequestState {...resumes} retry={resumes.reload} />
      <RequestState error={resumePaging.error} />
      <RequestState error={mutation.error} />
      {mutation.busy && <p role="status">{t('Analyzing opportunity…', '正在分析机会…')}</p>}
      {result && <section aria-label={t('Opportunity analysis results', '机会分析结果')}>
        <h3>{result.opportunity.title}</h3>
        {result.opportunity.url && <ExternalLink url={result.opportunity.url}>{t('Open source', '打开来源')}</ExternalLink>}
        <p role="status">{result.personalization.status === 'ai' ? t('AI-assisted analysis', 'AI 辅助分析')
          : t('Fallback analysis based on recorded evidence', '基于已记录证据的备用分析')}</p>
        {result.resume_evidence_used && <p>{t('Résumé evidence included', '已使用简历证据')}</p>}
        {result.career_goals && <p lang={bodyLocale}>{t('Career goals', '职业目标')} · {result.career_goals}</p>}
        <h4>{t('Matched recorded skills', '匹配的已记录技能')}</h4>
        {result.matched_skills.length ? <ul>{result.matched_skills.map((skill) => <li key={skill.name}>
          {skill.name}{skill.self_reported_level != null && ' · ' + t('Self-reported', '自评') + ' ' + skill.self_reported_level}
          {skill.practical_level != null && ' · ' + t('Practical', '实操') + ' ' + skill.practical_level}
        </li>)}</ul> : <p>{t('No matched skills were found in your records.', '你的记录中未找到匹配的技能。')}</p>}
        {!!result.skills_to_verify.length && <><h4>{t('Skills to verify', '待核实技能')}</h4>
          <ul>{result.skills_to_verify.map((skill) => <li key={skill}>{skill}</li>)}</ul></>}
        <h4>{t('Recommended next steps', '建议的后续步骤')}</h4>
        <ul lang={bodyLocale}>{result.recommendations.map(({ action, text, evidence }, index) => <li key={action + index}>
          <p>{text}</p>{evidence?.text && <blockquote>{evidence.text}</blockquote>}
        </li>)}</ul>
      </section>}
    </>}
  </section>
}
