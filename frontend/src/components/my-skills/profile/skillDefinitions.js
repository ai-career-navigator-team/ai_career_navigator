import { Code2, Ellipsis, Languages, Monitor, Palette, Users, Workflow } from 'lucide-react'

export const SKILL_CATEGORIES = Object.freeze([
  { id: 'technical', label: 'Technical Skills', icon: Code2, description: 'Specialized methods, tools, and technical knowledge.' },
  { id: 'soft', label: 'Soft Skills', icon: Users, description: 'Communication, collaboration, and interpersonal abilities.' },
  { id: 'digital', label: 'Digital Skills', icon: Monitor, description: 'Using digital tools, platforms, and information.' },
  { id: 'language', label: 'Language Skills', icon: Languages, description: 'Speaking, listening, reading, and writing in a language.' },
  { id: 'management', label: 'Management Skills', icon: Workflow, description: 'Planning work, leading teams, and coordinating resources.' },
  { id: 'creative', label: 'Creative Skills', icon: Palette, description: 'Developing original ideas and producing creative work.' },
  { id: 'other', label: 'Other', icon: Ellipsis, description: 'Skills that do not fit another category.' },
])

export const SKILL_PROFICIENCY_LEVELS = Object.freeze([
  { rank: 1, label: 'Beginner', description: 'Basic knowledge and limited practical experience.' },
  { rank: 2, label: 'Elementary', description: 'Can perform simple tasks with guidance.' },
  { rank: 3, label: 'Intermediate', description: 'Can perform common tasks independently.' },
  { rank: 4, label: 'Advanced', description: 'Can handle complex tasks independently.' },
  { rank: 5, label: 'Expert', description: 'Deep expertise and ability to guide others.' },
])

export function getSkillCategory(value) {
  const key = typeof value === 'string' ? value.trim() : ''
  // Accept the display labels stored by earlier versions of the form.
  return SKILL_CATEGORIES.find(category => category.id === key || category.label === key) ?? null
}

export function getProficiencyDefinition(value) {
  const label = typeof value === 'string' ? value.trim() : ''
  return SKILL_PROFICIENCY_LEVELS.find(level => level.label === label) ?? null
}
