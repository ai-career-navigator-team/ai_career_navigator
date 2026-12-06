import { EVALUATION_VERSION, getSubmissionMetrics, PREVIEW_EVALUATION_PROVIDER } from './assessmentEvaluation.js'

export function createPreviewEvaluationProvider(status, previousScore = 78) {
  const retakeScore = {
    higher: Math.min(100, previousScore + 12),
    lower: Math.max(0, previousScore - 12),
    unchanged: previousScore,
    'non-comparable': 84,
  }[status]
  return {
    ...PREVIEW_EVALUATION_PROVIDER,
    async evaluate(snapshot) {
      if (retakeScore === undefined && !['completed', 'invalid'].includes(status)) return { status }
      const classifications = snapshot.answers
        .filter(answer => ['single-choice', 'multiple-choice'].includes(answer.kind))
        .map((answer, index) => ({ questionId: answer.questionId, outcome: index % 2 ? 'partiallyCorrect' : 'correct' }))
      return {
        status: 'completed',
        result: {
          schemaVersion: EVALUATION_VERSION,
          id: `${snapshot.id}:project-planning-fixture`,
          submissionId: snapshot.id, sessionId: snapshot.sessionId, scope: snapshot.scope, skillId: snapshot.skillId,
          providerId: PREVIEW_EVALUATION_PROVIDER.id, providerVersion: PREVIEW_EVALUATION_PROVIDER.version,
          questionSourceVersion: snapshot.sourceVersion, status: 'completed',
          overallScore: status === 'invalid' ? 101 : retakeScore ?? 78,
          comparisonKey: status === 'non-comparable' ? 'project-planning-alternate-v1' : 'project-planning-fixture-v1',
          assessedProficiency: 'Intermediate',
          evaluatedAt: snapshot.submittedAt,
          metrics: { ...getSubmissionMetrics(snapshot), classifications },
          answerFeedback: classifications.map(({ questionId, outcome }) => ({
            questionId,
            explanation: outcome === 'correct'
              ? 'In this fixture, the evaluator recognizes that the response addresses the planning objective.'
              : 'In this fixture, the evaluator expects the response to account for dependencies, availability, and approval lead times.',
            mistakes: outcome === 'partiallyCorrect'
              ? ['The illustrative response does not account for every scheduling constraint.'] : [],
          })),
          dimensions: [
            { id: 'planning', label: 'Milestone Planning', score: 86 },
            { id: 'dependencies', label: 'Dependency Analysis', score: 74 },
            { id: 'communication', label: 'Stakeholder Communication', score: 72 },
            { id: 'contingencies', label: 'Contingency Planning', score: null },
          ],
          strengths: ['Breaks a project into milestones and identifies key review dates.', 'Recognizes dependencies that affect the delivery schedule.'],
          improvements: ['Identify who owns each milestone and how much schedule buffer is available.', 'Make the escalation plan explicit when deadlines change.'],
          feedback: {
            status: 'available', origin: 'provider',
            summary: 'This example shows how a project planning evaluation could summarize practical planning skills.',
            observations: ['Milestones and review points are a useful starting point for a delivery plan.'],
            suggestions: ['Add a fallback owner and a decision deadline to each critical dependency.'],
          },
          recommendations: [
            { kind: 'exercise', title: 'Map critical dependencies', description: 'Take a four-week schedule and trace the dependencies that could delay a milestone.' },
            { kind: 'project', title: 'Practice a schedule change', description: 'Draft a revised rollout plan and explain which teams need to approve it.', destination: 'skill-development' },
            { kind: 'learning-resource', title: 'Review milestone planning', description: 'Look for learning material on critical paths and schedule buffers.', destination: 'learning-hub' },
          ],
        },
      }
    },
  }
}
