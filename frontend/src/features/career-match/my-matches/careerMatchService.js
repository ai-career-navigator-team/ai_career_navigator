import { DEMO_CAREERS } from './mockCareerData'

export const careerMatchService = {
  async listMatches({ profile } = {}) {
    return {
      matches: DEMO_CAREERS,
      source: 'demonstration',
      careerTestCompleted: false,
      skillsAvailable: false,
      profileComplete: Boolean(profile?.currentStatus && profile?.careerGoal)
    }
  },

  async recalculateMatches() {
    throw new Error(
      'Career Match backend is unavailable. Real matches cannot be recalculated yet.'
    )
  }
}
