import { useRef } from 'react'
import { Outlet, useMatches } from 'react-router-dom'
import AssessmentBreadcrumb from './AssessmentBreadcrumb'

export default function AssessmentLayout() {
  const currentPage = useMatches().at(-1)?.handle?.assessmentBreadcrumb
  const preparedSession = useRef(null)

  return (
    <>
      <AssessmentBreadcrumb currentPage={currentPage} />
      <Outlet context={preparedSession} />
    </>
  )
}
