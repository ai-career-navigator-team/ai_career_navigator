// ==========================================
// PROJECT: AI CAREER
// COMPONENT: Dashboard Header
// PURPOSE: Search, language and user account
// ==========================================

// Import React tools
import { useState, useEffect, useRef, useCallback } from 'react'
import { Link, useNavigate } from 'react-router-dom'

// Import global user context
import { useUser } from '../../context/UserContext'

// Import styles
import '../../styles/dashboard-header.css'

// Import icons
import {
  UserRound,
  ChevronDown,
  Settings,
  LogOut
} from 'lucide-react'

// Import reusable search component
import CommandBar from '../CommandBar'
import DashboardMenuButton from './DashboardMenuButton'
import NotificationBell from '../notifications/NotificationBell'
import ThemeToggleButton from '../ThemeToggleButton'


function DashboardHeader({ onMenuClick }) {

  // 01. GLOBAL USER DATA

  const { profile } = useUser()


  // 02. DEFAULT DISPLAY LANGUAGE

  const currentLanguage = 'EN'

  const languages = ['EN', 'CH']


  // 03. COMPONENT STATES

  const [profileOpen, setProfileOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)

  const navigate = useNavigate()


  // 04. DROPDOWN REFERENCES

  const profileRef = useRef(null)
  const handleNotificationsOpen = useCallback(open => {
    setNotificationsOpen(open)
    if (open) setProfileOpen(false)
  }, [])


  // 05. CLOSE DROPDOWNS

  useEffect(() => {

    function handleClickOutside(event) {

      if (
        profileRef.current &&
        !profileRef.current.contains(event.target)
      ) {
        setProfileOpen(false)
      }

    }

    function handleEscape(event) {

      if (event.key === 'Escape') {
        setProfileOpen(false)
      }

    }

    document.addEventListener('mousedown', handleClickOutside)
    document.addEventListener('keydown', handleEscape)

    return () => {

      document.removeEventListener('mousedown', handleClickOutside)
      document.removeEventListener('keydown', handleEscape)

    }

  }, [])


  // 06. SIGN OUT

  function handleSignOut() {

    // TODO: Connect to backend authentication

    setProfileOpen(false)
    setNotificationsOpen(false)

    navigate('/signin', { replace: true, state: { signOut: true } })

  }


  // 07. HEADER INTERFACE

  return (

    <header className="dashboard-header">

      {/* Mobile navigation */}

      <div className="mobile-navigation">

        <DashboardMenuButton
          onClick={() => {
            setProfileOpen(false)
            setNotificationsOpen(false)
            onMenuClick()
          }}
        />

        <Link to="/" className="mobile-brand">
          AI CAREER
        </Link>

      </div>


      {/* Search bar */}

      <div className="dashboard-search">

        <CommandBar />

      </div>


      <div className="dashboard-header-actions">

        {/* Language selector */}

        <div
          className="dashboard-language"
          aria-label="Display language"
        >

          {languages.map(language => (

            <button
              key={language}
              type="button"
              className={`dashboard-languagebutton ${
                currentLanguage === language ? 'active' : ''
              }`}
              aria-pressed={currentLanguage === language}
              disabled={language !== currentLanguage}
              title={
                language === 'CH'
                  ? 'Chinese will be available soon'
                  : 'English'
              }
            >

              {language}

            </button>

          ))}

        </div>


        {/* Notifications */}

        <NotificationBell open={notificationsOpen} onOpenChange={handleNotificationsOpen} />


        {/* User profile */}

        <div
          className="dashboard-profile"
          ref={profileRef}
        >

          <button
            type="button"
            className="profile-button"
            aria-label="My Account"
            aria-expanded={profileOpen}
            onClick={() => {
              setProfileOpen(!profileOpen)
              setNotificationsOpen(false)
            }}
          >

            {/* Dynamic profile photo */}

            <div className="profile-avatar">

              {profile.profilePhoto ? (

                <img
                  src={profile.profilePhoto}
                  alt="Profile Photo"
                />

              ) : (

                <UserRound size={22} />

              )}

            </div>


            {/* Dynamic user information */}

            <div className="profile-information">

              <span className="profile-name">

                {profile.firstName || 'User'}

              </span>

              <span className="profile-role">

                {profile.currentStatus || 'Explorer'}

              </span>

            </div>

            <ChevronDown size={16} />

          </button>


          {/* Profile dropdown menu */}

          {profileOpen && (

            <div className="profile-dropdown">

              <h3>My Account</h3>

              <div className="profile-divider" />

              <Link
                to="/profile"
                onClick={() => setProfileOpen(false)}
              >

                <UserRound size={18} />

                My Profile

              </Link>

              <Link
                to="/settings"
                onClick={() => setProfileOpen(false)}
              >

                <Settings size={18} />

                Settings

              </Link>

              <div className="profile-divider" />

              <button
                type="button"
                className="signout-button"
                onClick={handleSignOut}
              >

                <LogOut size={18} />

                Sign Out

              </button>

            </div>

          )}

        </div>

        <ThemeToggleButton />

      </div>

    </header>

  )

}

export default DashboardHeader
