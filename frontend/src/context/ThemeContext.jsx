import { useEffect, useMemo, useState } from 'react'
import { ThemeContext } from './themeStore'

const storageKey = 'ai-career-theme'
const preferences = ['light', 'dark', 'system']

function readPreference() {
  try {
    const storedPreference = window.localStorage.getItem(storageKey)
    return {
      preference: preferences.includes(storedPreference) ? storedPreference : 'system',
      error: ''
    }
  } catch {
    return {
      preference: 'system',
      error: 'Theme preference could not be read from this browser.'
    }
  }
}

export function ThemeProvider({ children }) {
  const [themeState, setThemeState] = useState(readPreference)
  const [systemPrefersDark, setSystemPrefersDark] = useState(
    () => window.matchMedia('(prefers-color-scheme: dark)').matches
  )

  const activeTheme = themeState.preference === 'system'
    ? systemPrefersDark ? 'dark' : 'light'
    : themeState.preference

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)')
    const handleChange = event => setSystemPrefersDark(event.matches)

    mediaQuery.addEventListener('change', handleChange)

    return () => mediaQuery.removeEventListener('change', handleChange)
  }, [])

  useEffect(() => {
    document.documentElement.dataset.theme = activeTheme
  }, [activeTheme])

  const value = useMemo(() => ({
    preference: themeState.preference,
    activeTheme,
    error: themeState.error,
    setPreference: preference => {
      if (preferences.includes(preference)) {
        try {
          window.localStorage.setItem(storageKey, preference)
          setThemeState({ preference, error: '' })
        } catch {
          setThemeState({
            preference,
            error: 'Theme preference could not be saved in this browser.'
          })
        }
      }
    }
  }), [themeState, activeTheme])

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
