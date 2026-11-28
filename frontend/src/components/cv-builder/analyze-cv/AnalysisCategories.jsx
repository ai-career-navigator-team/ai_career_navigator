import { ChartNoAxesColumnIncreasing, FileText, KeyRound, LayoutTemplate, ScanText, SpellCheck } from 'lucide-react'

const categories = [
  ['ATS Compatibility', ScanText],
  ['Content Quality', FileText],
  ['Structure & Formatting', LayoutTemplate],
  ['Skills & Keywords', KeyRound],
  ['Professional Impact', ChartNoAxesColumnIncreasing],
  ['Grammar & Language', SpellCheck]
]

export default function AnalysisCategories() {
  return (
    <section className="analyze-cv-section" aria-labelledby="analyze-cv-categories">
      <div>
        <h2 id="analyze-cv-categories">What We Analyze</h2>
        <p>Six evaluation categories to help you build a stronger CV.</p>
      </div>
      <ul className="analyze-cv-category-grid">
        {categories.map(([label, Icon]) => (
          <li key={label} className="analyze-cv-card">
            <span className="analyze-cv-icon"><Icon size={18} aria-hidden="true" /></span>
            {label}
          </li>
        ))}
      </ul>
    </section>
  )
}
