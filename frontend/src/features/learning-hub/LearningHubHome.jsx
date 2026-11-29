import { useRef, useState } from 'react'
import { ArrowRight, Bookmark, BookOpen, Code, GraduationCap, Layers, Route, Award, X } from 'lucide-react'
import { useLocale } from '../../lib/locale'
import { Link } from 'react-router-dom'
import brandLogo from '../../assets/mascot.png'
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
const myBook = { title: 'My Book', detail: 'Organize notebooks and write notes alongside your courses.' }
const quickNote = { title: 'Quick Note', detail: 'Capture a thought and organize it into a notebook later.' }

const translations = [
  ['探索学习', '发现课程、工作坊、书籍和实验。', 'catalog'],
  ['我的学习', '查看学习进度并继续学习。', 'completed'],
  ['学习路径', '制定目标职业的学习计划。', 'roadmap'],
  ['实践项目', '动手完成作品集项目。', 'practice'],
  ['已保存资源', '查找已保存的课程和资料。', 'saved'],
  ['证书', '证书功能暂不可用。', null]
]

export default function LearningHubHome({ children, onBrowse }) {
  const { t } = useLocale()
  const dialog = useRef(null)
  const [preview, setPreview] = useState(null)
  const [sidebarOpen, setSidebarOpen] = useState(false)

  function closeSidebar() {
    setSidebarOpen(false)
  }

  function openPreview(section) {
    setPreview(section)
    dialog.current.showModal()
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
        <section className="learning-hub-hero" aria-labelledby="learning-hub-title">
          <header className="learning-hub-nav">
            <DashboardMenuButton onClick={() => setSidebarOpen(true)} isOpen={sidebarOpen} />
            <Link to="/" className="learning-hub-brand">
              <img src={brandLogo} alt="" width="36" height="30" />
              <span>{t('AI Learning Hub', 'AI 学习中心')}</span>
            </Link>
          </header>
          <div className="learning-hub-hero-inner">
            <div className="learning-hub-hero-copy">
              <h1 id="learning-hub-title">{t('Learning Hub', '学习中心')}</h1>
              <p>{t('Find courses, build skills, and track your learning.', '查找课程、培养技能并跟踪学习进度。')}</p>
              <div className="learning-hub-actions">
                <button className="learning-hub-primary" onClick={() => onBrowse('catalog')}>{t('Explore Learning', '探索学习')}</button>
                <a className="learning-hub-outline" href="#learning-hub-book">{t('Open My Book', '打开我的笔记')}</a>
              </div>
            </div>
            <img src={mascot} alt="" width="1000" height="708" />
          </div>
        </section>

        <section className="learning-hub-content" aria-labelledby="learning-hub-space">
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
                : <button className="learning-hub-card" key={section.title} onClick={() => mode ? onBrowse(mode) : openPreview(section)}>{content}</button>

            })}
          </div>

          <section className="learning-hub-book" id="learning-hub-book" aria-labelledby="learning-hub-book-title">
            <span className="learning-hub-icon"><BookOpen size={32} aria-hidden="true" /></span>
            <div>
              <h2 id="learning-hub-book-title">{t('My Book', '我的笔记')}</h2>
              <p>{t('Your notebooks and quick notes.', '你的笔记本与速记。')}</p>
            </div>
            <div className="learning-hub-actions">
              <button className="learning-hub-blue" onClick={() => openPreview(myBook)}>{t('Open notebooks', '打开笔记本')}</button>
              <button className="learning-hub-purple" onClick={() => openPreview(quickNote)}>{t('+ Quick Note', '添加速记')}</button>
            </div>
          </section>
        </section>
        <section id="learning-library" className="learning-hub-content">{children}</section>
      </main>

      <dialog className="learning-hub-dialog" ref={dialog} aria-labelledby="learning-hub-preview-title">
        <form method="dialog">
          <button aria-label={t('Close preview', '关闭预览')}><X size={22} aria-hidden="true" /></button>
        </form>
        <h2 id="learning-hub-preview-title">{t('Feature unavailable', '功能暂不可用')}</h2>
        {preview && <p>{t('This section is a preview. Account storage is unavailable.', '此区域仅供预览，暂不支持账户存储。')}</p>}
      </dialog>
    </div>
  )
}
