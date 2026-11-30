import { ArrowRightLeft, Compass, GraduationCap, UserRound } from 'lucide-react'

export const skillProfilePath = '/my-skills/profile'
export const skillAssessmentSegment = 'assessment'
export const assessmentSetupSegment = 'setup'
export const skillAssessmentPath = `${skillProfilePath}/${skillAssessmentSegment}`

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
