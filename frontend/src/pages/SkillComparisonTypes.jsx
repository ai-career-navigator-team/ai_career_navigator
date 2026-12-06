import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRightLeft,
  Target,
  ClipboardCheck,
  CircleCheck,
} from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { getComparisonType } from '../components/my-skills/comparison/skillComparisonSelection.js'
import { skillComparisonSelectionPath } from '../components/my-skills/mySkillsSections.js'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import '../styles/my-skills.css'
import '../styles/skill-comparison.css'

const comparisonTypes = [
  {
    id: 'skill-vs-skill',
    description: 'Compare two or more skills from your skill profile.',
    icon: ArrowRightLeft,
  },
  {
    id: 'current-vs-target',
    description: 'Compare your current proficiency with your desired level.',
    icon: Target,
  },
  {
    id: 'self-reported-vs-assessed',
    description: 'Compare your personal skill rating with your assessment results.',
    icon: ClipboardCheck,
  },
]

export default function SkillComparisonTypes() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const [selectedType, setSelectedType] = useState(() => {
    const type = params.get('type')
    return getComparisonType(type) ? type : ''
  })
  const valid = Boolean(getComparisonType(selectedType))

  return (
    <div className="my-skills">
      <MySkillsNavigation>
        <main className="my-skills__main skill-comparison">
          <Link
            to="/my-skills/comparison"
            className="skill-comparison__back"
          >
            <ArrowLeft size={18} aria-hidden="true" />
            Back to Skill Comparison
          </Link>

          <section className="skill-comparison__hero">
            <h1>Compare Skills</h1>
            <p>Choose how you want to compare your skills.</p>
          </section>

          <fieldset className="comparison-types">
            <legend>Select a comparison type</legend>

            {comparisonTypes.map(
              ({ id, description, icon: Icon }) => (
                <label
                  key={id}
                  className={`comparison-type ${
                    selectedType === id
                      ? 'comparison-type--selected'
                      : ''
                  }`}
                >
                  <input
                    type="radio"
                    name="comparison-type"
                    value={id}
                    checked={selectedType === id}
                    onChange={() => setSelectedType(id)}
                  />

                  <span
                    className="skill-comparison__icon"
                    aria-hidden="true"
                  >
                    <Icon size={30} />
                  </span>

                  <span className="comparison-type__copy">
                    <strong>{getComparisonType(id).title}</strong>
                    <span>{description}</span>
                  </span>

                  {selectedType === id && (
                    <CircleCheck
                      size={24}
                      aria-hidden="true"
                    />
                  )}
                </label>
              )
            )}
          </fieldset>

          <div className="comparison-types__actions">
            <button type="button" disabled={!valid}
              onClick={() => navigate({ pathname: skillComparisonSelectionPath, search: new URLSearchParams({ type: selectedType }).toString() })}>
              Continue
            </button>

            {!valid && <p>Select a comparison type to get started.</p>}
          </div>
        </main>
      </MySkillsNavigation>
    </div>
  )
}
