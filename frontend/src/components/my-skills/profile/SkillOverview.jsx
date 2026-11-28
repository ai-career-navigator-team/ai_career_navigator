import { Award, ClipboardCheck, Layers } from 'lucide-react'

export default function SkillOverview({ total, assessed, advanced }) {
  const metrics = [
    { label: 'Total Skills', value: total, icon: Layers },
    { label: 'Assessed Skills', value: assessed, icon: ClipboardCheck },
    { label: 'Advanced Skills', value: advanced, icon: Award },
  ]

  return (
    <section className="skill-profile__panel" aria-labelledby="skill-overview-title">
      <h2 id="skill-overview-title">Skill Overview</h2>
      <dl className="skill-profile__metrics">
        {metrics.map(({ label, value, icon: Icon }) => (
          <div key={label} className="skill-profile__metric">
            <dt>
              <span className="skill-profile__icon" aria-hidden="true">
                <Icon size={20} />
              </span>
              {label}
            </dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
