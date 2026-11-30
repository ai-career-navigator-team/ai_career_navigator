import { ClipboardCheck, List, Save, Target } from 'lucide-react'
import AssessmentInfoCard from './AssessmentInfoCard'
import AssessmentInstructions from './AssessmentInstructions'

const information = [
  {
    icon: ClipboardCheck,
    title: 'What it is',
    description: 'A self-assessment to understand your interests, skills, and work preferences.'
  },
  {
    icon: List,
    title: 'How it works',
    description: 'Answer a series of statements about yourself, choosing the option that best represents you.'
  },
  {
    icon: Target,
    title: "What you'll get",
    description: 'A personalized career profile with AI-powered career recommendations.'
  },
  {
    icon: Save,
    title: 'Your Progress',
    description: "Save your progress and continue your assessment whenever you're ready."
  }
]

export default function AssessmentIntroduction({ children }) {
  return (
    <section className="career-test-introduction" aria-labelledby="assessment-title">
      <div className="career-test-introduction-heading">
        <h1 id="assessment-title">Career Assessment</h1>
        <p>Before you start, here's what you need to know:</p>
      </div>

      <div className="career-test-introduction-cards">
        {information.map(card => <AssessmentInfoCard key={card.title} {...card} />)}
      </div>

      <AssessmentInstructions />

      {children}
    </section>
  )
}
