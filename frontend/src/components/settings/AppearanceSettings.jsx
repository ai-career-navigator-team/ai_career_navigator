import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '../../context/useTheme'
import { useLocale } from '../../lib/locale'

const themeOptions = [
  {
    value: 'light',
    label: 'Light',
    labelZh: '浅色',
    description: 'Always use the light theme.',
    descriptionZh: '始终使用浅色主题。',
    icon: Sun
  },
  {
    value: 'dark',
    label: 'Dark',
    labelZh: '深色',
    description: 'Always use the dark theme.',
    descriptionZh: '始终使用深色主题。',
    icon: Moon
  },
  {
    value: 'system',
    label: 'System',
    labelZh: '系统',
    description: 'Follow your device appearance.',
    descriptionZh: '跟随设备外观设置。',
    icon: Monitor
  }
]

function AppearanceSettings() {
  const { preference, error, setPreference } = useTheme()
  const { t } = useLocale()

  return (
    <section className="settings-card">
      <div className="settings-card-header">
        <div className="settings-card-icon">
          <Moon size={24} />
        </div>
        <div>
          <h2>{t('Appearance', '外观')}</h2>
          <p>{t('Choose a theme for this browser.', '为此浏览器选择主题。')}</p>
        </div>
      </div>

      <fieldset className="appearance-options">
        <legend>{t('Theme preference', '主题偏好')}</legend>
        {themeOptions.map(({ value, label, labelZh, description, descriptionZh, icon: Icon }) => (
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
              <span className="appearance-option-label">{t(label, labelZh)}</span>
              <span className="appearance-option-description">{t(description, descriptionZh)}</span>
            </span>
          </label>
        ))}
      </fieldset>

      {error && <p className="appearance-storage-error" role="status">{t('This browser could not store or load the theme preference.', '此浏览器无法保存或加载主题偏好。')}</p>}
    </section>
  )
}

export default AppearanceSettings
