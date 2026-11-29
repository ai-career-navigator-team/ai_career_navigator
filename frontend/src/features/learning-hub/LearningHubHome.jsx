import { useRef, useState } from 'react'
import { ArrowRight, Bookmark, BookOpen, Code, GraduationCap, Layers, Route, Award, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import brandLogo from '../../assets/mascot.png'
import DashboardMenuButton from '../../components/dashboard/DashboardMenuButton'
import Sidebar from '../../components/dashboard/Sidebar'
import ThemeToggleButton from '../../components/ThemeToggleButton'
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

export default function LearningHubHome() {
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
          aria-label="Close navigation menu"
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
              <span>AI Learning Hub</span>
            </Link>
            <ThemeToggleButton className="learning-hub-theme-toggle" />
          </header>
          <div className="learning-hub-hero-inner">
            <div className="learning-hub-hero-copy">
              <h1 id="learning-hub-title">Learning Hub</h1>
              <p>Find courses, build skills, and keep your notes in one place.</p>
              <div className="learning-hub-actions">
                <button className="learning-hub-primary" onClick={() => openPreview(sections[0])}>Explore Learning</button>
                <a className="learning-hub-outline" href="#learning-hub-book">Open My Book</a>
              </div>
            </div>
            <img src={mascot} alt="" width="1000" height="708" />
          </div>
        </section>

        <section className="learning-hub-content" aria-labelledby="learning-hub-space">
          <h2 id="learning-hub-space">Your learning space</h2>
          <div className="learning-hub-grid">
            {sections.map((section) => {
              const Icon = section.icon
              return (
                <button className="learning-hub-card" key={section.title} onClick={() => openPreview(section)}>
                  <span className="learning-hub-icon"><Icon size={29} aria-hidden="true" /></span>
                  <span><strong>{section.title}</strong><span>{section.description}</span></span>
                  <ArrowRight size={20} aria-hidden="true" />
                </button>
              )
            })}
          </div>

          <section className="learning-hub-book" id="learning-hub-book" aria-labelledby="learning-hub-book-title">
            <span className="learning-hub-icon"><BookOpen size={32} aria-hidden="true" /></span>
            <div>
              <h2 id="learning-hub-book-title">My Book</h2>
              <p>Your notebooks and quick notes.</p>
            </div>
            <div className="learning-hub-actions">
              <button className="learning-hub-blue" onClick={() => openPreview(myBook)}>Open notebooks</button>
              <button className="learning-hub-purple" onClick={() => openPreview(quickNote)}>+ Quick Note</button>
            </div>
          </section>
        </section>
      </main>

      <dialog className="learning-hub-dialog" ref={dialog} aria-labelledby="learning-hub-preview-title">
        <form method="dialog">
          <button aria-label="Close preview"><X size={22} aria-hidden="true" /></button>
        </form>
        <h2 id="learning-hub-preview-title">{preview?.title}</h2>
        <p>{preview?.detail}</p>
        <p className="learning-hub-preview-label">Section preview</p>
      </dialog>
    </div>
  )
}
