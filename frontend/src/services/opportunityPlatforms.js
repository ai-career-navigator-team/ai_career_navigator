import { SEARCH_LANGUAGES } from './opportunitySearchLocale.js'
import { EXPLORE_CATEGORY_DISCOVERY } from './opportunityExploreCriteria.js'

export const PLATFORM_REGIONS = {
  worldwide: 'International',
  CN: 'China',
  europe: 'Europe',
  AT: 'Austria',
  DE: 'Germany',
  NL: 'Netherlands',
  US: 'United States', PT: 'Portugal', GB: 'United Kingdom', FR: 'France',
  ES: 'Spain', JP: 'Japan', KR: 'South Korea'
}

const allCategories = Object.keys(EXPLORE_CATEGORY_DISCOVERY)
const employment = ['jobs', 'internships']
const challenges = ['competitions', 'hackathons']
const events = ['events-conferences']
const english = ['English']
const chinese = ['Simplified Chinese']
const german = ['German']

function official(id, name, website, description, categories, regions, languages, icon) {
  return { id, name, website, description, categories, regions, languages, icon,
    capabilities: ['browse-on-site'], navigation: 'website' }
}

export const OPPORTUNITY_PLATFORMS = [
  official('linkedin', 'LinkedIn Jobs', 'https://www.linkedin.com/jobs/',
    'Jobs and internships across industries and locations.', employment, ['worldwide'], english, 'briefcase'),
  official('indeed', 'Indeed', 'https://www.indeed.com/worldwide',
    'Choose a country site to browse jobs and internships.', employment, ['worldwide'], english, 'briefcase'),
  official('glassdoor', 'Glassdoor', 'https://www.glassdoor.com/Job/index.htm',
    'Job openings alongside employer reviews and salary information.', ['jobs'], ['worldwide'], english, 'briefcase'),
  official('mastersportal-scholarships', 'Mastersportal Scholarships', 'https://www.mastersportal.com/scholarships/',
    'ScholarshipPortal’s successor directory for study funding.', ['scholarships'], ['worldwide'], english, 'award'),
  official('daad-scholarships', 'DAAD Scholarships', 'https://www.daad.de/en/studying-in-germany/scholarships/daad-scholarships/',
    'DAAD funding information for studying or researching in Germany.', ['scholarships'], ['DE'], [...english, ...german], 'award'),
  official('erasmus', 'Erasmus+', 'https://erasmus-plus.ec.europa.eu/opportunities/individuals',
    'European Commission guidance on study mobility and traineeships.', ['exchange-programs', 'internships'], ['europe'], english, 'education'),
  official('daad-programs', 'DAAD International Programmes', 'https://www2.daad.de/deutschland/studienangebote/international-programmes/en/',
    'DAAD directory of international study programmes in Germany.', ['academic-programs'], ['DE'], english, 'education'),
  official('vienna-schools', 'University of Vienna Summer and Winter Schools', 'https://international.univie.ac.at/univie-summer/winter-schools',
    'Short university programmes during summer and winter breaks.', ['summer-schools', 'winter-schools'], ['AT'], german, 'education'),
  official('unv', 'UN Volunteers', 'https://www.unv.org/become-volunteer',
    'United Nations volunteer pathways at home, abroad, and online.', ['volunteering'], ['worldwide'], english, 'heart'),
  official('idealist', 'Idealist', 'https://www.idealist.org/en/volunteer',
    'In-person and virtual volunteer opportunities.', ['volunteering'], ['worldwide'], english, 'heart'),
  official('eventbrite', 'Eventbrite', 'https://www.eventbrite.com/',
    'Local and online events, workshops, and conferences.', events, ['worldwide'], english, 'calendar'),
  official('meetup', 'Meetup', 'https://www.meetup.com/find/',
    'Local groups and online or in-person events.', events, ['worldwide'], english, 'calendar'),
  official('euraxess', 'EURAXESS', 'https://euraxess.ec.europa.eu/jobs',
    'European research jobs, hosting opportunities, and funding.', ['research'], ['europe'], english, 'research'),
  official('researchgate', 'ResearchGate Jobs', 'https://www.researchgate.net/jobs',
    'Research and academic vacancies from institutions and employers.', ['research'], ['worldwide'], english, 'research'),
  official('devpost', 'Devpost', 'https://devpost.com/hackathons',
    'Upcoming hackathons and project-building challenges.', ['hackathons'], ['worldwide'], english, 'code'),
  official('kaggle', 'Kaggle', 'https://www.kaggle.com/competitions',
    'Data science and machine learning competitions.', ['competitions'], ['worldwide'], english, 'code'),
  official('hackerearth', 'HackerEarth', 'https://www.hackerearth.com/challenges/',
    'Coding challenges and hackathons.', challenges, ['worldwide'], english, 'code'),
  official('boss-zhipin', 'BOSS Zhipin (BOSS直聘)', 'https://www.zhipin.com/',
    'Chinese recruitment platform for jobs and internships.', employment, ['CN'], chinese, 'briefcase'),
  official('liepin', 'Liepin (猎聘)', 'https://www.liepin.com/',
    'Chinese job board covering professional roles.', ['jobs'], ['CN'], chinese, 'briefcase'),
  official('51job', '51job (前程无忧)', 'https://www.51job.com/',
    'Job listings across industries in China.', ['jobs'], ['CN'], chinese, 'briefcase'),
  official('shixiseng', '实习僧 (Shixiseng)', 'https://www.shixiseng.com/',
    'Chinese internship and campus recruitment platform.', employment, ['CN'], chinese, 'briefcase'),
  official('eures', 'EURES', 'https://eures.europa.eu/index_en',
    'European public employment network and job mobility portal.', ['jobs'], ['europe'], english, 'briefcase'),
  official('stepstone', 'Stepstone Germany', 'https://www.stepstone.de/',
    'Job board focused on the German market.', ['jobs'], ['DE'], german, 'briefcase'),
  official('nationale-vacaturebank', 'Nationale Vacaturebank', 'https://www.nationalevacaturebank.nl/',
    'Dutch jobs and internships.', employment, ['NL'], ['Dutch'], 'briefcase'),
  official('handshake', 'Handshake', 'https://joinhandshake.com/students/',
    'Career and recruiting platform for students and early-career applicants.', employment, ['US'], english, 'briefcase'),
  official('wellfound', 'Wellfound', 'https://wellfound.com/jobs',
    'Startup jobs in the United States and other markets, including remote roles.', ['jobs'], ['US', 'worldwide'], english, 'briefcase'),
  {
    id: 'google', name: 'Google Web Search', website: 'https://www.google.com/',
    description: 'Search the web using your keywords and selected category.',
    categories: allCategories, regions: ['worldwide'], languages: english, icon: 'search',
    capabilities: ['keywords'], navigation: 'keyword-search'
  }
]

const categoryGroups = {
  'summer-winter-schools': ['summer-schools', 'winter-schools'],
  'competitions-hackathons': challenges
}

const aliases = {
  china: 'CN', '中国': 'CN', '中华人民共和国': 'CN', prc: 'CN',
  usa: 'US', 'u.s.': 'US', 'u.s.a.': 'US', 'united states of america': 'US', '美国': 'US',
  holland: 'NL', 'the netherlands': 'NL', '荷兰': 'NL',
  deutschland: 'DE', '德国': 'DE', 'österreich': 'AT', '奥地利': 'AT',
  portugal: 'PT', '葡萄牙': 'PT', uk: 'GB', 'great britain': 'GB', '英国': 'GB',
  '法国': 'FR', españa: 'ES', '西班牙': 'ES', '日本': 'JP', '일본': 'JP',
  '한국': 'KR', '대한민국': 'KR', '韩国': 'KR', 'republic of korea': 'KR', 'korea, republic of': 'KR',
  europe: 'europe', eu: 'europe', '欧洲': 'europe'
}

const countryNames = new Intl.DisplayNames(['en'], { type: 'region' })
const cityMarkets = {
  shanghai: 'CN', '上海': 'CN', beijing: 'CN', '北京': 'CN', shenzhen: 'CN', '深圳': 'CN',
  amsterdam: 'NL', rotterdam: 'NL', lisboa: 'PT', lisbon: 'PT', berlin: 'DE', münchen: 'DE',
  'new york city': 'US', 'san francisco': 'US', 'london, uk': 'GB', 'paris, france': 'FR',
  barcelona: 'ES', tokyo: 'JP', '東京': 'JP', seoul: 'KR', '서울': 'KR'
}
const euresCountries = 'AT BE BG HR CY CZ DK EE FI FR DE GR HU IS IE IT LV LI LT LU MT NL NO PL PT RO SK SI ES SE CH'.split(' ')
const europeanCountries = 'AL AD AT BE BA BG HR CY CZ DK EE FI FR DE GR HU IS IE IT XK LV LI LT LU MT MD MC ME NL MK NO PL PT RO SM RS SK SI ES SE CH UA GB VA'.split(' ')

export function resolvePlatformRegion(country, legacyLocation, city) {
  const text = (country || legacyLocation || '').trim().normalize('NFKC').toLowerCase()
  const cityName = (city || (!country ? legacyLocation : '') || '').trim().normalize('NFKC').toLowerCase()
  const cityRegion = Object.hasOwn(cityMarkets, cityName) ? cityMarkets[cityName] : ''
  if (!text) return cityRegion
  if (Object.hasOwn(aliases, text)) return aliases[text]
  return [...europeanCountries, 'CN', 'US', 'JP', 'KR'].find(code => (
    code.toLowerCase() === text || countryNames.of(code).toLowerCase() === text
  )) ?? (country ? '' : cityRegion)
}

function matchesCategory(platform, category) {
  const categories = Object.hasOwn(categoryGroups, category) ? categoryGroups[category] : [category]
  return !category || categories.some(id => platform.categories.includes(id))
}

function regionalScore(platform, region) {
  if (region && platform.regions.includes(region)) return 3
  if (region === 'europe' && platform.regions.some(code => europeanCountries.includes(code))) return 2
  if (europeanCountries.includes(region) && platform.regions.includes('europe') &&
      (platform.id !== 'eures' || euresCountries.includes(region))) return 2
  return platform.regions.includes('worldwide') ? 1 : 0
}

export function findOpportunityPlatforms({ category = '', location = '', region = '', name = '', recommended = false, language = 'original', preferred = [], verified = [] } = {}) {
  const providerLanguage = language === 'zh' ? 'Simplified Chinese' : SEARCH_LANGUAGES[language]
  const speaks = platform => Number(platform.languages.includes(providerLanguage))
  const query = name.normalize('NFKC').trim().toLowerCase()
  return OPPORTUNITY_PLATFORMS.filter(platform => (
    matchesCategory(platform, category) &&
    (!region || (region === 'worldwide' ? platform.regions.includes(region) : regionalScore(platform, region) >= 2)) &&
    platform.name.toLowerCase().includes(query)
  )).sort((first, second) => {
    if (!recommended) return first.name.localeCompare(second.name)
    return regionalScore(second, location) - regionalScore(first, location) ||
      speaks(second) - speaks(first) ||
      Number(preferred.includes(second.id)) - Number(preferred.includes(first.id)) ||
      Number(verified.includes(second.id)) - Number(verified.includes(first.id)) ||
      Number(first.navigation === 'keyword-search') - Number(second.navigation === 'keyword-search')
  })
}

export function parsePlatformSelections(raw) {
  try {
    const ids = JSON.parse(raw)
    if (Array.isArray(ids)) {
      return [...new Set(ids.filter(id => OPPORTUNITY_PLATFORMS.some(platform => platform.id === id)))]
    }
  } catch {
    return []
  }
  return []
}
