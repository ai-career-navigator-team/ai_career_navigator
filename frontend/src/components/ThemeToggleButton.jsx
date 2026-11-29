import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/useTheme'
import '../styles/theme-toggle.css'

function ThemeToggleButton({ className = '' }) {
  const { activeTheme, setPreference } = useTheme()
  const nextTheme = activeTheme === 'dark' ? 'light' : 'dark'
  const Icon = activeTheme === 'dark' ? Sun : Moon

  return (
    <button
      type="button"
      className={`theme-toggle-button ${className}`.trim()}
      aria-label={`Switch to ${nextTheme} mode`}
      aria-pressed={activeTheme === 'dark'}
      title={`Switch to ${nextTheme} mode`}
      onClick={() => setPreference(nextTheme)}
    >
      <Icon size={20} aria-hidden="true" />
    </button>
  )
}

export default ThemeToggleButton
