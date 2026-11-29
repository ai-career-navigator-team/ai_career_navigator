export function careerText(career, locale) {
  const translation = career.market_pulse?.translations?.[locale]
  return {
    title: translation?.title || (locale === 'zh-CN' && career.title_zh) || career.title,
    summary: translation?.summary || career.summary,
    field: translation?.career_field || (locale === 'zh-CN' && career.category_zh) || career.category || career.market_pulse?.career_field || career.cluster
  }
}

export function searchCareers(careers, query, locale, limit = 6) {
  const normalize = (value) => value.normalize('NFKC').toLowerCase()
  const needle = normalize(query.trim())
  if (!needle) return []
  return careers
    .filter((career) => [...Object.values(careerText(career, locale)), career.title, career.slug]
      .some((value) => typeof value === 'string' && normalize(value).includes(needle)))
    .slice(0, limit)
}

const chineseFields = {
  'Technology & AI': '技术与人工智能',
  'Art & Design': '艺术与设计',
  'Law & Legal': '法律与法务',
  'Medicine & Healthcare': '医疗与健康',
  'Psychology & Mental Health': '心理与精神健康',
  'Business & Finance': '商业与金融',
  'Education & Research': '教育与研究',
  'Engineering & Architecture': '工程与建筑',
  'Media & Communication': '媒体与传播',
  'Environment & Social Impact': '环境与社会影响'
}

export function careerFieldLabel(field, locale) {
  return locale === 'zh-CN' ? chineseFields[field] ?? field : field
}
