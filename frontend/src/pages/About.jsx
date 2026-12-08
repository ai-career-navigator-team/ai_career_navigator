import { BookOpen, Users, Target, Telescope, Gem, User, ShieldCheck, Layers, Sprout, Zap, Rocket } from 'lucide-react'
import DashboardLayout from '../components/dashboard/DashboardLayout'
import WaveBackground from '../components/WaveBackground'
import '../styles/home.css'
import '../styles/about-page.css'

const sections = [
  { title: 'Our Story', Icon: BookOpen, tone: 'purple', text: 'We are international students at Huazhong University of Science and Technology who created AI Career after facing uncertainty about our own future and entering a competition. We wanted one trusted place to explore possibilities, plan our path and move forward with confidence.' },
  { title: 'Who We Are', Icon: Users, tone: 'blue', text: 'AI Career is an integrated, AI-powered platform that brings career exploration, planning, and professional growth together into one experience.' },
  { title: 'Our Mission', Icon: Target, tone: 'purple', text: 'Our mission is to transform uncertainty into clarity, concerns into actionable plans, and ambitions into meaningful progress.' },
  { title: 'Our Vision', Icon: Telescope, tone: 'blue', text: 'We aim to build a global ecosystem of reliable career knowledge and opportunities that helps people discover paths they didn’t know existed and navigate change with confidence.' },
]
const values = [
  { title: 'Human-Centred Personalisation', Icon: User, tone: 'purple' },
  { title: 'Trust & Safety', Icon: ShieldCheck, tone: 'blue' },
  { title: 'Accessibility to Knowledge', Icon: Layers, tone: 'yellow' },
  { title: 'Diversity & Inclusion', Icon: Users, tone: 'pink' },
  { title: 'Inspiration & Motivation', Icon: Sprout, tone: 'green' },
  { title: 'Engaging Experiences', Icon: Zap, tone: 'blue' },
]
function About() {
  return (
    <DashboardLayout>
      <section className="about-page" aria-labelledby="about-title" lang="en">
        <div className="about-content">
          <header className="about-intro">
            <h1 id="about-title">About <span>Us<svg className="about-rays" viewBox="0 0 36 36" aria-hidden="true"><path d="M5 13L10 3M16 19L27 8M22 29L34 27" /></svg></span></h1>
            <p>The story, purpose, and people behind AI Career.</p>
          </header>
          <div className="about-section-grid">
            {sections.map(({ title, Icon, tone, text }) => (
              <section className={`about-info-card about-tone-${tone}`} key={title}>
                <div className="about-icon"><Icon aria-hidden="true" /></div>
                <div className="about-card-copy"><h2>{title}</h2><p>{text}</p></div>
              </section>
            ))}
          </div>
          <section className="about-values">
            <h2><Gem aria-hidden="true" />Our Core Values</h2>
            <ul className="about-values-grid">
              {values.map(({ title, Icon, tone }) => (
                <li className={`about-value about-tone-${tone}`} key={title}><Icon aria-hidden="true" /><span>{title}</span></li>
              ))}
            </ul>
          </section>
          <div className="about-bottom-grid">
            <section className="about-bottom-section">
              <div className="about-icon about-tone-purple"><Rocket aria-hidden="true" /></div>
              <div><h2>Why AI Career?</h2><p>We believe careers are journeys, not one-time decisions. AI Career brings exploration, planning, skill development and opportunities together, so people can move forward with clarity and confidence.</p></div>
            </section>
            <section className="about-bottom-section">
              <div className="about-icon about-tone-purple"><Users aria-hidden="true" /></div>
              <div><h2>Meet Our Team</h2><ul className="about-founders"><li>Heianza Barros</li><li>Hamidjanova Jeren</li></ul><p>We are international students at Huazhong University of Science and Technology in Wuhan, China, co-founders of AI Career.</p></div>
            </section>
          </div>
        </div>
        <div className="about-waves" aria-hidden="true"><WaveBackground /></div>
      </section>
    </DashboardLayout>
  )
}
export default About
