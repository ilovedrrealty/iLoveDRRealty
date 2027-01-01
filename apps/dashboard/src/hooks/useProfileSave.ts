import { useEffect, useRef, useState } from 'react'
import { getMe, updateProfile } from '../api/auth'
import type { UserInfo } from '../lib/auth'
import { authoritativeAccountSnapshot } from '../lib/accountOnboarding'
import { confirmProfileIntent, ProfileSaveError, submitProfileIntent, type ProfileIntent, type ProfileSaveCode } from '../lib/profileUpdates'

export function useProfileSave(user: UserInfo, onUserUpdate?: (updates: Partial<UserInfo>) => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<ProfileSaveCode | null>(null)
  const [pending, setPending] = useState(false)
  const identity = useRef(user.id), mounted = useRef(true), serial = useRef(0), locked = useRef(false)
  identity.current = user.id
  const update = useRef(onUserUpdate); update.current = onUserUpdate
  const saved = useRef<{ intent: ProfileIntent; done: (confirmed: UserInfo) => void } | null>(null)
  const controller = useRef<AbortController | null>(null)
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; serial.current++; controller.current?.abort() }
  }, [])
  useEffect(() => {
    serial.current++; controller.current?.abort(); saved.current = null; locked.current = false
    setPending(false); setError(null); setBusy(false)
  }, [user.id])
  async function execute(initial: boolean) {
    const request = saved.current
    if (!request || locked.current || request.intent.userId !== identity.current) return
    const number = ++serial.current, actor = identity.current
    const active = () => mounted.current && serial.current === number && identity.current === actor
    controller.current?.abort(); const read = new AbortController(); controller.current = read
    locked.current = true; setBusy(true); setError(null)
    try {
      const confirmed = initial
        ? await submitProfileIntent(request.intent, { put: updateProfile, read: getMe }, read.signal, effective => {
          if (!active()) return false
          request.intent = effective; return true
        })
        : await confirmProfileIntent(request.intent, getMe, read.signal)
      if (!active()) return
      saved.current = null; setPending(false)
      update.current?.(authoritativeAccountSnapshot(confirmed))
      request.done(confirmed)
    } catch (cause) {
      if (!active()) return
      const code = cause instanceof ProfileSaveError ? cause.code : 'readback'
      setError(code)
      if (cause instanceof ProfileSaveError && !cause.confirmationOnly) { saved.current = null; setPending(false) }
    } finally {
      if (active()) { locked.current = false; setBusy(false) }
    }
  }
  function save(intent: ProfileIntent, done: (confirmed: UserInfo) => void) {
    if (saved.current || locked.current || intent.userId !== identity.current) return
    saved.current = { intent, done }; setPending(true)
    void execute(true)
  }
  return { save, confirm: () => void execute(false), busy, error, pending, blocked: busy || pending }
}
