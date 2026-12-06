import { useState } from 'react'
import {
  ArrowLeft,
  ArrowLeftRight,
  Check,
  ChartNoAxesColumnIncreasing,
  Route,
  Sparkles
} from 'lucide-react'
import { Link } from 'react-router-dom'
import RoadmapArtwork from '../components/career-roadmap/RoadmapArtwork'
import CareerRoadmapHeader from '../components/career-roadmap/CareerRoadmapHeader'
import '../styles/career-roadmap-generator.css'

const roadmapTypes = [
  {
    id: 'career-path',
    title: 'Career Path',
    description: 'Build a roadmap toward your dream career.',
    Icon: Route
  },
  {
    id: 'career-transition',
    title: 'Career Transition',
    description: 'Plan your transition to a new profession.',
    Icon: ArrowLeftRight
  },
  {
    id: 'career-growth',
    title: 'Career Growth',
    description: 'Advance within your current profession.',
    Icon: ChartNoAxesColumnIncreasing
  },
  {
    id: 'custom-roadmap',
    title: 'Custom Roadmap',
    description: 'Create a personalized roadmap based on your goals.',
    Icon: Sparkles
  }
]

function CareerRoadmapGenerator() {
  const [selectedType, setSelectedType] = useState(null)

  return (
    <div className="career-roadmap-generator-page">
      <CareerRoadmapHeader />

      <main className="career-roadmap-generator-main">
        <div className="career-roadmap-generator-layout">
          <div className="career-roadmap-generator-artwork" aria-hidden="true">
            <RoadmapArtwork />
          </div>

          <section
            className="career-roadmap-generator-content"
            aria-labelledby="career-roadmap-generator-title"
          >
            <div className="career-roadmap-generator-navigation">
              <Link className="career-roadmap-generator-back" to="/roadmap">
                <ArrowLeft size={17} strokeWidth={2} aria-hidden="true" />
                <span>Back</span>
              </Link>

              <nav aria-label="Breadcrumb">
                <ol className="career-roadmap-generator-breadcrumb">
                  <li>
                    <Link to="/roadmap">Career Roadmap</Link>
                  </li>
                  <li aria-current="page">AI Roadmap Generator</li>
                </ol>
              </nav>
            </div>

            <header className="career-roadmap-generator-intro">
              <h1 id="career-roadmap-generator-title">
                Create Your Career Roadmap
              </h1>
              <p>Your goals. Your journey. Your future.</p>
            </header>

            <div
              className="career-roadmap-generator-options"
              role="group"
              aria-label="Choose a roadmap type"
            >
              {roadmapTypes.map(({ id, title, description, Icon }) => {
                const isSelected = selectedType === id

                return (
                  <button
                    key={id}
                    className={`career-roadmap-generator-option${isSelected ? ' is-selected' : ''}`}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => setSelectedType(id)}
                  >
                    <span className="career-roadmap-generator-option-icon" aria-hidden="true">
                      <Icon size={22} strokeWidth={1.8} />
                    </span>
                    <span className="career-roadmap-generator-option-copy">
                      <span className="career-roadmap-generator-option-title">
                        {title}
                      </span>
                      <span className="career-roadmap-generator-option-description">
                        {description}
                      </span>
                    </span>
                    <span className="career-roadmap-generator-option-indicator" aria-hidden="true">
                      {isSelected ? (
                        <Check size={19} strokeWidth={2} />
                      ) : null}
                    </span>
                  </button>
                )
              })}
            </div>

            {selectedType === 'custom-roadmap' && (
              <Link
                className="career-roadmap-generator-continue"
                to="/roadmap/generator/custom-roadmap"
              >
                Continue to Custom Roadmap
              </Link>
            )}
            {selectedType === 'career-growth' && (
              <Link
                className="career-roadmap-generator-continue"
                to="/roadmap/generator/career-growth"
              >
                Continue to Career Growth
              </Link>
            )}
            {selectedType === 'career-transition' && (
              <Link
                className="career-roadmap-generator-continue"
                to="/roadmap/generator/career-transition"
              >
                Continue to Career Transition
              </Link>
            )}
            {selectedType === 'career-path' && (
              <Link
                className="career-roadmap-generator-continue"
                to="/roadmap/generator/career-path"
              >
                Continue to Career Path
              </Link>
            )}
          </section>
        </div>
      </main>
    </div>
  )
}

export default CareerRoadmapGenerator
