import { createAnalysisSnapshot } from '../utils/analysisSnapshot'
import { fixtureId, summary, experience } from './mockRecommendations'

export function createSyntheticApplication(workspaceId) {
  const source = {
    id: fixtureId, workspaceId, updatedAt: 'synthetic-revision-1', title: 'Synthetic application CV', status: 'completed',
    data: {
      template: 'modern', basicInformation: { fullName: 'Demo Candidate', summary },
      workExperience: [{ id: 'demo-role', jobTitle: 'Reporting Assistant', description: experience }],
      education: [], sections: { order: ['summary', 'experience'] }, international: { locale: 'en' }
    }
  }
  return { source, snapshot: createAnalysisSnapshot(source) }
}
