import { ClipboardCheck, UserRound, Wrench } from 'lucide-react'
import { getProfileReadiness } from './careerMatchUtils'

const READINESS_ICONS = {
  'personal-profile': UserRound,
  'career-test': ClipboardCheck,
  'skills-profile': Wrench
}

function ProfileReadiness({ dataStatus }) {
  const items = getProfileReadiness(dataStatus)

  if (!items.length) return null

  return (
    <section className="my-matches-readiness" aria-labelledby="my-matches-readiness-title">
      <div className="my-matches-readiness__intro">
        <h2 id="my-matches-readiness-title">Profile Readiness</h2>
        <p>See which profile details and integrations are available to Career Match.</p>
      </div>
      <div className="my-matches-readiness__items">
        {items.map(item => {
          const Icon = READINESS_ICONS[item.key]

          return (
            <article className="my-matches-readiness-card" key={item.key}>
              <span className="my-matches-readiness-card__icon" aria-hidden="true">
                <Icon size={18} />
              </span>
              <div className="my-matches-readiness-card__content">
                <div className="my-matches-readiness-card__heading">
                  <h3>{item.title}</h3>
                  <span
                    className={`my-matches-readiness-card__status my-matches-readiness-card__status--${item.status}`}
                  >
                    {item.statusLabel}
                  </span>
                </div>
                <p>{item.description}</p>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

export default ProfileReadiness
