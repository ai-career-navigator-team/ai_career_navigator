import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import mascotImage from '../../assets/mascot.webp'
import Sidebar from '../dashboard/Sidebar'
import '../../styles/dashboard.css'
import '../../styles/opportunity-hub.css'

function OpportunityHubLayout({ children, title = 'Job and Internship Hub' }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  function closeSidebar() {
    setSidebarOpen(false)
  }

  return (
    <div className="dashboard-layout opportunity-hub-layout">
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          onClick={closeSidebar}
          aria-label="Close navigation menu"
        />
      )}

      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

      <div className="dashboard-workspace">
        <main className="dashboard-main opportunity-hub-main">
          <nav className="opportunity-hub-navigation" aria-label="Job and Internship Hub navigation">
            <button
              type="button"
              className="opportunity-hub-menu-button"
              onClick={() => setSidebarOpen(open => !open)}
              aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={sidebarOpen}
            >
              {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <Link to="/" className="opportunity-hub-brand">
              <img src={mascotImage} alt="" />
              <span>AI CAREER</span>
            </Link>

            <span className="opportunity-hub-page-title">{title}</span>
          </nav>

          {children}
        </main>
      </div>
    </div>
  )
}

export default OpportunityHubLayout
