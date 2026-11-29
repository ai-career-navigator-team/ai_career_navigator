// ==========================================
// PROJECT: AI CAREER
// COMPONENT: Dashboard Layout
// PURPOSE: Responsive dashboard structure
// ==========================================

// Import React tools
import { useEffect, useId, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useLocale } from '../../lib/locale.js'

// Import reusable components
import Sidebar from './Sidebar'
import DashboardHeader from './DashboardHeader'

// Import dashboard styles
import '../../styles/dashboard.css'

function DashboardLayout({ children, overlayHeader: OverlayHeader }) {
  const dialog = useRef(null)
  const menuId = useId()
  const location = useLocation()
  useEffect(() => { dialog.current?.close() }, [location.key])

  // 01. MOBILE SIDEBAR STATE

  const [sidebarOpen, setSidebarOpen] = useState(false)


  const { t } = useLocale()


  // 03. SIDEBAR CONTROLS

  function openSidebar() {
    setSidebarOpen(true)
  }

  function closeSidebar() {
    setSidebarOpen(false)
  }


  if (OverlayHeader) return <div className="dashboard-layout dashboard-layout-overlay">
    <dialog ref={dialog} id={menuId} className="dashboard-sidebar-dialog" aria-label={t('Dashboard navigation', '仪表板导航')}
      onClose={closeSidebar} onClick={(event) => {
        if (event.target === event.currentTarget) dialog.current.close()
      }}>
      <Sidebar isOpen={sidebarOpen} onClose={() => dialog.current.close()} />
    </dialog>
    <div className="dashboard-workspace">
      <OverlayHeader menuId={menuId} menuOpen={sidebarOpen} onMenuClick={() => {
        dialog.current.showModal()
        openSidebar()
      }} />
      <main className="dashboard-main">{children}</main>
    </div>
  </div>

  // 04. DASHBOARD STRUCTURE

  return (
    <div className="dashboard-layout">

      {/* Mobile background overlay */}
      {sidebarOpen && (
        <button
          type="button"
          className="sidebar-overlay"
          onClick={closeSidebar}
          aria-label={t('Close navigation menu', '关闭导航菜单')}
        />
      )}

      {/* Sidebar navigation */}
      <Sidebar
        isOpen={sidebarOpen}
        onClose={closeSidebar}
      />

      {/* Dashboard workspace */}
      <div className="dashboard-workspace">

        {/* Shared dashboard header */}
        <DashboardHeader onMenuClick={openSidebar} />

        {/* Main page content */}
        <main className="dashboard-main">

          {children}

        </main>

      </div>

    </div>
  )
}

export default DashboardLayout
