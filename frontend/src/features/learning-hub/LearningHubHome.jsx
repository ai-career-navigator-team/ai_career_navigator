import { useState } from 'react'
import { ArrowLeft, ArrowRight, Bookmark, BookOpen, Code, GraduationCap, Layers, Route, Award } from 'lucide-react'
import { useLocale } from '../../lib/locale'
import ThemeToggleButton from '../../components/ThemeToggleButton'
import { Link } from 'react-router-dom'
import brandLogo from '../../assets/mascot.webp'
import DashboardMenuButton from '../../components/dashboard/DashboardMenuButton'
import Sidebar from '../../components/dashboard/Sidebar'
import mascot from './mascot.webp'
import './learning-hub.css'

const sections = [
  { title: 'Explore Learning', description: 'Discover courses, workshops, books, and labs.', icon: GraduationCap, detail: 'Browse resources by level, language, duration, cost, and certificate availability.' },
  { title: 'My Learning', description: 'Resume your studies and track your progress.', icon: Layers, detail: 'Return to your courses and keep track of completed lessons.' },
  { title: 'Learning Paths', description: 'Follow a study plan for your next career goal.', icon: Route, detail: 'Follow a sequence of resources and exercises for a specific skill or career goal.' },
  { title: 'Practice Projects', description: 'Build hands-on projects for your portfolio.', icon: Code, detail: 'Work through a project brief with instructions and deliverables.' },
  { title: 'Saved Resources', description: 'Find the courses and materials you saved.', icon: Bookmark, detail: 'Keep the resources you want to use later in one place.' },
  { title: 'Certificates', description: 'View and organize your earned certificates.', icon: Award, detail: 'Collect certificates and associate them with your skills.' },
]
const translations = [
  ['探索学习', '发现课程、工作坊、书籍和实验。', 'catalog'],
  ['我的学习', '查看学习进度并继续学习。', 'completed'],
  ['学习路径', '制定目标职业的学习计划。', 'roadmap'],
  ['实践项目', '动手完成作品集项目。', 'practice'],
  ['已保存资源', '查找已保存的课程和资料。', 'saved'],
  ['证书', '整理你获得的证书。', 'certificates']
]

export default function LearningHubHome({ children, view, title }) {
  const { t } = useLocale()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const isHome = !view
  const libraryHref = (mode) => '/learning-hub?view=' + mode

  function closeSidebar() {
    setSidebarOpen(false)
  }

  return (
    <div className="learning-hub">
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label={t('Close navigation menu', '关闭导航菜单')}
          onClick={closeSidebar}
        />
      )}
      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

      <main>
        <section className={isHome ? "learning-hub-hero" : "learning-hub-hero learning-hub-hero--workspace"} aria-labelledby={isHome ? "learning-hub-title" : undefined}>
          <header className="learning-hub-nav">
            <DashboardMenuButton onClick={() => setSidebarOpen(true)} isOpen={sidebarOpen} />
            <Link to="/" className="learning-hub-brand">
              <img src={brandLogo} alt="" width="36" height="30" />
              <span>{t('AI Learning Hub', 'AI 学习中心')}</span>
            </Link>
            <ThemeToggleButton className="learning-hub-theme-toggle" />
          </header>
          {isHome && <div className="learning-hub-hero-inner">
            <div className="learning-hub-hero-copy">
              <h1 id="learning-hub-title">{t('Learning Hub', '学习中心')}</h1>
              <p>{t('Find courses, build skills, and track your learning.', '查找课程、培养技能并跟踪学习进度。')}</p>
              <div className="learning-hub-actions">
                <a className="learning-hub-primary" href="#learning-library">{t('Explore Learning', '探索学习')}</a>
                <a className="learning-hub-outline" href="#learning-hub-book">{t('Open My Book', '打开我的笔记')}</a>
              </div>
            </div>
            <img src={mascot} alt="" width="1000" height="708" />
          </div>}
        </section>

        {isHome && <section className="learning-hub-content learning-hub-overview" aria-labelledby="learning-hub-space">
          <h2 id="learning-hub-space">{t('Your learning space', '你的学习空间')}</h2>
          <div className="learning-hub-grid">
            {sections.map((section, index) => {
              const Icon = section.icon
              const [label, description, mode] = translations[index]
              const content = <>
                <span className="learning-hub-icon"><Icon size={29} aria-hidden="true" /></span>
                <span><strong>{t(section.title, label)}</strong><span>{t(section.description, description)}</span></span>
                <ArrowRight size={20} aria-hidden="true" />
              </>
              return mode === 'roadmap' ? <Link className="learning-hub-card" key={section.title} to="/roadmap">{content}</Link>
                : mode === 'catalog' ? <a className="learning-hub-card" key={section.title} href="#learning-library">{content}</a>
                  : <Link className="learning-hub-card" key={section.title} to={libraryHref(mode)}>{content}</Link>

            })}
          </div>

          <section className="learning-hub-book" id="learning-hub-book" aria-labelledby="learning-hub-book-title">
            <span className="learning-hub-icon"><BookOpen size={32} aria-hidden="true" /></span>
            <div>
              <h2 id="learning-hub-book-title">{t('My Book', '我的笔记')}</h2>
              <p>{t('Your notebooks and quick notes.', '你的笔记本与速记。')}</p>
            </div>
            <div className="learning-hub-actions">
              <Link className="learning-hub-blue" to={libraryHref('notebooks')}>{t('Open notebooks', '打开笔记本')}</Link>
              <Link className="learning-hub-purple" to={libraryHref('notes')}>{t('+ Quick Note', '添加速记')}</Link>
            </div>
          </section>
        </section>}
        <section id="learning-library" className="learning-hub-content learning-workspace" aria-labelledby="learning-workspace-title">
          <header className="learning-workspace__header">
            {!isHome && <Link className="learning-workspace__back" to="/learning-hub">
              <ArrowLeft size={17} aria-hidden="true" /> {t('Learning Hub', '学习中心')}
            </Link>}
            {isHome ? <h2 id="learning-workspace-title">{title}</h2> : <h1 id="learning-workspace-title">{title}</h1>}
          </header>
          {children}
        </section>
      </main>

    </div>
  )
}
