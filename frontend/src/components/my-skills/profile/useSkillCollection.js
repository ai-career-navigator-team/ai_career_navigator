import { useSession } from '../../../session/session'
import useDemoResource from '../../career-demo/useDemoResource'
import { SKILL_PROFICIENCY_LEVELS } from './skillDefinitions.js'

const label = level => SKILL_PROFICIENCY_LEVELS.find(item => item.rank === level)?.label ?? ''
function toSkill(item) {
  return { id: String(item.id), name: item.name, category: item.category, description: item.notes ?? '',
    proficiency: label(item.self_assessment?.level),
    assessment: item.practical_assessment ? { status: 'completed', proficiency: label(item.practical_assessment.level) } : null,
    revision: item.updated_at }
}

export default function useSkillCollection() {
  const { request } = useSession()
  const resource = useDemoResource('/api/skills')
  async function save(fields, original) {
    const level = SKILL_PROFICIENCY_LEVELS.find(item => item.label === fields.proficiency)?.rank ?? null
    await request('/api/skills' + (original ? '/' + original.id : ''), {
      method: original ? 'PATCH' : 'POST',
      body: { name: fields.name, category: fields.category, self_assessed_level: level, notes: fields.description || null }
    })
    resource.reload()
  }
  async function remove(skill) {
    await request('/api/skills/' + skill.id, { method: 'DELETE' })
    resource.reload()
  }
  return { skills: resource.data?.skills.map(toSkill) ?? null, error: resource.error, retry: resource.reload, save, remove }
}
