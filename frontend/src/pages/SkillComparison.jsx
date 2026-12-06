import {
  ArrowLeft,
  ArrowRightLeft,
  ChartNoAxesCombined,
  History,
  Bookmark,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import '../styles/my-skills.css'
import '../styles/skill-comparison.css'

const comparisonSections = [
  {
    title: 'Compare Skills',
    description: 'Compare your skills and proficiency levels.',
    icon: ArrowRightLeft,
  },
  {
    title: 'Skill Gap Analysis',
    description: 'Discover the skills you need for your target career.',
    icon: ChartNoAxesCombined,
  },
  {
    title: 'Comparison History',
    description: 'Review your previous skill comparisons.',
    icon: History,
  },
  {
    title: 'Saved Comparisons',
    description: 'Access and manage your saved comparisons.',
    icon: Bookmark,
  },
]

export default function SkillComparison() {
  return (
    <div className="my-skills">
      <MySkillsNavigation>
        <main className="my-skills__main skill-comparison">

          <Link
            to="/my-skills"
            className="skill-comparison__back"
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Back to My Skills
          </Link>

          <section className="skill-comparison__hero">
            <h1>Skill Comparison</h1>

            <p>
              Understand your strengths, identify skill gaps
              and prepare for your next career move.
            </p>
          </section>

          <ul
            className="skill-comparison__grid"
            aria-label="Skill Comparison features"
          >
            {comparisonSections.map(
              ({ title, description, icon: Icon }) => (
                <li
                  key={title}
                  className="skill-comparison__card"
                >
                  <span
                    className="skill-comparison__icon"
                    aria-hidden="true"
                  >
                    <Icon size={36} />
                  </span>

                  <h2>{title}</h2>
                  <p>{description}</p>

                  {title === 'Compare Skills' ? (
                    <Link
                      to="/my-skills/comparison/compare"
                      className="skill-comparison__start"
                    >
                      Start Comparison
                    </Link>
                  ) : (
                    <span className="skill-comparison__status">
                      Coming soon
                    </span>
                  )}
                </li>
              )
            )}
          </ul>

        </main>
      </MySkillsNavigation>
    </div>
  )
}
