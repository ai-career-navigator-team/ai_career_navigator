import { ArrowRight, Bookmark, BookOpen, Code, GraduationCap, Layers, Route, Award } from 'lucide-react'
import { Link } from 'react-router-dom'
import LearningHubNavigation from './LearningHubNavigation'
import mascot from './mascot.webp'
import './learning-hub.css'

const sections = [
  { title: 'Explore Learning', description: 'Discover courses, workshops, books, and labs.', icon: GraduationCap, slug: 'explore' },
  { title: 'My Learning', description: 'Resume your studies and track your progress.', icon: Layers, slug: 'my-learning' },
  { title: 'Learning Paths', description: 'Follow a study plan for your next career goal.', icon: Route, slug: 'paths' },
  { title: 'Practice Projects', description: 'Build hands-on projects for your portfolio.', icon: Code, slug: 'projects' },
  { title: 'Saved Resources', description: 'Find the courses and materials you saved.', icon: Bookmark, slug: 'saved' },
  { title: 'Certificates', description: 'View and organize your earned certificates.', icon: Award, slug: 'certificates' },
]
const myBookPath = '/learning-hub/my-book'

export default function LearningHubHome() {
  return (
    <div className="learning-hub">
      <main>
        <section className="learning-hub-hero" aria-labelledby="learning-hub-title">
          <LearningHubNavigation />
          <div className="learning-hub-hero-inner">
            <div className="learning-hub-hero-copy">
              <h1 id="learning-hub-title">Learning Hub</h1>
              <p>Find courses, build skills, and keep your notes in one place.</p>
              <div className="learning-hub-actions">
                <Link className="learning-hub-primary" to="/learning-hub/explore">Explore Learning</Link>
                <Link className="learning-hub-outline" to={myBookPath}>Open My Book</Link>
              </div>
            </div>
            <img src={mascot} alt="" width="1000" height="708" />
          </div>
        </section>

        <section className="learning-hub-content" aria-labelledby="learning-hub-space">
          <h2 id="learning-hub-space">Your learning space</h2>
          <div className="learning-hub-grid">
            {sections.map((section) => {
              const Icon = section.icon
              return (
                <Link className="learning-hub-card" key={section.slug} to={`/learning-hub/${section.slug}`}>
                  <span className="learning-hub-icon"><Icon size={29} aria-hidden="true" /></span>
                  <span><strong>{section.title}</strong><span>{section.description}</span></span>
                  <ArrowRight size={20} aria-hidden="true" />
                </Link>
              )
            })}
          </div>

          <section className="learning-hub-book" id="learning-hub-book" aria-labelledby="learning-hub-book-title">
            <span className="learning-hub-icon"><BookOpen size={32} aria-hidden="true" /></span>
            <div>
              <h2 id="learning-hub-book-title">My Book</h2>
              <p>Your notebooks and quick notes.</p>
            </div>
            <div className="learning-hub-actions">
              <Link className="learning-hub-blue" to={myBookPath}>Open notebooks</Link>
              <Link className="learning-hub-purple" to={myBookPath + '?quick-note=1'}>+ Quick Note</Link>
            </div>
          </section>
        </section>
      </main>

    </div>
  )
}
