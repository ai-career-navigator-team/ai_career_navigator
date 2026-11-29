import { Languages } from 'lucide-react'
import { useLocale } from '../../../../../lib/locale'
import { customFields, standardSections } from '../sections/sectionCatalog'

function values(record, fields) {
  return fields.map(field => record?.[field]).filter(value => value?.trim())
}

function getOriginalText(cvData) {
  const { basicInformation, workExperience = [], education = [], skills = {}, sections } = cvData
  return [
    ...values(basicInformation, ['fullName', 'jobTitle', 'email', 'phone', 'location', 'summary']),
    ...workExperience.flatMap(item => values(item, ['jobTitle', 'company', 'location', 'employmentType', 'startDate', 'endDate', 'description'])),
    ...education.flatMap(item => values(item, ['degree', 'institution', 'fieldOfStudy', 'location', 'startDate', 'endDate', 'grade', 'description'])),
    ...(skills.technicalSkills ?? []),
    ...(skills.softSkills ?? []),
    ...(skills.languages ?? []).flatMap(item => values(item, ['name', 'level'])),
    ...Object.entries(sections?.content ?? {}).flatMap(([id, entries]) =>
      entries.flatMap(entry => values(entry, standardSections[id].fields.map(({ key }) => key)))
    ),
    ...(sections?.custom ?? []).flatMap(({ title, entries }) =>
      [title, ...entries.flatMap(entry => values(entry, customFields.map(({ key }) => key)))]
    )
  ].join('\n\n')
}

export default function AITranslationPanel({ cvData }) {
  const { t } = useLocale()

  return (
    <section className="cv-international-card">
      <h4><Languages size={18} aria-hidden="true" /> {t('AI Translation', 'AI 翻译')}
        <span className="cv-international-badge">{t('Unavailable', '暂不可用')}</span>
      </h4>
      <p>{t('Résumé translation requires a translation service.', '简历翻译需要翻译服务。')}</p>
      <details className="cv-international-details">
        <summary>{t('View original content', '查看原文')}</summary>
        <label className="cv-gallery-field">
          <span>{t('Original content', '原文')}</span>
          <textarea dir="auto" rows={5} value={getOriginalText(cvData)} readOnly />
        </label>
      </details>
    </section>
  )
}
