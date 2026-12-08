import { useMemo } from 'react'
import { Link, useParams } from 'react-router-dom'
import { createCareerGuidancePreview } from '../../../services/careerGuidance/careerGuidancePreviewAdapter'
import { CareerGuidanceRequest } from './CareerGuidance'

export default function CareerGuidancePreview() {
  const { scenario = 'overview' } = useParams()
  const preview = useMemo(() => createCareerGuidancePreview(scenario), [scenario])
  if (!preview) {
    return <p>Guidance preview unavailable. <Link to="/career-test/guidance-preview/overview">Open the guidance overview preview</Link></p>
  }
  return <CareerGuidanceRequest key={scenario} {...preview} demonstration />
}
