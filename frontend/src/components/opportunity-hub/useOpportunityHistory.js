import { useMemo } from 'react'
import { useUser } from '../../context/UserContext'
import { createAnalysisHistory } from '../../services/opportunity-analyzer/history.js'
import { getDefaultAnalysisProvider, getProviderCapabilities } from '../../services/opportunity-analyzer/provider.js'
import { isCVWorkspaceActive } from '../../services/cvWorkspace'

export function useOpportunityHistory() {
  const { cvWorkspace: scope } = useUser()
  return useMemo(() => {
    const provider = getDefaultAnalysisProvider()
    const capabilities = getProviderCapabilities(provider)
    let store = null
    try {
      if (scope && isCVWorkspaceActive(scope)) {
        const storage = {
          getItem(key) { if (!isCVWorkspaceActive(scope)) throw new Error('Workspace unavailable'); return window.localStorage.getItem(key) },
          setItem(key, value) { if (!isCVWorkspaceActive(scope)) throw new Error('Workspace unavailable'); window.localStorage.setItem(key, value) },
          removeItem(key) { if (!isCVWorkspaceActive(scope)) throw new Error('Workspace unavailable'); window.localStorage.removeItem(key) }
        }
        store = createAnalysisHistory(storage, scope, provider, capabilities)
      }
    } catch { store = null }
    return { scope, provider, capabilities, store }
  }, [scope])
}
