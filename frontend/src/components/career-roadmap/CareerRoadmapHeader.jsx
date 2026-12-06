import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Menu } from 'lucide-react'
import Sidebar from '../dashboard/Sidebar'
import careerMascot from '../../assets/mascot.webp'
import '../../styles/career-roadmap-header.css'

function CareerRoadmapHeader() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  function closeSidebar() {
    setSidebarOpen(false)
  }

  useEffect(() => {
    if (!sidebarOpen) return

    function handleEscape(event) {
      if (event.key === 'Escape') {
        setSidebarOpen(false)
      }
    }

    document.addEventListener('keydown', handleEscape)

    return () => {
      document.removeEventListener('keydown', handleEscape)
    }
  }, [sidebarOpen])

  return (
    <>
      <header className="career-roadmap-header">
        <button
          type="button"
          className="career-roadmap-menu-button"
          aria-label="Open navigation menu"
          aria-expanded={sidebarOpen}
          onClick={() => setSidebarOpen(!sidebarOpen)}
        >
          <Menu
            className="career-roadmap-menu-icon"
            size={25}
            strokeWidth={2}
            aria-hidden="true"
          />
        </button>

        <Link
          to="/"
          className="career-roadmap-home-link"
          aria-label="AI Career Home"
        >
          <img
            className="career-roadmap-header-logo"
            src={careerMascot}
            alt=""
          />

          <p className="career-roadmap-brand">
            <span>AI Career</span>
            <span className="career-roadmap-brand-highlight">
              Roadmap
            </span>
          </p>
        </Link>
      </header>

      {sidebarOpen && (
        <div className="career-roadmap-drawer">
          <button
            type="button"
            className="career-roadmap-drawer-overlay"
            onClick={closeSidebar}
            aria-label="Close navigation menu"
          />

          <Sidebar
            isOpen={sidebarOpen}
            onClose={closeSidebar}
          />
        </div>
      )}
    </>
  )
}

export default CareerRoadmapHeader
