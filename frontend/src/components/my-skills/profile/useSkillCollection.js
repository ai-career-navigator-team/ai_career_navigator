import { useEffect, useRef, useState } from 'react'
import { skillRepository } from '../../../services/skillRepository.js'
import { createSelfReportedSkill } from './skillModel.js'

const loading = { skills: null, error: null }

export default function useSkillCollection(scope) {
  const [snapshot, setSnapshot] = useState(loading)
  const [attempt, setAttempt] = useState(0)
  const refresh = useRef(null)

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

    const unsubscribe = skillRepository.subscribe(scope, load)
    refresh.current = load
    window.addEventListener('focus', load)
    load()
    return () => {
      active = false
      refresh.current = null
      unsubscribe()
      window.removeEventListener('focus', load)
    }
  }, [scope, attempt])

  function retry() {
    setSnapshot(loading)
    setAttempt(current => current + 1)
  }

  async function save(fields, originalSkill) {
    if (originalSkill) await skillRepository.update(scope, originalSkill.id, originalSkill.revision, fields)
    else await skillRepository.create(scope, createSelfReportedSkill(fields))
    await refresh.current?.()
  }

  async function remove(skill) {
    await skillRepository.remove(scope, skill.id, skill.revision)
    await refresh.current?.()
  }

  return { ...snapshot, retry, save, remove }
}
