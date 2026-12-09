import { useLocale } from '../../lib/locale'

// Items contain only text and evidence supplied by a caller.
export function MatchSection({ title, items, ordered = false }) {
  if (!items?.length) return null
  const List = ordered ? 'ol' : 'ul'
  return <section>
    <h2>{title}</h2>
    <List>{items.map(({ id, title: name, description, evidence, outcome }, index) =>
      <li key={id ?? index}>
        {name && <strong>{name}</strong>}
        {description && <p>{description}</p>}
        {evidence && <p>{evidence}</p>}
        {outcome && <p>{outcome}</p>}
      </li>
    )}</List>
  </section>
}

export default function CareerMatchDetails({ data }) {
  const { t } = useLocale()
  const personalization = data.personalization
  const namedMatches = (matches) => matches?.map(({ name, reason }) => ({ title: name, evidence: reason }))
  const ratingEvidence = {
    practical: t('Practical assessment', '实操评估'),
    self_reported: t('Self-reported rating', '自评等级')
  }
  const gapStatus = {
    missing: t('Missing from your saved skills', '已保存的技能中尚未记录'),
    unrated: t('No rating recorded', '尚未记录等级'),
    below_target: t('Below the planning target', '低于规划目标')
  }
  return <>
    <MatchSection title={t('Career directions', '职业方向')} items={namedMatches(data.directions)} />
    <MatchSection title={t('Academic fields to explore', '可探索的大学专业方向')}
      items={data.academic_directions?.map((field) => ({
        id: field.slug,
        title: field.title,
        description: field.summary,
        evidence: field.match_basis === 'career_direction'
          ? t('Suggested from your broader career direction.', '根据你的较广泛职业方向推荐。')
          : t('Related professions: ', '相关职业：') + field.related_professions.map(({ title }) => title).join(t(', ', '、'))
      }))} />
    <MatchSection title={t('Specializations', '专业方向')} items={namedMatches(data.specializations)} />
    <MatchSection title={t('Reported strengths and interests', '已报告的优势与兴趣')}
      items={personalization?.strengths?.map((text) => ({ description: text }))} />
    {data.skill_gaps?.prioritized_gaps?.length > 0 && <>
      <MatchSection title={t('Skills to explore', '可以发展的技能')}
        items={data.skill_gaps.prioritized_gaps.map((gap) => ({
          id: gap.key,
          title: gap.name,
          description: gapStatus[gap.status],
          evidence: gap.current_level != null && ratingEvidence[gap.evidence]
            ? t(`${ratingEvidence[gap.evidence]}: level ${gap.current_level} of 5`,
              `${ratingEvidence[gap.evidence]}：${gap.current_level}/5 级`) : null
        }))} />
      {data.skill_gaps.target_basis === 'default_level_3' && <p>{t(
        'The comparison uses level 3 as a planning target. Check the requirements for each role separately.',
        '此比较将 3 级作为规划目标。请分别核对各岗位的实际要求。'
      )}</p>}
    </>}
    <MatchSection title={t('Additional skills to develop', '其他可培养的技能')}
      items={personalization?.skills_to_develop?.map((text) => ({ description: text }))} />
    <MatchSection title={t('Practical next steps', '切实可行的下一步')} ordered
      items={personalization?.roadmap?.map(({ phase, action, outcome }) => ({
        title: phase, description: action, outcome
      }))} />
  </>
}
