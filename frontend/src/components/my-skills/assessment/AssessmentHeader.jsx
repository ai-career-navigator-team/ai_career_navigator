import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function AssessmentHeader({ title, description, backTo, backLabel, onBack, headingRef }) {
  return (
    <div className="skill-profile__intro">
      <Link className="skill-profile__back" to={backTo} onClick={onBack}>
        <ArrowLeft size={17} aria-hidden="true" />
        {backLabel}
      </Link>
      <h1 ref={headingRef} tabIndex={headingRef ? -1 : undefined}>{title}</h1>
      <p>{description}</p>
    </div>
  )
}
