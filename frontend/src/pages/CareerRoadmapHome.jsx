import {
  ChartNoAxesColumnIncreasing,
  ChevronRight,
  Compass,
  Folder,
  Route
} from 'lucide-react'
import { Link } from 'react-router-dom'
import careerMascot from '../assets/mascot.webp'
import careerRoadImage from '../assets/career-roadmap-road.png'
import CareerRoadmapHeader from '../components/career-roadmap/CareerRoadmapHeader'
import '../styles/career-roadmap-home.css'

const roadmapCards = [
  {
    title: 'AI Roadmap Generator',
    description: 'Career Path · Career Transition · Career Growth · Custom Roadmap',
    Icon: Route,
    to: '/roadmap/generator'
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

function RoadmapNavigationCard({ title, description, Icon, to }) {
  const cardContent = (
    <>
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
    </>
  )

  if (to) {
    return (
      <Link to={to} className="career-roadmap-card career-roadmap-card-link">
        {cardContent}
      </Link>
    )
  }

  return <article className="career-roadmap-card">{cardContent}</article>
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

      <CareerRoadmapHeader />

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
