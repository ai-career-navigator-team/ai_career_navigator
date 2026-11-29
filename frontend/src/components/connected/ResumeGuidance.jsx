import { useLocale } from '../../lib/locale'

export default function ResumeGuidance({ guidance }) {
  const { t } = useLocale()
  if (!guidance?.suggestions.length) return null
  return <section className="connected-tools" aria-label={t('Résumé guidance', '简历建议')}>
    <h3>{guidance.status === 'ai' ? t('AI résumé guidance', 'AI 简历建议') : t('Rule-based résumé guidance', '基于规则的简历建议')}</h3>
    <ul>{guidance.suggestions.map(({ code, action, evidence }) => <li key={code}>
      <p>{action}</p>
      {evidence && <blockquote>{evidence.quote}</blockquote>}
    </li>)}</ul>
  </section>
}
