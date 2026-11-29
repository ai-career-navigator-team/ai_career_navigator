import {
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  Compass,
  Folder,
  Route
} from 'lucide-react'
import { Link } from 'react-router-dom'
import DashboardMenuButton from '../components/dashboard/DashboardMenuButton'
import Sidebar from '../components/dashboard/Sidebar'
import { useLocale } from '../lib/locale'
import { useState } from 'react'
import careerMascot from '../assets/mascot.png'
import careerRoadImage from '../assets/career-roadmap-road.png'
import '../styles/career-roadmap-home.css'

const roadmapCards = [
  ['AI Roadmap Generator', 'AI 路线图生成器', 'Create a plan for a matched profession.', '为匹配的职业创建计划。', Route, '#roadmap-generator'],
  ['My Roadmaps', '我的路线图', 'Open active and saved plans.', '打开进行中和已保存的计划。', Folder, '#saved-roadmaps'],
  ['Explore Roadmaps', '探索路线图', 'Explore professions from Career Match.', '通过职业匹配探索相关职业。', Compass, '/career-match'],
  ['My Progress', '我的进度', 'Track saved milestones.', '跟踪已保存的里程碑。', ChartNoAxesColumnIncreasing, '#saved-roadmaps']
]

function RoadmapNavigationCard({ title, description, Icon, href }) {
  const props = href.startsWith('#') ? { href } : { to: href }
  const Card = href.startsWith('#') ? 'a' : Link
  return (
    <Card className="career-roadmap-card" {...props}>
      <span className="career-roadmap-card-icon" aria-hidden="true">
        <Icon size={22} strokeWidth={1.8} />
      </span>
      <span className="career-roadmap-card-copy">
        <span className="career-roadmap-card-title">{title}</span>
        <span className="career-roadmap-card-description">{description}</span>
      </span>
      <ChevronRight
        className="career-roadmap-card-chevron"
        size={21}
        strokeWidth={1.8}
        aria-hidden="true"
      />
    </Card>
  )
}

function CareerRoadmapHome({ children, detail = false }) {
  const { t } = useLocale()
  const [open, setOpen] = useState(false)
  return (
    <main className={detail ? "career-roadmap-shell career-roadmap-shell--detail" : "career-roadmap-shell"}>
    <div className="career-roadmap-page">
      {open && <button type="button" className="sidebar-overlay" aria-label={t('Close navigation menu', '关闭导航菜单')} onClick={() => setOpen(false)} />}
      <Sidebar isOpen={open} onClose={() => setOpen(false)} />
      {!detail && <div className="career-roadmap-visuals" aria-hidden="true">
        <div className="career-roadmap-road-viewport">
          <div className="career-roadmap-road-layer">
            <img className="career-roadmap-road" src={careerRoadImage} alt="" />
            <div className="career-roadmap-pin-anchor">
              <svg
                className="career-roadmap-location-pin"
                viewBox="410 534 90 131"
                preserveAspectRatio="none"
              >
                <path d="M455 665 C426 625 410 598 410 579 A45 45 0 1 1 500 579 C500 598 484 625 455 665 Z" />
                <circle cx="455" cy="579" r="30" />
              </svg>
            </div>
          </div>
        </div>
        <img className="career-roadmap-mascot" src={careerMascot} alt="" />
      </div>}

      <header className="career-roadmap-header">
        <DashboardMenuButton onClick={() => setOpen((value) => !value)} isOpen={open} />
        <img className="career-roadmap-header-logo" src={careerMascot} alt="" />
        <p className="career-roadmap-brand">
          <span>{t('AI Career', 'AI 职业')}</span>
          <span className="career-roadmap-brand-highlight">{t('Roadmap', '路线图')}</span>
        </p>
      </header>

      {!detail && <div className="career-roadmap-main">
        <section className="career-roadmap-content" aria-labelledby="career-roadmap-title">
          <div className="career-roadmap-section-label">
            <div className="career-roadmap-section-title">
              <Route size={21} strokeWidth={1.8} aria-hidden="true" />
              <span>{t('AI Career Roadmap', 'AI 职业路线图')}</span>
            </div>
            <div className="career-roadmap-divider" />
          </div>

          <div className="career-roadmap-intro">
            <h1 id="career-roadmap-title" className="career-roadmap-heading">
              <span>{t('Plan your career', '规划你的')}</span>
              <span className="career-roadmap-journey">{t('journey', '职业旅程')}</span>
            </h1>
            <p className="career-roadmap-subtitle">
              {t('Turn your career ambitions into achievable goals.', '把你的职业目标转化为可实现的计划。')}
            </p>
          </div>

          <div className="career-roadmap-cards" aria-label={t('Career roadmap sections', '职业路线图栏目')}>
            {roadmapCards.map(([en, zh, description, descriptionZh, Icon, href]) => (
              <RoadmapNavigationCard key={en} title={t(en, zh)} description={t(description, descriptionZh)} Icon={Icon} href={href} />
            ))}
          </div>
        </section>
      </div>}
    </div>
    <div className="career-demo career-roadmap-controls">{children}</div>
    </main>
  )
}

export default CareerRoadmapHome
