import { useRef, useState } from 'react'

export function getSkillMutationMessage(error, action) {
  if (!error || error.code === 'duplicate') return null
  if (error.code === 'unavailable') return 'Local skill storage is unavailable. Try again when browser storage is available.'
  if (error.code === 'conflict') {
    return 'This skill changed or was removed in another tab. Close this dialog and reload the profile before trying again.'
  }
  if (action === 'remove') return 'Your skill could not be removed. Try again.'
  if (action === 'edit') return 'Your changes could not be saved. Your input is still here. Try again.'
  return 'Your skill could not be saved. Your input is still here. Try again.'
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
