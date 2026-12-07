import { ArrowLeft, ClipboardCheck, Columns2, History, Lightbulb, Sparkles } from 'lucide-react'
import '../../styles/optimize-cv.css'

const features = [
  [Sparkles, 'AI CV Optimization', 'Find ways to make your CV clearer, more focused, and easier to read.'],
  [Lightbulb, 'Personalized Suggestions', 'Get recommendations that reflect your experience and preferences.'],
  [Columns2, 'Before & After Comparison', 'Compare suggested edits with your original CV.'],
  [ClipboardCheck, 'Review & Apply Changes', 'Choose which edits to keep before saving your optimized CV.']
]

const steps = [
  'Select your CV',
  'Configure optimization preferences',
  'Review optimization suggestions',
  'Save your optimized CV'
]

export default function OptimizeCV({ selectedCV, onBack, onStart }) {
  return (
    <section className="optimize-cv" aria-labelledby="optimize-cv-title">
      <button type="button" className="cv-builder-back-button optimize-cv-back" onClick={onBack}>
        <ArrowLeft size={18} aria-hidden="true" /> Back
      </button>

      <header className="optimize-cv-hero">
        <div className="optimize-cv-icon"><Sparkles size={28} aria-hidden="true" /></div>
        <h1 id="optimize-cv-title">Optimize CV</h1>
        <p>Improve your CV with personalized recommendations and professional optimization.</p>
        {selectedCV && <p>Selected CV <strong dir="auto">{selectedCV.title || 'Untitled CV'}</strong></p>}
        <div className="optimize-cv-actions">
          <button type="button" className="optimize-cv-primary" onClick={onStart}>Start Optimization</button>
          <button type="button" disabled>Optimization History</button>
        </div>
        <p className="optimize-cv-status">Optimization history is coming soon.</p>
      </header>

      <ul className="optimize-cv-features" aria-label="Optimization features">
        {features.map(([Icon, title, description]) => (
          <li key={title}>
            <div className="optimize-cv-icon"><Icon size={22} aria-hidden="true" /></div>
            <h2>{title}</h2>
            <p>{description}</p>
          </li>
        ))}
      </ul>

      <section className="optimize-cv-panel" aria-labelledby="optimize-cv-steps">
        <h2 id="optimize-cv-steps">How It Works</h2>
        <ol className="optimize-cv-steps">
          {steps.map((step, index) => (
            <li key={step}><span aria-hidden="true">{index + 1}</span>{step}</li>
          ))}
        </ol>
      </section>

      <section className="optimize-cv-panel" aria-labelledby="optimize-cv-recent">
        <h2 id="optimize-cv-recent">Recent Optimizations</h2>
        <div className="optimize-cv-empty">
          <History size={26} aria-hidden="true" />
          <h3>No optimizations yet</h3>
          <p>Your saved optimizations will appear here.</p>
        </div>
      </section>
    </section>
  )
}
