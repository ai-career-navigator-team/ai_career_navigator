import {
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  Compass,
  Folder,
  Menu,
  Route
} from 'lucide-react'
import careerMascot from '../assets/mascot.png'
import careerRoadImage from '../assets/career-roadmap-road.png'
import '../styles/career-roadmap-home.css'

const roadmapCards = [
  {
    title: 'AI Roadmap Generator',
    description: 'Career Path · Career Transition · Career Growth · Custom Roadmap',
    Icon: Route
  },
  {
    title: 'My Roadmaps',
    description: 'Active · Saved · Completed · Edit Roadmap',
    Icon: Folder
  },
  {
    title: 'Explore Roadmaps',
    description: 'Career Paths · Templates · Industries · Experience Levels',
    Icon: Compass
  },
  {
    title: 'My Progress',
    description: 'Daily Tasks · Weekly Goals · Milestones · Calendar · Achievements',
    Icon: ChartNoAxesColumnIncreasing
  }
]

function RoadmapNavigationCard({ title, description, Icon }) {
  return (
    <article className="career-roadmap-card">
      <span className="career-roadmap-card-icon" aria-hidden="true">
        <Icon size={22} strokeWidth={1.8} />
      </span>
      <span className="career-roadmap-card-copy">
        <span className="career-roadmap-card-title">{title}</span>
        <span className="career-roadmap-card-description">{description}</span>
      </span>
      <ChevronRight
        className="career-roadmap-card-chevron"
        size={21}
        strokeWidth={1.8}
        aria-hidden="true"
      />
    </article>
  )
}

function CareerRoadmapHome() {
  return (
    <div className="career-roadmap-page">
      <div className="career-roadmap-visuals" aria-hidden="true">
        <div className="career-roadmap-road-viewport">
          <div className="career-roadmap-road-layer">
            <img className="career-roadmap-road" src={careerRoadImage} alt="" />
            <div className="career-roadmap-pin-anchor">
              <svg
                className="career-roadmap-location-pin"
                viewBox="410 534 90 131"
                preserveAspectRatio="none"
              >
                <path d="M455 665 C426 625 410 598 410 579 A45 45 0 1 1 500 579 C500 598 484 625 455 665 Z" />
                <circle cx="455" cy="579" r="30" />
              </svg>
            </div>
          </div>
        </div>
        <img className="career-roadmap-mascot" src={careerMascot} alt="" />
      </div>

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

      <main className="career-roadmap-main">
        <section className="career-roadmap-content" aria-labelledby="career-roadmap-title">
          <div className="career-roadmap-section-label">
            <div className="career-roadmap-section-title">
              <Route size={21} strokeWidth={1.8} aria-hidden="true" />
              <span>AI Career Roadmap</span>
            </div>
            <div className="career-roadmap-divider" />
          </div>

          <div className="career-roadmap-intro">
            <h1 id="career-roadmap-title" className="career-roadmap-heading">
              <span>Plan your career</span>
              <span className="career-roadmap-journey">journey</span>
            </h1>
            <p className="career-roadmap-subtitle">
              Turn your career ambitions into achievable goals.
            </p>
          </div>

          <div className="career-roadmap-cards" aria-label="Career roadmap sections">
            {roadmapCards.map((card) => (
              <RoadmapNavigationCard key={card.title} {...card} />
            ))}
          </div>
        </section>
      </main>
    </div>
  )
}

export default CareerRoadmapHome
