import { useState } from 'react'
import { Languages } from 'lucide-react'
import { apiErrorText, useLocale } from '../../../../../lib/locale'
import { useSession } from '../../../../../session/session'
import { documentLocales } from './documentLocales'
import { customFields, standardSections } from '../sections/sectionCatalog'

function values(record, fields) {
  return fields.map(field => record?.[field]).filter(value => value?.trim())
}

function getOriginalText(cvData) {
  const { basicInformation, workExperience = [], education = [], skills = {}, sections } = cvData
  return [
    ...values(basicInformation, ['jobTitle', 'summary']),
    ...workExperience.flatMap(item => values(item, ['jobTitle', 'company', 'location', 'employmentType', 'startDate', 'endDate', 'description'])),
    ...education.flatMap(item => values(item, ['degree', 'institution', 'fieldOfStudy', 'location', 'startDate', 'endDate', 'grade', 'description'])),
    ...(skills.technicalSkills ?? []),
    ...(skills.softSkills ?? []),
    ...(skills.languages ?? []).flatMap(item => values(item, ['name', 'level'])),
    ...Object.entries(sections?.content ?? {}).filter(([id]) => id !== 'references' && standardSections[id]).flatMap(([id, entries]) =>
      entries.flatMap(entry => values(entry, standardSections[id].fields.map(({ key }) => key)))
    ),
    ...(sections?.custom ?? []).flatMap(({ title, entries }) =>
      [title, ...entries.flatMap(entry => values(entry, customFields.map(({ key }) => key)))]
    )
  ].join('\n\n')
}

export default function AITranslationPanel({ cvData, locale }) {
  const { t } = useLocale()
  const { request } = useSession()
  const [text, setText] = useState('')
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const original = getOriginalText(cvData)
  const target = locale === 'zh-Hans' ? 'zh-CN' : locale
  const limit = 2400
  const length = [...text].length

  async function translate() {
    if (busy || !consent || !text.trim() || length > limit) return
    setBusy(true)
    setConsent(false)
    setResult(null)
    setError(null)
    try {
      setResult(await request('/api/resumes/translate', {
        method: 'POST', body: { text, target_language: target, consent: true }
      }))
    } catch (failure) {
      setError(failure)
    } finally {
      setBusy(false)
    }
  }

  function update(value) {
    setText(value)
    setResult(null)
    setConsent(false)
  }

  return <section className="cv-international-card">
    <h4><Languages size={18} aria-hidden="true" /> {t('AI Translation', 'AI 翻译')}</h4>
    <p>{t('Review the excerpt before sending it. Copy any translated text you want to use into your résumé.',
      '发送前请检查摘录内容。可将需要的译文复制到简历中。')}</p>
    <p>{t('Target language', '目标语言')} · <span lang={locale}>{documentLocales[locale]?.name}</span></p>
    <button type="button" className="cv-design-action" disabled={!original || busy}
      onClick={() => update([...original].slice(0, limit).join(''))}>
      {t('Load résumé excerpt', '载入简历摘录')}
    </button>
    <label className="cv-gallery-field">
      <span>{t('Excerpt to translate', '待翻译摘录')} · {length}/{limit}</span>
      <textarea dir="auto" rows={5} value={text} disabled={busy} onChange={event => update(event.target.value)} />
    </label>
    <label className="cv-gallery-field">
      <span><input type="checkbox" checked={consent} disabled={busy || !text.trim() || length > limit}
        onChange={event => setConsent(event.target.checked)} />{' '}
      {t('I agree to share this excerpt with the AI provider for translation.', '我同意将此摘录分享给 AI 服务提供方用于翻译。')}</span>
    </label>
    <button type="button" className="cv-design-action" disabled={busy || !consent} onClick={translate}>
      {busy ? t('Translating…', '正在翻译…') : t('Translate excerpt', '翻译摘录')}
    </button>
    {error && <p role="alert">{apiErrorText(error, t)}</p>}
    {result?.status === 'unavailable' && <p role="status">{t('Translation is unavailable. The original excerpt is still here.',
      '翻译暂不可用，原文摘录已保留。')} {result.reason && <code>{result.reason}</code>}</p>}
    {result?.status === 'ai' && <label className="cv-gallery-field">
      <span>{t('Translated excerpt', '译文摘录')}</span>
      <textarea lang={result.target_language} dir="auto" rows={5} value={result.translation} readOnly />
    </label>}
  </section>
}
