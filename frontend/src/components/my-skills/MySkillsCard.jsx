import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router-dom'

export default function MySkillsCard({ section }) {
  const { path, title, description, icon: Icon, illustration } = section

  return (
    <Link to={path} className="my-skills__card">
      <span className="my-skills__card-icon" aria-hidden="true"><Icon /></span>
      <div className="my-skills__card-copy">
        <h2>{title}</h2>
        <p>{description}</p>
      </div>
      <div className="my-skills__illustration" aria-hidden="true">
        {illustration
          ? <img src={illustration} alt="" />
          : <span className="my-skills__illustration-placeholder" />}
      </div>
      <span className="my-skills__arrow" aria-hidden="true"><ArrowRight /></span>
    </Link>
  )
}
