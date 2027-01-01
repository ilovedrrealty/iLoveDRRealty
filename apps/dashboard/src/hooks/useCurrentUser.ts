import { useState, useEffect, useRef } from 'react'
import type { UserInfo } from '../lib/auth'
import { getMe } from '../api/auth'
import { authoritativeAccountSnapshot } from '../lib/accountOnboarding'

interface UseCurrentUserResult {
  data: UserInfo | null
  loading: boolean
  error: Error | null
  updateUser: (updates: Partial<UserInfo>) => void
}

export function useCurrentUser(refreshKey = ''): UseCurrentUserResult {
  const [data, setData] = useState<UserInfo | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<Error | null>(null)
  const current = useRef<UserInfo | null>(null)
  const revision = useRef(0)

  useEffect(() => {
    let mounted = true
    const request = ++revision.current
    const active = () => mounted && revision.current === request
    const controller = new AbortController()
    getMe(controller.signal)
      .then(user => {
        if (!active()) return
        const snapshot = authoritativeAccountSnapshot(user)
        current.current = snapshot; setData(snapshot); setError(null)
      })
      .catch(err => {
        if (!active()) return
        const status = (err as { response?: { status?: number } })?.response?.status
        if (current.current && status !== 401 && status !== 403) {
          // A transient route refresh must not invent a logout or retain stale onboarding approval hints.
          const unavailable = authoritativeAccountSnapshot({ ...current.current, account_onboarding: null })
          current.current = unavailable; setData(unavailable); setError(null)
        } else {
          current.current = null; setData(null)
          setError(err instanceof Error ? err : new Error('Failed to load user'))
        }
      })
      .finally(() => { if (active()) setLoading(false) })
    return () => { mounted = false; controller.abort() }
  }, [refreshKey])

  function updateUser(updates: Partial<UserInfo>) {
    // A confirmed local update is newer than every route read already in flight.
    revision.current++
    setData(prev => {
      const next = prev ? { ...prev, ...updates } : prev
      current.current = next
      return next
    })
  }

  return { data, loading, error, updateUser }
}
