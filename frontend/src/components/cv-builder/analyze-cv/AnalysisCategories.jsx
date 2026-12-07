import { useLocale } from '../../../lib/locale'
import { ChartNoAxesColumnIncreasing, FileText, KeyRound, LayoutTemplate, ScanText, SpellCheck } from 'lucide-react'

import { cvLabel } from '../cvLabels.js'
import { scoreCategories } from './analysisScoreCatalog'

const icons = [ScanText, FileText, LayoutTemplate, KeyRound, ChartNoAxesColumnIncreasing, SpellCheck]

export default function AnalysisCategories() {
  const { t, locale } = useLocale()
  return (
    <section className="analyze-cv-section" aria-labelledby="analyze-cv-categories">
      <div>
        <h2 id="analyze-cv-categories">{t('What We Analyze', '分析内容')}</h2>
        <p>{t('Six evaluation categories to help you build a stronger CV.', '从六个方面评估简历，帮助你改进内容。')}</p>
      </div>
      <ul className="analyze-cv-category-grid">
        {scoreCategories.map(({ id, label }, index) => {
          const Icon = icons[index]
          return (
            <li key={id} className="analyze-cv-card">
              <span className="analyze-cv-icon"><Icon size={18} aria-hidden="true" /></span>
              {cvLabel(label, locale)}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
