import { useLocale } from '../../lib/locale'

function Analysis({ title, analysis }) {
  const { t } = useLocale()
  if (!analysis) return null
  const evidenceLabels = {
    self_reported_ability: t('Self-reported ability', '自述能力'),
    interest: t('Reported interest', '自述兴趣'),
    preference: t('Reported preference', '自述偏好'),
    reflection: t('Assessment reflection', '测评反思'),
    recorded_practice: t('Recorded practical assessment', '已记录的实操评估'),
    self_reported_skill: t('Self-reported skill', '自评技能'),
    resume_claim: t('Statement from your résumé', '简历中的自述')
  }
  return <details>
    <summary>{title}</summary>
    {analysis.evidence?.length > 0 && <>
      <h4>{t('Supporting evidence', '支持依据')}</h4>
      <ul>{analysis.evidence.map((item) => <li key={item.id}>
        <strong>{evidenceLabels[item.kind] ?? t('Evidence', '依据')}</strong>
        {item.prompt && <p>{item.prompt}</p>}
        <p>{item.text}{item.level != null && t(` · Level ${item.level}/5`, ` · ${item.level}/5 级`)}</p>
      </li>)}</ul>
    </>}
    {analysis.requirements?.length > 0 && <>
      <h4>{t('Catalog requirements considered', '参考的职业目录要求')}</h4>
      <ul>{analysis.requirements.map(({ id, name }) => <li key={id}>{name}</li>)}</ul>
    </>}
    {analysis.skill_gaps?.length > 0 && <>
      <h4>{t('Skills to review for this role', '此职业需要查看的技能')}</h4>
      <ul>{analysis.skill_gaps.map((gap) => <li key={gap.key}>{gap.name}</li>)}</ul>
    </>}
    {analysis.catalog_education && <p><strong>{t('Typical education', '常见教育要求')}</strong> {analysis.catalog_education}</p>}
    {analysis.difficulty && <p><strong>{t('Potential difficulty', '潜在困难')}</strong> {analysis.difficulty}</p>}
    {analysis.uncertainty && <p><strong>{t('What to verify', '需要核实的事项')}</strong> {analysis.uncertainty}</p>}
    {analysis.next_step && <p><strong>{t('Practical next step', '实践下一步')}</strong> {analysis.next_step}</p>}
  </details>
}

export default function ProfessionAnalysis({ career }) {
  const { t } = useLocale()
  return <>
    <Analysis title={t('Why this role fits', '为什么推荐此职业')} analysis={career.analysis} />
    <Analysis title={t('AI guidance', 'AI 指导')} analysis={career.ai_analysis} />
  </>
}
