import { Menu } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import logo from '../../assets/mascot.webp'
import Sidebar from '../dashboard/Sidebar'

export default function MySkillsNavigation({ children }) {
  const { pathname } = useLocation()

  return <MySkillsNavigationDrawer key={pathname}>{children}</MySkillsNavigationDrawer>
}

function MySkillsNavigationDrawer({ children }) {
  const [open, setOpen] = useState(false)
  const menuButton = useRef(null)
  const drawer = useRef(null)

  useEffect(() => {
    if (open) {
      drawer.current.querySelector('.sidebar-close-button').focus()
    }
  }, [open])

  function handleClose() {
    setOpen(false)
    requestAnimationFrame(() => menuButton.current?.focus())
  }

  function handleDrawerKey(event) {
    if (event.key === 'Escape') {
      handleClose()
      return
    }

    if (event.key !== 'Tab') return

    const focusable = [...drawer.current.querySelectorAll('a[href], button:not([disabled])')]
      .filter(element => element.getClientRects().length > 0)
    const first = focusable[0]
    const last = focusable.at(-1)

    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return (
    <>
      {open && (
        <div
          ref={drawer}
          id="my-skills-drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Dashboard navigation"
          className="my-skills__drawer"
          onKeyDown={handleDrawerKey}
        >
          <div className="sidebar-overlay" aria-hidden="true" onClick={handleClose} />
          <Sidebar isOpen onClose={handleClose} />
        </div>
      )}

      <div inert={open}>
        <nav className="my-skills__navigation" aria-label="Site navigation">
          <button
            ref={menuButton}
            type="button"
            className="my-skills__menu"
            aria-label="Open navigation menu"
            aria-expanded={open}
            aria-controls={open ? 'my-skills-drawer' : undefined}
            onClick={() => setOpen(true)}
          >
            <Menu size={26} aria-hidden="true" />
          </button>
          <Link to="/" className="my-skills__brand">
            <img src={logo} alt="" />
            AI Career Skills
          </Link>
        </nav>

        {children}
      </div>
    </>
  )
}
