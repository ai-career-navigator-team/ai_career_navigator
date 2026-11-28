import { Check } from 'lucide-react'

const instructions = [
  'There are no right or wrong answers.',
  'Be honest and choose the option that feels most natural to you.',
  'Try to answer all questions for a more accurate result.'
]

export default function AssessmentInstructions() {
  return (
    <div className="career-test-introduction-instructions">
      <h2>A few rules to keep in mind:</h2>
      <ul>
        {instructions.map(instruction => (
          <li key={instruction}>
            <span aria-hidden="true"><Check size={14} /></span>
            {instruction}
          </li>
        ))}
      </ul>
    </div>
  )
}
