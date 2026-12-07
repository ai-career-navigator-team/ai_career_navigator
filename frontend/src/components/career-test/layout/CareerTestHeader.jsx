import { Menu } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useLocale } from '../../../lib/locale'
import mascot from '../../../assets/mascot.webp'

export default function CareerTestHeader({ menuId, menuOpen, onMenuClick }) {
  const { t } = useLocale()
  return (
    <header className="career-test-header">
      <button
        type="button"
        className="career-test-menu-button"
        aria-label={t('Open navigation menu', '打开导航菜单')}
        aria-haspopup="dialog"
        aria-expanded={menuOpen}
        aria-controls={menuId}
        onClick={event => {
          event.currentTarget.focus()
          onMenuClick()
        }}
      >
        <Menu aria-hidden="true" />
      </button>
      <Link className="career-test-brand" to="/career-test">
        <img src={mascot} alt="" width="1491" height="1055" />
        <span>{t('AI Career Test', 'AI 职业测评')}</span>
      </Link>
    </header>
  )
}
