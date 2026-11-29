import { Menu } from 'lucide-react'

export default function DashboardMenuButton({ onClick, isOpen }) {
  return (
    <button
      type="button"
      className="mobile-menu-button"
      onClick={onClick}
      aria-label="Open navigation menu"
      aria-expanded={isOpen}
    >
      <Menu size={26} aria-hidden="true" />
    </button>
  )
}
