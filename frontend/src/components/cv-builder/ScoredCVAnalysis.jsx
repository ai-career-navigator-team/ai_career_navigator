import { useState } from 'react'
import { FileText, ScanText, Upload } from 'lucide-react'
import { apiErrorText, useLocale } from '../../lib/locale'
import { useSession } from '../../session/session'
import useDemoResource from '../career-demo/useDemoResource'
import '../../styles/analyze-cv.css'

const endpoint = '/api/resumes/analyses'
const languages = [
  ['ats_compatibility', 'ATS compatibility', 'ATS 兼容性'],
  ['content_quality', 'Content quality', '内容质量'],
  ['structure_formatting', 'Structure and formatting', '结构与格式'],
  ['skills_keywords', 'Skills and keywords', '技能与关键词'],
  ['professional_impact', 'Professional impact', '专业影响力'],
  ['grammar_language', 'Grammar and language', '语法与语言']
]
const fields = [
  ['target_job_title', 'Target job title', '目标岗位'],
  ['industry', 'Industry', '行业'],
  ['specialization', 'Specialization', '专业方向'],
  ['target_country', 'Target market (two-letter country code)', '目标市场（两位国家代码）']
]
const levels = [
  ['student', 'Student', '学生'], ['fresh_graduate', 'Recent graduate', '应届毕业生'],
  ['entry_level', 'Entry level', '初级'], ['mid_level', 'Mid-level', '中级'],
  ['senior_level', 'Senior', '高级'], ['executive', 'Executive', '高管']
]
const sectionLabels = {
  personal_information: ['Contact', '联系方式'],
  professional_summary: ['Summary', '个人简介'],
  education: ['Education', '教育背景'],
  work_experience: ['Experience', '工作经历'],
  skills: ['Skills', '技能'],
  projects: ['Projects', '项目经历'],
  certifications: ['Certifications', '证书'],
  languages: ['Languages', '语言'],
  volunteering: ['Volunteering', '志愿服务'],
  other: ['Other', '其他']
}
const mediaTypes = {
  pdf: 'application/pdf',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
}

function Scores({ report, t }) {
  const score = (value) => value == null ? t('Unavailable', '暂无评分') : Math.round(value) + ' / 100'
  return <section className="analysis-results" lang={report.settings.language}>
    <section className="analyze-cv-card analysis-score-overview">
      <h2>{t('Overall CV score', '简历综合评分')}</h2>
      <div className="analysis-score-overview-body">
        {report.overall.score != null && <div className="analysis-score-ring"
          data-band={report.overall.classification?.id} role="img"
          aria-label={t(`${Math.round(report.overall.score)} out of 100`, `满分 100，得分 ${Math.round(report.overall.score)}`)}>
          <svg viewBox="0 0 120 120" aria-hidden="true">
            <circle cx="60" cy="60" r="52" />
            <circle cx="60" cy="60" r="52" pathLength="100"
              strokeDasharray={`${report.overall.score} 100`} transform="rotate(-90 60 60)" />
          </svg>
          <span aria-hidden="true"><strong>{Math.round(report.overall.score)}</strong> / 100</span>
        </div>}
        <div>
          <p className="analysis-score-label" data-band={report.overall.classification?.id}>
            {report.overall.classification?.label ?? score(report.overall.score)}
          </p>
          <p>{report.evaluation_summary}</p>
        </div>
      </div>
    </section>
    {report.ai && <p role="status">{report.ai.status === 'ai'
      ? t('AI-assisted analysis', 'AI 辅助分析')
      : report.ai.status === 'fallback'
        ? t('AI is unavailable. This report uses local checks.', 'AI 暂不可用。本报告使用本地检查。')
        : t('Local checks only. No AI analysis was used.', '仅使用本地检查，未使用 AI 分析。')}</p>}
    <h2>{t('Score breakdown', '评分明细')}</h2>
    <div className="analysis-category-grid">{report.categories.map((category) => {
      const label = languages.find(([id]) => id === category.id)
      return <article className="analyze-cv-card analysis-category-card" key={category.id}>
        <h3>{label ? t(label[1], label[2]) : category.id}</h3>
        <p>{score(category.score)} · {t('Rubric weight', '评分权重')} {category.weight}%</p>
        {category.score != null && <progress value={category.score} max={100} />}
        {category.criteria.some((item) => item.explanation) && <details>
          <summary>{t('View details', '查看详情')}</summary>
          <ul>{category.criteria.filter((item) => item.explanation).map((item) => <li key={item.id}>{item.explanation}</li>)}</ul>
        </details>}
      </article>
    })}</div>
    {report.sections?.some(({ findings }) => findings.length > 0) && <section className="analyze-cv-card">
      <h2>{t('Section analysis', '章节分析')}</h2>
      {report.sections.filter(({ findings }) => findings.length > 0).map(({ id, findings }) => {
        const labels = sectionLabels[id]
        return <details className="analysis-section-card" key={id}>
          <summary className="analysis-section-trigger">{labels ? t(...labels) : id}</summary>
          <ul className="analysis-section-body">{findings.map((finding) => <li key={finding.criterion_id}>{finding.explanation ?? t(`${finding.points} / ${finding.max_points} points`, `${finding.points} / ${finding.max_points} 分`)}</li>)}</ul>
        </details>
      })}
    </section>}
    <section className="analyze-cv-card">
      <h2>{t('Recommendations', '改进建议')}</h2>
      <ul>{report.recommendations.map((item, index) => <li key={item.code + index}>
        <p>{item.improvement}</p>
        {item.original_content && <blockquote>{item.original_content}</blockquote>}
        {item.suggested_revision && <p><strong>{t('Suggested template', '建议模板')}</strong> {item.suggested_revision}</p>}
      </li>)}</ul>
      <h3>{t('Analysis limitations', '分析限制')}</h3>
      <ul>{report.limitations.map((item) => <li key={item.code}>{item.message}</li>)}</ul>
    </section>
  </section>
}

export default function ScoredCVAnalysis({ cvs, selected, onBack }) {
  const { t, locale } = useLocale()
  const { request } = useSession()
  const library = useDemoResource(endpoint)
  const [id, setId] = useState(selected?.id ?? '')
  const [file, setFile] = useState(null)
  const [settings, setSettings] = useState({})
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState(null)
  const [report, setReport] = useState(null)

  async function run(action) {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await action()
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  function analyze(event) {
    event.preventDefault()
    if (!file && !id) return
    const options = Object.fromEntries(Object.entries(settings).map(([key, value]) => [key, value.trim()]).filter(([, value]) => value))
    const body = { ...options, language: locale, consent }
    setConsent(false)
    setReport(null)
    void run(async () => {
      if (!file) {
        setReport(await request(endpoint, { method: 'POST', body: { ...body, resume_id: id } }))
        return
      }
      const type = mediaTypes[file.name.split('.').at(-1)?.toLowerCase()]
      if (!type || !file.size || file.size > 5 * 1024 * 1024) throw new Error('document')
      const query = new URLSearchParams(body)
      setReport(await request(endpoint + '/upload?' + query, { method: 'POST', rawBody: file.slice(0, file.size, type) }))
    })
  }

  function save() {
    const { resume_id, report: content, save_token } = report
    void run(async () => {
      setReport(await request(endpoint + '/save', { method: 'POST', body: { resume_id, report: content, save_token } }))
      library.reload()
    })
  }

  function remove(reportId) {
    if (!window.confirm(t('Delete this saved report?', '删除此已保存的报告？'))) return
    void run(async () => {
      await request(endpoint + '/' + reportId, { method: 'DELETE' })
      setReport((current) => current?.id === reportId ? null : current)
      library.reload()
    })
  }

  function change(key, value) {
    setSettings((current) => ({ ...current, [key]: value }))
    setConsent(false)
  }

  return <section className="analyze-cv">
    <header className="analyze-cv-header">
      <h1>{t('Analyze CV', '分析简历')}</h1>
      <p>{t('Review ATS compatibility, scores by category, and recommendations for your CV.', '查看 ATS 兼容性、分类评分和简历改进建议。')}</p>
    </header>
    <form onSubmit={analyze}>
      <fieldset disabled={busy}>
        <section className="analyze-cv-section">
          <h2>{t('01. Select a CV', '01. 选择简历')}</h2>
          <div className="analyze-cv-source-grid">
            <label className="analyze-cv-card analyze-cv-source analyze-cv-field">
              <span className="analyze-cv-icon"><Upload aria-hidden="true" /></span>{t('Upload a PDF or DOCX', '上传 PDF 或 DOCX')}
              <input type="file" accept=".pdf,.docx" onChange={(event) => {
                setFile(event.target.files[0] ?? null)
                setId('')
                setConsent(false)
              }} />
              <small>{t('Up to 5 MiB', '最大 5 MiB')}</small>
            </label>
            <label className="analyze-cv-card analyze-cv-source analyze-cv-field">
              <span className="analyze-cv-icon"><FileText aria-hidden="true" /></span>{t('Saved CV', '已保存的简历')}
              <select value={id} disabled={Boolean(file)} onChange={(event) => { setId(event.target.value); setConsent(false) }}>
                <option value="">{t('Choose a CV', '选择简历')}</option>
                {cvs.map((cv) => <option key={cv.id} value={cv.id}>{cv.title}</option>)}
              </select>
              {file && <button className="analyze-cv-button" type="button" onClick={(event) => {
                event.currentTarget.form.querySelector('input[type=file]').value = ''
                setFile(null)
                setConsent(false)
              }}>{t('Clear upload', '清除上传文件')}</button>}
            </label>
          </div>
        </section>
        <section className="analyze-cv-section">
          <h2>{t('02. Analysis settings', '02. 分析设置')}</h2>
          <div className="analyze-cv-card analyze-cv-settings-grid">
            {fields.map(([key, en, zh]) => <label className="analyze-cv-field" key={key}>{t(en, zh)}
              <input maxLength={key === 'target_country' ? 2 : 120} pattern={key === 'target_country' ? '[A-Z]{2}' : undefined}
                value={settings[key] ?? ''} onChange={(event) => change(key, key === 'target_country' ? event.target.value.toUpperCase() : event.target.value)} />
            </label>)}
            <label className="analyze-cv-field">{t('Career level', '职业阶段')}
              <select value={settings.career_level ?? ''} onChange={(event) => change('career_level', event.target.value)}>
                <option value="">{t('Optional', '可选')}</option>
                {levels.map(([key, en, zh]) => <option key={key} value={key}>{t(en, zh)}</option>)}
              </select>
            </label>
            <label><input type="checkbox" checked={consent} onChange={(event) => setConsent(event.target.checked)} />{' '}
              {t('Allow the AI provider to analyze redacted excerpts for this request. Local checks are available without consent.',
                '允许 AI 服务分析本次请求中的脱敏摘录。未授权时仍可进行本地检查。')}</label>
          </div>
        </section>
      </fieldset>
      <footer className="analyze-cv-actions">
        <button type="button" className="analyze-cv-button" disabled={busy} onClick={onBack}>{t('Back to CV Builder', '返回简历制作')}</button>
        <button className="analyze-cv-button analyze-cv-primary" disabled={busy || (!id && !file)}><ScanText size={18} />{t('Analyze My CV', '分析我的简历')}</button>
      </footer>
    </form>
    {busy && <p role="status">{t('Working…', '正在处理…')}</p>}
    {error && <p role="alert">{error.message === 'document' || [413, 415, 422].includes(error.status)
      ? t('Choose a readable PDF or DOCX up to 5 MiB.', '请选择可读取的 PDF 或 DOCX，最大 5 MiB。')
      : apiErrorText(error, t)}</p>}
    {report && <>
      <Scores report={report.report} t={t} />
      {report.id ? <p role="status">{t('Saved report', '已保存的报告')}</p>
        : <button className="analyze-cv-button" disabled={busy} onClick={save}>{t('Save report', '保存报告')}</button>}
    </>}
    <section className="analyze-cv-section">
      <h2>{t('Saved Analyses', '已保存的分析')}</h2>
      {library.loading && <p role="status">{t('Loading reports…', '正在加载报告…')}</p>}
      {library.error && <><p role="alert">{apiErrorText(library.error, t)}</p>
        <button className="analyze-cv-button" onClick={library.reload}>{t('Retry', '重试')}</button></>}
      {library.data?.reports.length === 0 && <p>{t('No saved reports yet.', '暂无已保存的报告。')}</p>}
      <ul>{library.data?.reports.map((entry) => <li key={entry.id}>
        <button className="analyze-cv-button" disabled={busy} onClick={() => run(async () => setReport(await request(endpoint + '/' + entry.id)))}>
          {t('Open report', '打开报告')} · {new Date(entry.created_at).toLocaleString(locale)}
        </button>
        <button className="analyze-cv-button" disabled={busy} onClick={() => remove(entry.id)}>{t('Delete report', '删除报告')}</button>
      </li>)}</ul>
      {library.data?.next_offset != null && <button className="analyze-cv-button" disabled={busy} onClick={() => run(async () => {
        const next = await request(endpoint + '?offset=' + library.data.next_offset)
        library.setData({ ...next, reports: [...library.data.reports, ...next.reports] })
      })}>{t('Load more', '加载更多')}</button>}
    </section>
  </section>
}
