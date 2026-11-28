const suggestions = [
  { name: 'JavaScript', category: 'Technical Skills' },
  { name: 'Python', category: 'Technical Skills' },
  { name: 'SQL', category: 'Technical Skills' },
  { name: 'Active listening', category: 'Soft Skills' },
  { name: 'Public speaking', category: 'Soft Skills' },
  { name: 'Spreadsheets', category: 'Digital Skills' },
  { name: 'Digital collaboration', category: 'Digital Skills' },
  { name: 'English', category: 'Language Skills' },
  { name: 'Spanish', category: 'Language Skills' },
  { name: 'Project management', category: 'Management Skills' },
  { name: 'Team leadership', category: 'Management Skills' },
  { name: 'Graphic design', category: 'Creative Skills' },
  { name: 'Copywriting', category: 'Creative Skills' },
]

export function findSkillSuggestions(query) {
  const terms = query.trim().toLowerCase().split(/\s+/)

  return suggestions.filter(({ name, category }) => {
    const text = `${name} ${category}`.toLowerCase()
    return terms.every(term => text.includes(term))
  }).slice(0, 4)
}
