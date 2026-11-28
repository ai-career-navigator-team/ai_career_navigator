import { getSkillCategory } from './skillDefinitions.js'

const suggestions = [
  { name: 'JavaScript', category: 'technical' },
  { name: 'Python', category: 'technical' },
  { name: 'SQL', category: 'technical' },
  { name: 'Active listening', category: 'soft' },
  { name: 'Public speaking', category: 'soft' },
  { name: 'Spreadsheets', category: 'digital' },
  { name: 'Digital collaboration', category: 'digital' },
  { name: 'English', category: 'language' },
  { name: 'Spanish', category: 'language' },
  { name: 'Project management', category: 'management' },
  { name: 'Team leadership', category: 'management' },
  { name: 'Graphic design', category: 'creative' },
  { name: 'Copywriting', category: 'creative' },
]

export function findSkillSuggestions(query) {
  const terms = query.trim().toLowerCase().split(/\s+/)

  return suggestions.filter(({ name, category }) => {
    const text = `${name} ${getSkillCategory(category)?.label ?? ''}`.toLowerCase()
    return terms.every(term => text.includes(term))
  }).slice(0, 4)
}
