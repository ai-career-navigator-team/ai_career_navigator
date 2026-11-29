import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '../../context/useTheme'

const themeOptions = [
  {
    value: 'light',
    label: 'Light',
    description: 'Always use the light theme.',
    icon: Sun
  },
  {
    value: 'dark',
    label: 'Dark',
    description: 'Always use the dark theme.',
    icon: Moon
  },
  {
    value: 'system',
    label: 'System',
    description: 'Follow your device appearance.',
    icon: Monitor
  }
]

function AppearanceSettings() {
  const { preference, error, setPreference } = useTheme()

  return (
    <section className="settings-card">
      <div className="settings-card-header">
        <div className="settings-card-icon">
          <Moon size={24} />
        </div>
        <div>
          <h2>Appearance</h2>
          <p>Choose how AI Career looks on this device.</p>
        </div>
      </div>

      <fieldset className="appearance-options">
        <legend>Theme preference</legend>
        {themeOptions.map(({ value, label, description, icon: Icon }) => (
          <label
            key={value}
            className={`appearance-option ${preference === value ? 'active' : ''}`}
          >
            <input
              type="radio"
              name="theme-preference"
              value={value}
              checked={preference === value}
              onChange={() => setPreference(value)}
            />
            <span className="appearance-option-icon">
              <Icon size={20} aria-hidden="true" />
            </span>
            <span className="appearance-option-content">
              <span className="appearance-option-label">{label}</span>
              <span className="appearance-option-description">{description}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {error && <p className="appearance-storage-error" role="status">{error}</p>}
    </section>
  )
}

export default AppearanceSettings
