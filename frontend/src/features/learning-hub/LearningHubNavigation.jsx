import { useState } from 'react'
import { Link } from 'react-router-dom'
import brandLogo from '../../assets/mascot.webp'
import DashboardMenuButton from '../../components/dashboard/DashboardMenuButton'
import Sidebar from '../../components/dashboard/Sidebar'

export default function LearningHubNavigation() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const closeSidebar = () => setSidebarOpen(false)

  return (
    <>
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          aria-label="Close navigation menu"
          onClick={closeSidebar}
        />
      )}
      <Sidebar isOpen={sidebarOpen} onClose={closeSidebar} />

      <header className="learning-hub-nav">
        <DashboardMenuButton onClick={() => setSidebarOpen(true)} isOpen={sidebarOpen} />
        <Link to="/" className="learning-hub-brand">
          <img src={brandLogo} alt="" width="36" height="30" />
          <span>AI Learning Hub</span>
        </Link>
      </header>
    </>
  )
}
