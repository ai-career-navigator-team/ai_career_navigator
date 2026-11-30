import { useRef, useState } from 'react'

export function getSkillMutationMessage(error, action, t) {
  if (!error) return null
  if (error.status === 0 || error.status === 503) return t('Skills are temporarily unavailable. Try again.', '技能服务暂不可用，请重试。')
  if (error.status === 404) return t('This skill is no longer available. Reload your profile.', '此技能已不可用，请重新加载档案。')
  if (error.status === 409 && error.message === 'This skill already exists') {
    return t('This skill is already on your list.', '此技能已在列表中。')
  }
  if (error.status === 409) return t('This edit conflicts with saved assessment evidence. Check the skill name and retry.', '此修改与已保存的评估证据冲突，请检查技能名称后重试。')
  if (action === 'remove') return t('Your skill could not be removed. Try again.', '无法移除技能，请重试。')
  return t('Your skill could not be saved. Your input is still here. Try again.', '无法保存技能。输入内容仍在，请重试。')
}

export default function useSkillMutation() {
  const inFlight = useRef(false)
  const [pending, setPending] = useState(false)
  const [error, setError] = useState(null)

  async function perform(operation, onSuccess) {
    if (inFlight.current) return
    inFlight.current = true
    setPending(true)
    setError(null)
    try {
      await operation()
    } catch (failure) {
      setError(failure)
      inFlight.current = false
      setPending(false)
      return
    }
    onSuccess()
  }

  return { pending, error, perform, isPending: () => inFlight.current }
}
