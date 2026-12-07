import { useLocale } from '../../lib/locale'
import { Menu } from 'lucide-react'

export default function DashboardMenuButton({ onClick, isOpen, dialogId }) {
  const { t } = useLocale()
  return (
    <button
      type="button"
      className="mobile-menu-button"
      onClick={onClick}
      aria-label={t('Open navigation menu', '打开导航菜单')}
      aria-expanded={isOpen}
      aria-controls={dialogId}
      aria-haspopup={dialogId ? 'dialog' : undefined}
    >
      <Menu size={26} aria-hidden="true" />
    </button>
  )
}
