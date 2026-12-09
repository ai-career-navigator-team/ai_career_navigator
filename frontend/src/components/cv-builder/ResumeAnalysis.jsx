import { useState } from 'react'
import { apiErrorText, useLocale } from '../../lib/locale.js'

function VersionSummary({ record }) {
  const { t } = useLocale()
  const data = record.data
  return <article className="app-workspace-surface">
    <h3>{record.title}</h3>
    <p>{data?.basicInformation?.summary}</p>
    <h4>{t('Experience', '工作经历')}</h4>
    <ul>{data?.workExperience?.map(({ id, jobTitle, company, description }) => <li key={id}>
      <strong>{[jobTitle, company].filter(Boolean).join(' · ')}</strong><p>{description}</p>
    </li>)}</ul>
    <h4>{t('Skills', '技能')}</h4>
    <p>{[...(data?.skills?.technicalSkills ?? []), ...(data?.skills?.softSkills ?? [])].join(t(', ', '、'))}</p>
  </article>
}

export default function ResumeAnalysis({ cvs, selected, repository, onCopy, onEdit, onBack }) {
  const { t, locale } = useLocale()
  const [id, setId] = useState(selected?.id ?? '')
  const [target, setTarget] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [guidance, setGuidance] = useState(null)
  const [compared, setCompared] = useState(null)
  const versions = cvs.filter(cv => cv.sourceResumeId === id)

  async function updateVersions(operation) {
    if (busy || !id) return
    setBusy(true)
    setError(null)
    try { await operation() } catch (failure) { setError(failure) } finally { setBusy(false) }
  }

  function startCopy() {
    void updateVersions(async () => {
      const origin = await repository.get(id)
      const suffix = t(' (optimized)', '（优化版）')
      const title = [...origin.title].slice(0, 120 - suffix.length).join('') + suffix
      onCopy({ ...origin, id: undefined, sourceResumeId: origin.id, createdAt: undefined, title, status: 'draft' })
    })
  }

  async function analyze(event) {
    event.preventDefault()
    if (busy || !id || !consent) return
    setConsent(false)
    setBusy(true)
    setError(null)
    setGuidance(null)
    try {
      const result = await repository.analyze(id, target)
      setGuidance(result.guidance)
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="cv-builder-placeholder">
      <button type="button" className="cv-builder-back-button" onClick={onBack} disabled={busy}>{t('Back', '返回')}</button>
      <h1>{t('Optimize CV', '优化简历')}</h1>
      <form onSubmit={analyze}>
        <fieldset disabled={busy}>
          <label>{t('Saved CV', '已保存的简历')}
            <select value={id} required onChange={(event) => { setId(event.target.value); setConsent(false); setGuidance(null); setCompared(null) }}>
              <option value="">{t('Choose a CV', '选择简历')}</option>
              {cvs.map((cv) => <option key={cv.id} value={cv.id}>{cv.title}</option>)}
            </select>
          </label>
          <label>{t('Target role (optional)', '目标岗位（可选）')}
            <input value={target} maxLength={120} onChange={(event) => { setTarget(event.target.value); setConsent(false) }} />
          </label>
          <label>
            <input type="checkbox" checked={consent} disabled={!id} onChange={(event) => setConsent(event.target.checked)} />
            {t('I agree to share excerpts from this resume with the AI provider for this analysis.',
              '我同意为本次分析向 AI 服务提供方分享该简历的摘录。')}
          </label>
          <button className="cv-design-action" disabled={!id || !consent}
            type="submit">{t('Request feedback', '获取反馈')}</button>
        </fieldset>
      </form>
      {busy && <p role="status">{t('Analyzing CV…', '正在分析简历…')}</p>}
      {error && <p role="alert">{apiErrorText(error, t)}</p>}
      {guidance && (
        <section>
          <h2>{guidance.status === 'ai' ? t('AI suggestions', 'AI 建议') : t('Basic suggestions', '基础建议')}</h2>
          <ul>{guidance.suggestions.map(({ action, evidence }, index) => (
            <li key={index}>{action}{evidence?.quote && <blockquote>{evidence.quote}</blockquote>}</li>
          ))}</ul>
        </section>
      )}
      {id && <section className="app-workspace-surface">
        <h2>{t('Optimization versions', '优化版本')}</h2>
        <p>{t('Review suggestions and apply your own edits in a new résumé version.', '审阅建议，并在新的简历版本中编辑。')}</p>
        <button disabled={busy} onClick={startCopy}>{t('Open editable copy', '打开可编辑副本')}</button>
        <ul>{versions.map(version => <li key={version.id}>
          <strong>{version.title}</strong> · {new Date(version.createdAt).toLocaleDateString(locale)}{' '}
          <button disabled={busy} onClick={() => updateVersions(async () => {
            const records = await Promise.all([repository.get(id), repository.get(version.id)])
            setCompared(records)
          })}>{t('Compare versions', '比较版本')}</button>{' '}
          <button disabled={busy} onClick={() => updateVersions(async () => onEdit(await repository.get(version.id)))}>{t('Edit version', '编辑版本')}</button>
        </li>)}</ul>
        {compared && <div className="cv-version-comparison">
          <section><h2>{t('Before optimization', '优化前')}</h2><VersionSummary record={compared[0]} /></section>
          <section><h2>{t('After optimization', '优化后')}</h2><VersionSummary record={compared[1]} /></section>
        </div>}
      </section>}
    </section>
  )
}
