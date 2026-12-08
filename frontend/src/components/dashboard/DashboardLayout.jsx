// ==========================================
// PROJECT: AI CAREER
// COMPONENT: Dashboard Layout
// PURPOSE: Responsive dashboard structure
// ==========================================

// Import React tools
import { useEffect, useId, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

// Import translation tools

// Import reusable components
import Sidebar from './Sidebar'
import DashboardHeader from './DashboardHeader'

// Import dashboard styles
import '../../styles/dashboard.css'


function DashboardLayout({ children, overlayHeader: OverlayHeader }) {
  const sidebarDialog = useRef(null)
  const sidebarDialogId = useId()
  const mainId = useId()
  const location = useLocation()

  useEffect(() => {
    const dialog = sidebarDialog.current
    if (dialog?.open) dialog.close()
  }, [location.key])

  // 01. TRANSLATION TOOLS

  


  // 02. MOBILE SIDEBAR STATE

  const [sidebarOpen, setSidebarOpen] = useState(false)


  useEffect(() => {
    if (!sidebarOpen || OverlayHeader) return
    function handleEscape(event) {
      if (event.key === 'Escape') setSidebarOpen(false)
    }
    document.addEventListener('keydown', handleEscape)
    return () => document.removeEventListener('keydown', handleEscape)
  }, [sidebarOpen, OverlayHeader])

  // 03. SIDEBAR CONTROLS

  function openSidebar() {
    setSidebarOpen(true)
  }

  function closeSidebar() {
    setSidebarOpen(false)
  }


  if (OverlayHeader) {
    return (
      <div className="dashboard-layout dashboard-layout-overlay">
      <a className="dashboard-skip-link" href={`#${mainId}`} onClick={event => { event.preventDefault(); const main = document.getElementById(mainId); main?.focus(); main?.scrollIntoView({ block: "start" }) }}>Skip to main content</a>
        <dialog
          id={sidebarDialogId}
          ref={sidebarDialog}
          className="dashboard-sidebar-dialog"
          aria-label="Dashboard navigation"
          onClose={closeSidebar}
          onClick={event => {
            if (event.target === event.currentTarget) sidebarDialog.current.close()
          }}
        >
          <Sidebar isOpen={sidebarOpen} onClose={() => sidebarDialog.current.close()} />
        </dialog>

        <div className="dashboard-workspace">
          <OverlayHeader
            menuId={sidebarDialogId}
            menuOpen={sidebarOpen}
            onMenuClick={() => {
              const dialog = sidebarDialog.current
              dialog.showModal()
              dialog.querySelector('.sidebar-close-button')?.focus()
              openSidebar()
            }}
          />
          <main id={mainId} tabIndex={-1} className="dashboard-main">{children}</main>
        </div>
      </div>
    )
  }

  // 04. DASHBOARD STRUCTURE

  return (

    <div className="dashboard-layout">
      <a className="dashboard-skip-link" href={`#${mainId}`} onClick={event => { event.preventDefault(); const main = document.getElementById(mainId); main?.focus(); main?.scrollIntoView({ block: "start" }) }}>Skip to main content</a>

      {/* Mobile background overlay */}

      {sidebarOpen && (

        <button
          type="button"
          className="sidebar-overlay"
          onClick={closeSidebar}
          aria-label={"Close navigation menu"}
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

        <DashboardHeader
          onMenuClick={openSidebar}
        />


        {/* Main page content */}

        <main id={mainId} tabIndex={-1} className="dashboard-main">

          {children}

        </main>

      </div>

    </div>

  )

}

export default DashboardLayout
