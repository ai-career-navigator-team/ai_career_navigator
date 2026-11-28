import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowLeft, ChevronRight, ScanText } from 'lucide-react'
import AnalysisCategories from './AnalysisCategories'
import AnalysisSettings from './input/AnalysisSettings'
import CVSourcePicker from './input/CVSourcePicker'
import { getAnalysisReadiness } from './utils/analysisReadiness'
import { validateAnalysisSettings } from './utils/analysisSettingsValidation'
import '../../../styles/analyze-cv.css'

export default function AnalyzeCV({ savedCVId, onBack, onHome, onCreate }) {
  const heading = useRef(null)
  const [documentStatus, setDocumentStatus] = useState(savedCVId ? 'pending' : 'missing')
  const [settings, setSettings] = useState({
    jobTitle: '', industry: '', specialization: '', customIndustry: '',
    customSpecialization: '', careerLevel: '', targetMarket: ''
  })

  const settingsErrors = validateAnalysisSettings(settings)
  const readiness = getAnalysisReadiness(documentStatus, settingsErrors)

  useEffect(() => {
    window.scrollTo(0, 0)
    heading.current?.focus({ preventScroll: true })
  }, [])

  return (
    <section className="analyze-cv" aria-labelledby="analyze-cv-title">
      <header className="analyze-cv-header">
        <nav className="create-cv-breadcrumb" aria-label="Breadcrumb">
          <Link to="/" className="create-cv-breadcrumb-button">Home</Link>
          <ChevronRight size={14} aria-hidden="true" />
          <button type="button" className="create-cv-breadcrumb-button" onClick={onHome}>CV Builder</button>
          <ChevronRight size={14} aria-hidden="true" />
          <span aria-current="page">Analyze CV</span>
        </nav>
        <div>
          <h1 id="analyze-cv-title" ref={heading} tabIndex={-1}>Analyze CV</h1>
          <p>Discover your CV's strengths and unlock its full potential.</p>
        </div>
      </header>

      <CVSourcePicker savedCVId={savedCVId} onCreate={onCreate} onStatusChange={setDocumentStatus} />
      <AnalysisSettings settings={settings} errors={settingsErrors} onChange={patch => setSettings(previous => ({ ...previous, ...patch }))} />
      <AnalysisCategories />

      <footer className="analyze-cv-actions" data-analysis-readiness={readiness}>
        <button type="button" className="analyze-cv-button" onClick={onBack}>
          <ArrowLeft size={18} aria-hidden="true" /> Back to CV Builder
        </button>
        <button type="button" className="analyze-cv-button analyze-cv-primary" disabled>
          <ScanText size={18} aria-hidden="true" /> Analyze My CV
        </button>
      </footer>
    </section>
  )
}
