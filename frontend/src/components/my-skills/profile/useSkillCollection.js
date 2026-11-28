import { useEffect, useState } from 'react'
import { skillRepository } from '../../../services/skillRepository.js'
import { createSelfReportedSkill } from './skillModel.js'

const loading = { skills: null, error: null }

export default function useSkillCollection(scope, { observeChanges = false } = {}) {
  const [snapshot, setSnapshot] = useState(loading)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let active = true
    let latestRequest = 0

    async function load() {
      const request = ++latestRequest
      try {
        const skills = await skillRepository.list(scope)
        if (active && request === latestRequest) setSnapshot({ skills, error: null })
      } catch (error) {
        if (active && request === latestRequest) setSnapshot({ skills: null, error })
      }
    }

    const unsubscribe = observeChanges ? skillRepository.subscribe(scope, load) : null
    if (observeChanges) window.addEventListener('focus', load)
    load()
    return () => {
      active = false
      unsubscribe?.()
      if (observeChanges) window.removeEventListener('focus', load)
    }
  }, [scope, attempt, observeChanges])

  function retry() {
    setSnapshot(loading)
    setAttempt(current => current + 1)
  }

  async function save(fields, originalSkill) {
    const saved = originalSkill
      ? await skillRepository.update(scope, originalSkill.id, originalSkill.revision, fields)
      : await skillRepository.create(scope, createSelfReportedSkill(fields))
    setSnapshot(current => ({
      ...current,
      skills: originalSkill
        ? current.skills.map(skill => skill.id === saved.id ? saved : skill)
        : [...current.skills, saved],
    }))
  }

  async function remove(skill) {
    await skillRepository.remove(scope, skill.id, skill.revision)
    setSnapshot(current => ({ ...current, skills: current.skills.filter(entry => entry.id !== skill.id) }))
  }

  return { ...snapshot, retry, save, remove }
}
