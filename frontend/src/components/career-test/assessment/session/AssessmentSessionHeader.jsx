export default function AssessmentSessionHeader({ deleteAction }) {
  return (
    <header className="career-test-session-heading">
      <h1 id="assessment-session-title">Career Assessment</h1>
      {deleteAction}
    </header>
  )
}
