import { Link } from 'react-router-dom'
import mascot from '../assets/dashboard-mascot.gif'
import MySkillsCard from '../components/my-skills/MySkillsCard'
import MySkillsNavigation from '../components/my-skills/MySkillsNavigation'
import { mySkillsSections } from '../components/my-skills/mySkillsSections'
import '../styles/my-skills.css'

export default function MySkills({ section }) {
  return (
    <div className="my-skills">
      <MySkillsNavigation>
        <main className="my-skills__main">
          {section ? (
            <section className="my-skills__section-preview">
              <Link to="/my-skills">Back to My Skills</Link>
              <h1>{section.title}</h1>
              <p>This section is coming soon.</p>
            </section>
          ) : (
            <>
              <section className="my-skills__hero">
                <div>
                  <p className="my-skills__label">My Skills</p>
                  <h1>Develop the skills for your future</h1>
                  <p>Discover your strengths, compare skills, learn at your pace and explore new opportunities.</p>
                </div>
                <img className="my-skills__mascot" src={mascot} alt="" />
              </section>

              <ul className="my-skills__cards" aria-label="My Skills sections">
                {mySkillsSections.map((item) => (
                  <li key={item.path}><MySkillsCard section={item} /></li>
                ))}
              </ul>
            </>
          )}
        </main>
      </MySkillsNavigation>
    </div>
  )
}
