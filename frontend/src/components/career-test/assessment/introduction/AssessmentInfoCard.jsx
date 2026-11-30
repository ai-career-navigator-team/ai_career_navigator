export default function AssessmentInfoCard({ icon: Icon, title, description }) {
  return (
    <div className="career-test-introduction-card">
      <Icon aria-hidden="true" />
      <h2>{title}</h2>
      <p>{description}</p>
    </div>
  )
}
