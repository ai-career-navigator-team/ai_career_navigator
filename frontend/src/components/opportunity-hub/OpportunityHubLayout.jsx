import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Menu, X } from 'lucide-react'
import { useLocale } from '../../lib/locale'
import mascotImage from '../../assets/mascot.webp'
import Sidebar from '../dashboard/Sidebar'
import '../../styles/dashboard.css'
import '../../styles/opportunity-hub.css'

function OpportunityHubLayout({ children }) {
  const { t } = useLocale()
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
          aria-label={t('Close navigation menu', '关闭导航菜单')}
        />
      )}

      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

      <div className="dashboard-workspace">
        <main className="dashboard-main opportunity-hub-main">
          <nav className="opportunity-hub-navigation" aria-label={t('Opportunity Hub navigation', '机会中心导航')}>
            <button
              type="button"
              className="opportunity-hub-menu-button"
              onClick={() => setSidebarOpen(open => !open)}
              aria-label={sidebarOpen ? t('Close navigation menu', '关闭导航菜单') : t('Open navigation menu', '打开导航菜单')}
              aria-expanded={sidebarOpen}
            >
              {sidebarOpen ? <X size={22} /> : <Menu size={22} />}
            </button>

            <Link to="/" className="opportunity-hub-brand">
              <img src={mascotImage} alt="" />
              <span>AI CAREER</span>
            </Link>

            <span className="opportunity-hub-page-title">{t('Job and Internship Hub', '工作与实习中心')}</span>
          </nav>

          {children}
        </main>
      </div>
    </div>
  )
}

export default OpportunityHubLayout
