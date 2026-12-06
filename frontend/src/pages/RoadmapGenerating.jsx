import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  Sparkles,
  AlertCircle,
  RefreshCw,
  CheckCircle
} from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import CareerRoadmapHeader from '../components/career-roadmap/CareerRoadmapHeader'
import { generateRoadmap } from '../services/roadmapGenerationService.js'
import { getRoadmapErrorPresentation } from '../features/career-roadmap/models/roadmapErrors.js'
import mascot from '../assets/mascot.webp'
import '../styles/roadmap-generating.css'

function RoadmapGenerating() {
  const { state } = useLocation()

  const roadmapType = state?.roadmapType
  const form = state?.form
  const hasSetup = Boolean(roadmapType && form)

  const [status, setStatus] = useState(
    hasSetup ? 'loading' : 'preview'
  )
  const [error, setError] = useState(null)
  const [roadmap, setRoadmap] = useState(null)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!hasSetup) return

    const controller = new AbortController()
    let active = true

    const timer = setTimeout(async () => {
      try {
        const result = await generateRoadmap(
          roadmapType,
          form,
          { signal: controller.signal }
        )

        if (!active) return

        setRoadmap(result)
        setStatus('success')

      } catch (error) {
        if (!active) return

        setError(error)
        setStatus('error')
      }
    }, 0)

    return () => {
      active = false
      clearTimeout(timer)
      controller.abort()
    }
  }, [hasSetup, roadmapType, form, attempt])

  function retryGeneration() {
    setError(null)
    setRoadmap(null)
    setStatus('loading')
    setAttempt(previous => previous + 1)
  }

  const isLoading = status === 'loading' || status === 'preview'
  const errorPresentation = getRoadmapErrorPresentation(error)

  return (
    <div className="roadmap-generating-page">
      <CareerRoadmapHeader />

      <main className="roadmap-generating-main">
        <section className="roadmap-generating-card">

          <div className="roadmap-generating-label">
            <Sparkles size={16} />
            AI ROADMAP GENERATOR
          </div>

          <div className="roadmap-generating-artwork">
            <div className="roadmap-generating-orbit orbit-one" />
            <div className="roadmap-generating-orbit orbit-two" />

            <img
              src={mascot}
              alt=""
              className="roadmap-generating-mascot"
              style={{
                animationPlayState: isLoading ? 'running' : 'paused'
              }}
            />
          </div>

          {isLoading && (
            <>
              <h1>Creating your personalized roadmap...</h1>

              <p className="roadmap-generating-description">
                Your future starts with a plan.
                We are preparing a learning journey tailored to
                your goals, skills and ambitions.
              </p>

              <div
                className="roadmap-generating-progress"
                role="progressbar"
                aria-label="Roadmap generation"
              >
                <span />
              </div>

              <p className="roadmap-generating-status" role="status">
                {status === 'preview'
                  ? 'Design preview — no AI request is running.'
                  : 'Preparing your personalized roadmap...'}
              </p>

              <div className="roadmap-generating-details">
                <span>Understanding your career goals</span>
                <span>Identifying relevant skills</span>
                <span>Building your learning journey</span>
              </div>
            </>
          )}

          {status === 'error' && (
            <div className="roadmap-generation-error" role="alert">
              <AlertCircle size={36} aria-hidden="true" />

              <h1>{errorPresentation.title}</h1>

              <p className="roadmap-generating-description">
                {errorPresentation.description}
              </p>

              {errorPresentation.retryable && (
                <div className="roadmap-generating-details">
                  <button
                    type="button"
                    className="roadmap-generating-cancel"
                    onClick={retryGeneration}
                  >
                    <RefreshCw size={17} />
                    Try Again
                  </button>
                </div>
              )}
            </div>
          )}

          {status === 'success' && (
            <div role="status">
              <CheckCircle size={32} />
              <h1>Your roadmap is ready!</h1>

              <p className="roadmap-generating-description">
                {roadmap?.title}
              </p>

              <Link
                to="/roadmap/generated"
                state={{ roadmap, roadmapType, form }}
                replace
                className="roadmap-generating-view"
              >
                View My Roadmap
              </Link>
            </div>
          )}

          <Link
            to={hasSetup
              ? `/roadmap/generator/${roadmapType}`
              : '/roadmap/generator'}
            state={hasSetup ? { roadmapType, form } : null}
            replace
            className="roadmap-generating-cancel"
          >
            <ArrowLeft size={17} />
            {status === 'loading'
              ? 'Cancel Generation'
              : hasSetup
                ? 'Edit Setup'
                : 'Back to Generator'}
          </Link>

        </section>
      </main>
    </div>
  )
}

export default RoadmapGenerating
