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
import { useLocale } from '../../lib/locale'
import Sidebar from '../../components/dashboard/Sidebar'
import careerMatchHero from '../../assets/career-match-hero.png'
import mascotImage from '../../assets/mascot.webp'
import './career-match.css'

const sections = [
  {
    label: 'My Matches', zh: '我的匹配',
    description: 'Discover careers that match your profile.',
    icon: Target,
    to: '/career-match/my-matches'
  },
  {
    label: 'Compare Careers', zh: '比较职业', to: '/my-skills/profile',
    description: 'Compare yourself with a career or compare two careers.',
    icon: ArrowLeftRight
  },
  {
    label: 'Explore Careers', zh: '探索职业', to: '/career-match/explore',
    description: 'Explore professions, industries and career opportunities.',
    icon: Compass
  },
  {
    label: 'Saved Careers', zh: '已保存职业',
    description: 'Access and manage your favorite careers.', to: '/career-match/saved',
    icon: Bookmark
  }
]

function CareerMatchHome({ children }) {
  const { t } = useLocale()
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
          aria-label={t('Close navigation menu', '关闭导航菜单')}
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
            aria-label={sidebarOpen ? t('Close navigation menu', '关闭导航菜单') : t('Open navigation menu', '打开导航菜单')}
            aria-expanded={sidebarOpen}
            aria-controls="career-match-navigation"
          >
            <Menu size={23} />
          </button>

          <span className="career-match-header__divider" aria-hidden="true" />

          <Link
            className="career-match-header__home-link"
            to="/"
            aria-label={t('Go to Home', '返回主页')}
          >
            <img src={mascotImage} alt="" />
          </Link>

          <span className="career-match-header__title">
            <span>{t('AI Career', 'AI 职业')}</span>{' '}
            <span className="career-match-header__title-accent">{t('Match', '匹配')}</span>
          </span>
        </header>

        <main className={children ? "my-matches-main" : "career-match-main"}>
          {children || <>
          <section className="career-match-hero" aria-labelledby="career-match-title">
            <div className="career-match-hero__layout">
              <div className="career-match-hero__copy">
                <p className="career-match-hero__eyebrow">
                  {t('DISCOVER YOUR POTENTIAL', '发掘你的潜力')}
                </p>
                <h1 id="career-match-title">
                  <span>{t('Find the career', '探索')}</span>
                  <span>{t('that fits you.', '适合你的职业。')}</span>
                </h1>
                <p className="career-match-hero__description">
                  {t('Discover, compare and explore careers aligned with your skills, personality and ambitions.', '发现、比较并探索符合你的技能、个性与目标的职业。')}
                </p>
              </div>

              <div className="career-match-hero__visual">
                <img
                  src={careerMatchHero}
                  alt=""
                />
              </div>
            </div>
          </section>

          <section className="career-match-sections" aria-label={t('Career Match sections', '职业匹配栏目')}>
            {sections.map(({ label, zh, description, icon: Icon, to }, index) => {
              const content = (
                <>
                  <span className="career-match-card__icon" aria-hidden="true">
                    <Icon size={25} strokeWidth={1.9} />
                  </span>
                  <div className="career-match-card__text">
                    <h2 className="career-match-card__title">{t(label, zh)}</h2>
                    <p className="career-match-card__description">
                      {t(description, [
                        '查看与你的个人资料匹配的职业。', '比较你的技能与职业要求。',
                        '探索职业、行业与发展机会。', '查看和管理收藏的职业。'
                      ][index])}
                    </p>
                  </div>
                  {to && <span className="career-match-card__arrow" aria-hidden="true">
                    <ArrowUpRight size={17} strokeWidth={2.2} />
                  </span>}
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
          </>}
        </main>
      </div>
    </div>
  )
}

export default CareerMatchHome
