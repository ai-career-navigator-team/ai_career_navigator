import { useEffect } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useLocale } from '../../lib/locale'
import {
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  Bookmark,
  BriefcaseBusiness,
  Building2,
  CalendarDays,
  FlaskConical,
  GraduationCap,
  HeartHandshake,
  Plane,
  Search,
  Sparkles,
  Sun,
  Trophy
} from 'lucide-react'
import opportunityMagnifier from '../../assets/opportunity-hub/opportunity-magnifier.png'
import { buildOpportunitySearchUrl } from '../../services/opportunitySearchLinks'
import OpportunityHubLayout from './OpportunityHubLayout'

const modules = [
  {
    title: 'Explore Opportunities',
    description: 'Search roles, programs, and experiences from across the web.',
    icon: Search,
    href: '/job-finder/explore',
    action: 'Explore opportunities'
  },
  {
    title: 'Opportunity Analyzer',
    description: 'Review requirements and compare an opportunity with your goals.',
    icon: Sparkles,
    href: '/job-finder/analyzer',
    action: 'Analyze an opportunity'
  },
  {
    title: 'Explore Organizations',
    description: 'Look up research and educational organizations.',
    icon: Building2,
    href: '/job-finder/organizations',
    action: 'Search the registry'
  },
  {
    title: 'My Opportunities',
    description: 'Keep your saved opportunities and application activity together.',
    icon: Bookmark,
    href: '/job-finder/my-opportunities',
    action: 'View activity'
  }
]

const categories = [
  { name: 'Jobs', category: 'jobs', icon: BriefcaseBusiness },
  { name: 'Internships', category: 'internships', icon: GraduationCap },
  { name: 'Scholarships', terms: 'scholarships', icon: Award },
  { name: 'Academic programs', terms: 'short-term and long-term academic programs', icon: BookOpen },
  { name: 'Summer & winter schools', terms: 'summer schools and winter schools', icon: Sun },
  { name: 'Events & conferences', terms: 'events and conferences', icon: CalendarDays },
  { name: 'Volunteering', terms: 'volunteer opportunities', icon: HeartHandshake },
  { name: 'Competitions & hackathons', terms: 'competitions and hackathons', icon: Trophy },
  { name: 'Exchange programs', terms: 'student exchange programs', icon: Plane },
  { name: 'Research', terms: 'research opportunities', icon: FlaskConical }
]

const categoryLabels = ['工作', '实习', '奖学金', '学术项目', '暑期与冬季学校', '活动与会议', '志愿服务', '竞赛与黑客松', '交换项目', '研究']

function OpportunityHubHome({ search, searchResults, activity, analyzer, organizations }) {
  const { t } = useLocale()
  const { hash } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    if (hash === '#my-activity') document.getElementById('my-activity')?.scrollIntoView()
  }, [hash])

  return (
    <OpportunityHubLayout>
      <div className="opportunity-hub">
        <section className="opportunity-hub-hero" aria-labelledby="opportunity-hub-title">
          <div className="opportunity-hub-hero-copy">
            <p className="opportunity-hub-eyebrow">
              <span aria-hidden="true" />
              {t('Your next step starts here', '从这里迈出下一步')}
            </p>
            <h1 id="opportunity-hub-title">{t('Discover a World of Opportunities.', '探索更多职业机会。')}</h1>
            <p className="opportunity-hub-intro">
              {t('Find opportunities that fit your ambitions, explore new paths, and keep your next steps in one place.', '寻找符合目标的机会，探索新方向，并集中管理下一步。')}
            </p>

            <form className="opportunity-hub-search" onSubmit={event => {
              event.preventDefault()
              const input = event.currentTarget.elements.namedItem('q')
              const keyword = input.value.trim()
              if (!keyword) {
                input.setCustomValidity(t('Enter a role or keyword.', '请输入职位或关键词。'))
                input.reportValidity()
                return
              }
              navigate('/job-finder/explore?' + new URLSearchParams({ q: keyword }))
            }}>
              <Search size={21} aria-hidden="true" />
              <label className="opportunity-hub-visually-hidden" htmlFor="opportunity-keyword">{t('Search opportunities', '搜索机会')}</label>
              <input id="opportunity-keyword" name="q" type="search" maxLength={120} required
                placeholder={t('Search roles or keywords', '搜索职位或关键词')}
                onInput={event => event.currentTarget.setCustomValidity('')} />
              <button type="submit">{t('Explore opportunities', '探索机会')} <ArrowRight size={17} aria-hidden="true" /></button>
            </form>
          </div>

          <img
            className="opportunity-hub-magnifier"
            src={opportunityMagnifier}
            alt=""
          />
        </section>

        <section className="opportunity-hub-modules" aria-label={t('Opportunity Hub sections', '机会中心栏目')}>
          {modules.map(({ title, description, icon: Icon, href, action }, index) => (
            <article className="opportunity-hub-module" key={title}>
              <div className="opportunity-hub-module-icon">
                <Icon size={21} strokeWidth={2} aria-hidden="true" />
              </div>
              <h2>{t(title, ['探索机会', '机会分析', '探索组织', '我的机会'][index])}</h2>
              <p>{t(description, ['查找职位、项目与体验。', '了解要求并与目标比较。', '查询科研和教育组织。', '集中管理已保存的机会与申请。'][index])}</p>
              <Link className="opportunity-hub-module-link" to={href}>
                {t(action, ['探索机会', '分析机会', '搜索注册库', '查看活动'][index])}
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            </article>
          ))}
        </section>

        <section className="opportunity-hub-categories career-demo opportunity-hub-workspace" id="live-vacancy-search">
          <h2>{t('Find jobs and internships', '查找工作与实习')}</h2>
          {search}
          {searchResults}
        </section>
        {analyzer}
        {organizations}
        <section
          className="opportunity-hub-categories"
          id="browse-by-category"
          aria-labelledby="opportunity-hub-categories-title"
        >
          <div className="opportunity-hub-section-heading">
            <div>
              <p className="opportunity-hub-section-kicker">{t('Find your direction', '寻找你的方向')}</p>
              <h2 id="opportunity-hub-categories-title">{t('Browse by Category', '按类别浏览')}</h2>
              <p>{t('Search jobs and internships here, or open an external search for other categories.', '在此搜索工作和实习，其他类别可打开外部搜索。')}</p>
            </div>
          </div>

          <div className="opportunity-hub-category-grid">
            {categories.map(({ name, category, terms, icon: Icon }, index) => {
              const Destination = category ? Link : 'a'
              const props = category ? { to: '/job-finder/explore?category=' + category }
                : { href: buildOpportunitySearchUrl(terms), target: '_blank', rel: 'noopener noreferrer' }
              return <Destination className="opportunity-hub-category" key={name} {...props}>
                <span className="opportunity-hub-category-icon">
                  <Icon size={20} strokeWidth={1.9} aria-hidden="true" />
                </span>
                <span>{t(name, categoryLabels[index])}</span>
                <ArrowUpRight size={16} className="opportunity-hub-category-arrow" aria-hidden="true" />
              </Destination>
            })}
          </div>
          <p className="opportunity-hub-disclaimer">
            {t('External search results come from third-party websites. Verify details with the provider.', '外部搜索结果来自第三方网站，请向提供方核实详情。')}
          </p>
        </section>

        <section
          className="opportunity-hub-activity"
          id="my-activity"
          aria-labelledby="opportunity-hub-activity-title"
        >
          <div className="opportunity-hub-section-heading">
            <div>
              <p className="opportunity-hub-section-kicker">{t('Your personal workspace', '你的个人空间')}</p>
              <h2 id="opportunity-hub-activity-title">{t('My Activity', '我的活动')}</h2>
              <p>{t('Your saved items and progress will appear here.', '你的已保存项目与进度会显示在这里。')}</p>
            </div>
            <span className="opportunity-hub-activity-badge">{t('Just for you', '为你呈现')}</span>
          </div>

          <div className="career-demo opportunity-hub-workspace">{activity}</div>
        </section>
      </div>
    </OpportunityHubLayout>
  )
}

export default OpportunityHubHome
