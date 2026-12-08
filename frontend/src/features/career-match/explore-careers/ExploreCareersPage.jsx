import { useLayoutEffect, useRef, useState } from 'react'
import { ArrowLeft, Menu } from 'lucide-react'
import { Link } from 'react-router-dom'
import Sidebar from '../../../components/dashboard/Sidebar'
import mascotImage from '../../../assets/mascot.png'
import '../career-match.css'
import ExploreCareersWorkspace from './ExploreCareersWorkspace'
import './explore-careers.css'

function ExploreCareersPage() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const menuButtonRef = useRef(null)
  const navigationRef = useRef(null)
  const sidebarWasOpen = useRef(false)

  function closeSidebar() {
    setSidebarOpen(false)
  }

  useLayoutEffect(() => {
    if (!sidebarOpen) {
      if (sidebarWasOpen.current) {
        sidebarWasOpen.current = false
        const focusFrame = requestAnimationFrame(() => menuButtonRef.current?.focus())
        return () => cancelAnimationFrame(focusFrame)
      }

      return undefined
    }

    sidebarWasOpen.current = true
    const drawer = navigationRef.current?.querySelector('.dashboard-sidebar')

    if (!drawer) return undefined

    function getFocusableElements() {
      return [...drawer.querySelectorAll('a[href], button:not([disabled])')]
        .filter(element => element.getClientRects().length > 0)
    }

    function handleNavigationKeyDown(event) {
      if (event.key === 'Escape') {
        event.preventDefault()
        setSidebarOpen(false)
        return
      }

      if (event.key !== 'Tab') return

      const focusableElements = getFocusableElements()
      const firstElement = focusableElements[0]
      const lastElement = focusableElements.at(-1)
      const focusIsOutsideDrawer = !drawer.contains(document.activeElement)

      if (!firstElement || !lastElement) {
        event.preventDefault()
        return
      }

      if (
        event.shiftKey &&
        (document.activeElement === firstElement || focusIsOutsideDrawer)
      ) {
        event.preventDefault()
        lastElement.focus()
      } else if (
        !event.shiftKey &&
        (document.activeElement === lastElement || focusIsOutsideDrawer)
      ) {
        event.preventDefault()
        firstElement.focus()
      }
    }

    document.addEventListener('keydown', handleNavigationKeyDown)
    return () => {
      document.removeEventListener('keydown', handleNavigationKeyDown)
    }
  }, [sidebarOpen])

  return (
    <div className="career-match-page explore-careers-page">
      {sidebarOpen && (
        <button
          type="button"
          className="career-match-page__overlay"
          tabIndex={-1}
          onClick={closeSidebar}
          aria-label="Close navigation menu"
        />
      )}

      <div id="explore-careers-navigation" ref={navigationRef}>
        <Sidebar
          isOpen={sidebarOpen}
          onClose={closeSidebar}
        />
      </div>

      <div className="career-match-page__content">
        <header className="career-match-header">
          <button
            type="button"
            className="career-match-header__menu"
            ref={menuButtonRef}
            onClick={() => setSidebarOpen(open => !open)}
            aria-label={sidebarOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={sidebarOpen}
            aria-controls="explore-careers-navigation"
          >
            <Menu size={23} aria-hidden="true" />
          </button>

          <span
            className="career-match-header__divider"
            aria-hidden="true"
          />

          <Link
            className="career-match-header__home-link"
            to="/"
            aria-label="Go to Home"
          >
            <img src={mascotImage} alt="" />
          </Link>

          <span className="career-match-header__title">
            <span>AI Career</span>{' '}
            <span className="career-match-header__title-accent">
              Match
            </span>
          </span>
        </header>

        <main className="explore-careers-main">
          <Link
            className="explore-careers-back"
            to="/career-match"
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Back to Career Match
          </Link>

          <section
            className="explore-careers-intro"
            aria-labelledby="explore-careers-title"
          >
            <h1 id="explore-careers-title">Explore Careers</h1>

            <p>
              Discover career possibilities and find your next professional direction.
            </p>
          </section>
          <ExploreCareersWorkspace />
        </main>
      </div>
    </div>
  )
}

export default ExploreCareersPage
