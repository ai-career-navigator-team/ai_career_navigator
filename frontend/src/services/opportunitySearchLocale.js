export const SEARCH_LANGUAGES = {
  original: 'Original search language', en: 'English', zh: 'Chinese', pt: 'Portuguese', nl: 'Dutch',
  es: 'Spanish', fr: 'French', de: 'German', ja: 'Japanese', ko: 'Korean', ru: 'Russian'
}

const categoryOrder = [
  'jobs', 'internships', 'scholarships', 'academic-programs', 'summer-schools', 'winter-schools',
  'volunteering', 'events-conferences', 'competitions', 'research', 'exchange-programs', 'hackathons'
]

const categoryTerms = {
  en: ['Jobs', 'Internships', 'Scholarships', 'Academic programs', 'Summer schools', 'Winter schools',
    'Volunteering', 'Events and conferences', 'Competitions', 'Research fellowships', 'Exchange programs', 'Hackathons'],
  zh: ['招聘', '实习', '奖学金', '学术项目', '暑期学校', '冬季学校', '志愿服务', '活动与会议', '竞赛', '研究与科研资助', '交流项目', '黑客马拉松'],
  pt: ['Vagas de emprego', 'Estágio', 'Bolsa de estudo', 'Programas acadêmicos', 'Cursos de verão', 'Cursos de inverno',
    'Voluntariado', 'Eventos e conferências', 'Competições', 'Bolsas de pesquisa', 'Programas de intercâmbio', 'Hackathons'],
  nl: ['Vacatures', 'Stage', 'Studiebeurs', 'Academische programma’s', 'Zomerscholen', 'Winterscholen',
    'Vrijwilligerswerk', 'Evenementen en conferenties', 'Wedstrijden', 'Onderzoeksbeurzen', 'Uitwisselingsprogramma’s', 'Hackathons'],
  es: ['Ofertas de empleo', 'Prácticas', 'Becas', 'Programas académicos', 'Escuelas de verano', 'Escuelas de invierno',
    'Voluntariado', 'Eventos y conferencias', 'Concursos', 'Becas de investigación', 'Programas de intercambio', 'Hackatones'],
  fr: ['Offres d’emploi', 'Stages', 'Bourses d’études', 'Programmes universitaires', 'Écoles d’été', 'Écoles d’hiver',
    'Bénévolat', 'Événements et conférences', 'Concours', 'Bourses de recherche', 'Programmes d’échange', 'Hackathons'],
  de: ['Stellenangebote', 'Praktikum', 'Stipendium', 'Studienprogramme', 'Sommerschulen', 'Winterschulen',
    'Ehrenamt', 'Veranstaltungen und Konferenzen', 'Wettbewerbe', 'Forschungsstipendien', 'Austauschprogramme', 'Hackathons'],
  ja: ['求人', 'インターンシップ', '奨学金', '学術プログラム', 'サマースクール', 'ウィンタースクール',
    'ボランティア', 'イベント・会議', 'コンテスト', '研究フェローシップ', '交換留学プログラム', 'ハッカソン'],
  ko: ['채용', '인턴십', '장학금', '학술 프로그램', '여름학교', '겨울학교',
    '자원봉사', '행사 및 학술회의', '공모전', '연구 펠로십', '교환학생 프로그램', '해커톤'],
  ru: ['Вакансии', 'Стажировка', 'Стипендия', 'Учебные программы', 'Летние школы', 'Зимние школы',
    'Волонтёрство', 'Мероприятия и конференции', 'Конкурсы', 'Исследовательские стипендии', 'Программы обмена', 'Хакатоны']
}

const commonTerms = {
  zh: { Remote: '远程', Hybrid: '混合办公', 'Full-time': '全职', 'Part-time': '兼职', Online: '线上', 'Fully funded': '全额资助' },
  pt: { Remote: 'Remoto', Hybrid: 'Híbrido', 'Full-time': 'Tempo integral', 'Part-time': 'Meio período', Online: 'Online', 'Fully funded': 'Financiamento integral' },
  nl: { Remote: 'Thuiswerken', Hybrid: 'Hybride', 'Full-time': 'Voltijd', 'Part-time': 'Deeltijd', Online: 'Online' },
  es: { Remote: 'Remoto', Hybrid: 'Híbrido', 'Full-time': 'Jornada completa', Online: 'En línea' },
  fr: { Remote: 'Télétravail', Hybrid: 'Hybride', 'Full-time': 'Temps plein', Online: 'En ligne' },
  de: { Remote: 'Fernarbeit', Hybrid: 'Hybrid', 'Full-time': 'Vollzeit', Online: 'Online' },
  ja: { Remote: 'リモート', Hybrid: 'ハイブリッド', 'Full-time': 'フルタイム', Online: 'オンライン' },
  ko: { Remote: '원격 근무', Hybrid: '하이브리드', 'Full-time': '정규 근무', Online: '온라인' },
  ru: { Remote: 'Удалённая работа', Hybrid: 'Гибридный формат', 'Full-time': 'Полная занятость', Online: 'Онлайн' }
}

const genericTerms = {
  en: 'Opportunities', zh: '机会', pt: 'Oportunidades', nl: 'Mogelijkheden', es: 'Oportunidades',
  fr: 'Opportunités', de: 'Möglichkeiten', ja: '募集情報', ko: '모집 정보', ru: 'Возможности'
}

export function localizedGenericTerms(language) {
  return Object.hasOwn(genericTerms, language) ? genericTerms[language] : 'opportunities'
}

const grouped = {
  'summer-winter-schools': ['summer-schools', 'winter-schools'],
  'competitions-hackathons': ['competitions', 'hackathons']
}

export function normalizeSearchLanguage(value) {
  return typeof value === 'string' && Object.hasOwn(SEARCH_LANGUAGES, value) ? value : 'original'
}

export function normalizeLocalizedTerms(value) {
  if (typeof value !== 'string') return ''
  const term = value.normalize('NFC').trim().replace(/\s+/gu, ' ')
  return term.length <= 200 && term.isWellFormed() && !/\p{Cc}/u.test(term) ? term : ''
}

export function localizedCategoryTerms(language, category) {
  const terms = Object.hasOwn(categoryTerms, language) ? categoryTerms[language] : []
  const ids = Object.hasOwn(grouped, category) ? grouped[category] : [category]
  return ids.map(id => terms[categoryOrder.indexOf(id)]).filter(Boolean).join(' ')
}

export function localizeSearchFilter(language, key, value) {
  // "Hybrid" means hybrid work or event participation, depending on the filter.
  if (key === 'participation' && value === 'Hybrid') return value
  return Object.hasOwn(commonTerms, language) && Object.hasOwn(commonTerms[language], value)
    ? commonTerms[language][value] : value
}

export function parseSearchAdaptation(params) {
  const once = key => params.getAll(key).length === 1 ? params.get(key) : ''
  return {
    searchLanguage: normalizeSearchLanguage(once('searchLanguage')),
    localizedTerms: normalizeLocalizedTerms(once('localizedTerms'))
  }
}
