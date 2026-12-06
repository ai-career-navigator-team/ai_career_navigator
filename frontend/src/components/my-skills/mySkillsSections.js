import { ArrowRightLeft, Compass, GraduationCap, UserRound } from 'lucide-react'

export const skillProfilePath = '/my-skills/profile'
export const skillComparisonTypesPath = '/my-skills/comparison/compare'
export const skillComparisonSelectionPath = `${skillComparisonTypesPath}/select`
export const skillAssessmentSegment = 'assessment'
export const assessmentSetupSegment = 'setup'
export const assessmentInstructionsSegment = 'instructions'
export const assessmentSessionSegment = 'session'
export const assessmentPreviewSegment = 'session-preview'
export const assessmentResultsSegment = 'results'
export const assessmentHistorySegment = 'history'
export const assessmentRetakeSegment = 'retake'
export const skillAssessmentPath = `${skillProfilePath}/${skillAssessmentSegment}`

export function assessmentRetakePath(sessionId, preview, segment = assessmentRetakeSegment, previous = false) {
  const params = new URLSearchParams({ retake: sessionId })
  if (preview) params.set('preview', '1')
  if (previous) params.set('settings', 'previous')
  return `${skillAssessmentPath}/${segment}?${params}`
}

export function assessmentResultsPath(sessionId, preview) {
  const params = new URLSearchParams({ session: sessionId })
  if (preview) params.set('preview', '1')
  return `${skillAssessmentPath}/${assessmentResultsSegment}?${params}`
}

// Set each illustration to its original asset import when the files arrive.
export const mySkillsSections = [
  {
    path: skillProfilePath,
    title: 'My Skill Profile',
    description: 'Manage and assess your skills.',
    icon: UserRound,
    illustration: null,
  },
  {
    path: '/my-skills/comparison',
    title: 'Skill Comparison',
    description: 'Compare skills and identify gaps.',
    icon: ArrowRightLeft,
    illustration: null,
  },
  {
    path: '/my-skills/development',
    title: 'Skill Development',
    description: 'Build your AI learning journey.',
    icon: GraduationCap,
    illustration: null,
  },
  {
    path: '/my-skills/explore',
    title: 'Explore Skills',
    description: 'Discover skills, resources and opportunities.',
    icon: Compass,
    illustration: null,
  },
]
