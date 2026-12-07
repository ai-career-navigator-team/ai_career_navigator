import { useLayoutEffect, useRef, useState } from 'react'
import {
  ArrowLeftRight,
  ArrowUpRight,
  Bookmark,
  Compass,
  Menu,
  Target
} from 'lucide-react'
import { Link } from 'react-router-dom'
import Sidebar from '../../components/dashboard/Sidebar'
import careerMatchHero from '../../assets/career-match-hero.png'
import careerMatchHeroDark from '../../assets/career-match-hero-dark.png'
import { useTheme } from '../../context/useTheme'
import mascotImage from '../../assets/mascot.webp'
import './career-match.css'

const sections = [
  {
    label: 'My Matches',
    description: 'Discover careers that match your profile.',
    icon: Target,
    to: '/career-match/my-matches'
  },
  {
    label: 'Compare Careers',
    description: 'Compare careers side by side and explore their differences.',
    icon: ArrowLeftRight,
    to: '/career-match/compare-careers'
  },
  {
    label: 'Explore Careers',
    description: 'Explore professions, industries and career opportunities.',
    icon: Compass
  },
  {
    label: 'Saved Careers',
    description: 'Access and manage your favorite careers.',
    icon: Bookmark
  }
]

function CareerMatchHome() {
  const { activeTheme } = useTheme()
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
    <div className="career-match-page">
      {sidebarOpen && (
        <button
          type="button"
          className="career-match-page__overlay"
          tabIndex={-1}
          onClick={closeSidebar}
          aria-label="Close navigation menu"
        />
      )}

      <div id="career-match-navigation" ref={navigationRef}>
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
            aria-controls="career-match-navigation"
          >
            <Menu size={23} />
          </button>

          <span className="career-match-header__divider" aria-hidden="true" />

          <Link
            className="career-match-header__home-link"
            to="/"
            aria-label="Go to Home"
          >
            <img src={mascotImage} alt="" />
          </Link>

          <span className="career-match-header__title">
            <span>AI Career</span>{' '}
            <span className="career-match-header__title-accent">Match</span>
          </span>
        </header>

        <main className="career-match-main">
          <section className="career-match-hero" aria-labelledby="career-match-title">
            <div className="career-match-hero__layout">
              <div className="career-match-hero__copy">
                <p className="career-match-hero__eyebrow">
                  DISCOVER YOUR POTENTIAL
                </p>
                <h1 id="career-match-title">
                  <span>Find the career</span>
                  <span>that fits you.</span>
                </h1>
                <p className="career-match-hero__description">
                  Discover, compare and explore careers aligned with your skills,
                  personality and ambitions.
                </p>
              </div>

              <div className="career-match-hero__visual">
                <img
                  src={activeTheme === 'dark' ? careerMatchHeroDark : careerMatchHero}
                  alt="AI mascot surrounded by a yellow career compass"
                />
              </div>
            </div>
          </section>

          <section className="career-match-sections" aria-label="Career Match sections">
            {sections.map(({ label, description, icon: Icon, to }) => {
              const content = (
                <>
                  <span className="career-match-card__icon" aria-hidden="true">
                    <Icon size={25} strokeWidth={1.9} />
                  </span>
                  <div className="career-match-card__text">
                    <h2 className="career-match-card__title">{label}</h2>
                    <p className="career-match-card__description">
                      {description}
                    </p>
                  </div>
                  <span className="career-match-card__arrow" aria-hidden="true">
                    <ArrowUpRight size={17} strokeWidth={2.2} />
                  </span>
                </>
              )

              return to ? (
                <Link
                  className="career-match-card"
                  key={label}
                  to={to}
                >
                  {content}
                </Link>
              ) : (
                <article className="career-match-card" key={label}>
                  {content}
                </article>
              )
            })}
          </section>
        </main>
      </div>
    </div>
  )
}

export default CareerMatchHome
