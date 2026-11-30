import { Moon, Sun } from 'lucide-react'
import { useTheme } from '../context/useTheme'
import { useLocale } from '../lib/locale'
import '../styles/theme-toggle.css'

function ThemeToggleButton({ className = '' }) {
  const { activeTheme, setPreference } = useTheme()
  const { t } = useLocale()
  const nextTheme = activeTheme === 'dark' ? 'light' : 'dark'
  const Icon = activeTheme === 'dark' ? Sun : Moon
  const label = nextTheme === 'dark' ? t('Switch to dark mode', '切换到深色模式') : t('Switch to light mode', '切换到浅色模式')

  return (
    <button
      type="button"
      className={`theme-toggle-button ${className}`.trim()}
      aria-label={label}
      aria-pressed={activeTheme === 'dark'}
      title={label}
      onClick={() => setPreference(nextTheme)}
    >
      <Icon size={20} aria-hidden="true" />
    </button>
  )
}

export default ThemeToggleButton
