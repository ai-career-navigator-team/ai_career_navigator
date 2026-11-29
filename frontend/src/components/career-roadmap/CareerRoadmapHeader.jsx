import { Menu } from 'lucide-react'
import careerMascot from '../../assets/mascot.png'
import '../../styles/career-roadmap-header.css'

function CareerRoadmapHeader() {
  return (
    <header className="career-roadmap-header">
      <Menu
        className="career-roadmap-menu-icon"
        size={25}
        strokeWidth={2}
        aria-hidden="true"
      />
      <img className="career-roadmap-header-logo" src={careerMascot} alt="" />
      <p className="career-roadmap-brand" aria-label="AI Career Roadmap">
        <span>AI Career</span>
        <span className="career-roadmap-brand-highlight">Roadmap</span>
      </p>
    </header>
  )
}

export default CareerRoadmapHeader
