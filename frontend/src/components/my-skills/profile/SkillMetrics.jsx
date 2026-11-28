import { useId } from 'react'

export default function SkillMetrics({ title, metrics }) {
  const titleId = useId()

  return (
    <section className="skill-profile__panel" aria-labelledby={titleId}>
      <h2 id={titleId}>{title}</h2>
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
