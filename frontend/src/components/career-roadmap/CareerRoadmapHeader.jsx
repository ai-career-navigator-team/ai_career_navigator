import { useId, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import careerMascot from '../../assets/mascot.webp'
import DashboardMenuButton from '../dashboard/DashboardMenuButton'
import Sidebar from '../dashboard/Sidebar'
import { useLocale } from '../../lib/locale'
import '../../styles/career-roadmap-header.css'

export default function CareerRoadmapHeader() {
  const { t } = useLocale()
  const drawer = useRef(null)
  const drawerId = useId()
  const [open, setOpen] = useState(false)
  const close = () => drawer.current.close()
  return <header className="career-roadmap-header">
    <DashboardMenuButton dialogId={drawerId} isOpen={open} onClick={() => {
      drawer.current.showModal()
      setOpen(true)
      drawer.current.querySelector('.sidebar-close-button')?.focus()
    }} />
    <Link to="/" className="career-roadmap-home-link" aria-label={t('AI Career home', 'AI Career 首页')}>
      <img className="career-roadmap-header-logo" src={careerMascot} alt="" />
    </Link>
    <Link to="/roadmap" className="career-roadmap-brand">
      <span>{t('AI Career', 'AI 职业')} <span className="career-roadmap-brand-highlight">{t('Roadmap', '路线图')}</span></span>
    </Link>
    <dialog ref={drawer} id={drawerId} className="career-roadmap-drawer" aria-label={t('Navigation menu', '导航菜单')}
      onClose={() => setOpen(false)} onClick={event => { if (event.target === event.currentTarget) close() }}>
      <Sidebar isOpen={open} onClose={close} />
    </dialog>
  </header>
}
