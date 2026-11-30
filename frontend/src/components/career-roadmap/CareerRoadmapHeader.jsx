import { useState } from 'react'
import { Link } from 'react-router-dom'
import careerMascot from '../../assets/mascot.png'
import DashboardMenuButton from '../dashboard/DashboardMenuButton'
import Sidebar from '../dashboard/Sidebar'
import { useLocale } from '../../lib/locale'
import '../../styles/career-roadmap-header.css'

export default function CareerRoadmapHeader() {
  const { t } = useLocale()
  const [open, setOpen] = useState(false)
  return <header className="career-roadmap-header">
    {open && <button className="sidebar-overlay" type="button" onClick={() => setOpen(false)}
      aria-label={t('Close navigation menu', '关闭导航菜单')} />}
    <Sidebar isOpen={open} onClose={() => setOpen(false)} />
    <DashboardMenuButton onClick={() => setOpen(value => !value)} isOpen={open} />
    <Link to="/roadmap" className="career-roadmap-brand">
      <img className="career-roadmap-header-logo" src={careerMascot} alt="" />
      <span>{t('AI Career', 'AI 职业')} <span className="career-roadmap-brand-highlight">{t('Roadmap', '路线图')}</span></span>
    </Link>
  </header>
}
