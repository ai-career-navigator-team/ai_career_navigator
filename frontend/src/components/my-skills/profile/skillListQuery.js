import { getEffectiveProficiencyRank, getSkillProficiency, isSkillAssessed, skillNameKey } from './skillModel.js'
import { getSkillCategory } from './skillDefinitions.js'

export const DEFAULT_SKILL_QUERY = Object.freeze({
  search: '', category: '', proficiency: '', assessment: '', sort: '',
})

const nameCollator = new Intl.Collator(undefined, { sensitivity: 'base' })

function compareProficiency(left, right, direction) {
  const leftRank = getEffectiveProficiencyRank(left)
  const rightRank = getEffectiveProficiencyRank(right)

  // Skills without a level stay at the end in either order.
  if (!leftRank || !rightRank) return rightRank - leftRank
  return (leftRank - rightRank) * direction
}

const sorters = {
  'name-asc': (left, right) => nameCollator.compare(skillNameKey(left.name), skillNameKey(right.name)),
  'name-desc': (left, right) => nameCollator.compare(skillNameKey(right.name), skillNameKey(left.name)),
  'proficiency-desc': (left, right) => compareProficiency(left, right, -1),
  'proficiency-asc': (left, right) => compareProficiency(left, right, 1),
}

export function selectVisibleSkills(skills, { search, category, proficiency, assessment, sort } = DEFAULT_SKILL_QUERY) {
  const searchKey = skillNameKey(search)
  const categoryId = getSkillCategory(category)?.id
  const matches = skills.filter(skill => (
    (!searchKey || skillNameKey(skill.name).includes(searchKey)) &&
    (!category || (categoryId && getSkillCategory(skill.category)?.id === categoryId)) &&
    (!proficiency || getSkillProficiency(skill).level === proficiency) &&
    (!assessment || isSkillAssessed(skill) === (assessment === 'assessed'))
  ))
  const compare = sorters[sort]
  return compare ? matches.sort(compare) : matches
}
