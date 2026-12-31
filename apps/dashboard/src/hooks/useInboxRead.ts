import { useEffect, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import { InboxContractError } from '../api/inbox'
import { createNetworkReadLoop, type NetworkReadIntent, type NetworkReadState } from '../lib/networkFreshness'

export const inboxStatus = (error: unknown) => isAxiosError(error) ? error.response?.status ?? 0 : 0
export const inboxAccessLost = (error: unknown) => [401, 403, 404].includes(inboxStatus(error)) || error instanceof InboxContractError
export type InboxRead<T> = NetworkReadState & {
  data: T | null; error: unknown; offlineHint: boolean; automaticPaused: boolean
  refresh: () => void; retryReadOnce: () => void
}
type Snapshot<T> = NetworkReadState & { key: string; scope: number; data: T | null; error: unknown }
const empty = <T,>(key: string, scope: number): Snapshot<T> => ({ key, scope, data: null, error: null, checking: false, checkedAt: null, stale: true })
const browserPresence = () => ({
  offlineHint: typeof navigator !== 'undefined' && navigator.onLine === false,
  hidden: typeof document !== 'undefined' && document.visibilityState === 'hidden',
})

/** Same bounded read loop as project history; expired reviews additionally clear private results. */
export function useInboxRead<T>(key: string, load: (signal: AbortSignal) => Promise<T>, enabled = true): InboxRead<T> {
  const context = useRef({ key, enabled, scope: 0 })
  if (context.current.key !== key || context.current.enabled !== enabled) context.current = { key, enabled, scope: context.current.scope + 1 }
  const scope = context.current.scope
  const [request, setRequest] = useState({ revision: 0, scope, intent: 'automatic' as NetworkReadIntent })
  const currentKey = JSON.stringify([key, scope, request.revision]), intent = request.scope === scope ? request.intent : 'automatic'
  const latest = useRef({ key: currentKey, enabled }), sequence = useRef(0)
  latest.current = { key: currentKey, enabled }
  const busy = useRef<{ scope: number; revision: number } | null>(null)
  const [snapshot, setSnapshot] = useState<Snapshot<T>>(() => empty(currentKey, scope))
  const [, setPresence] = useState(browserPresence)
  useEffect(() => {
    const current = () => latest.current.key === currentKey && latest.current.enabled
    const sameRequest = () => busy.current?.scope === scope && busy.current.revision === request.revision
    setPresence(browserPresence())
    // A scoped read retry keeps its mounted forms, drafts and immutable command.
    // A changed context (including returning to an earlier key) never reuses data.
    setSnapshot(old => intent === 'readOnce' && old.scope === scope
      ? { ...old, key: currentKey, error: null, checking: false, stale: true }
      : empty(currentKey, scope))
    if (!enabled) return
    const update = (change: Partial<Snapshot<T>>) => { if (current()) setSnapshot(old => old.key === currentKey ? { ...old, ...change } : old) }
    const loop = createNetworkReadLoop({ load, initialIntent: intent,
      visible: () => current() && document.visibilityState !== 'hidden', online: () => navigator.onLine !== false,
      now: Date.now, setTimer: (fn, delay) => window.setTimeout(fn, delay), clearTimer: timer => window.clearTimeout(timer as number),
      onData: data => update({ data, error: null }),
      onState: state => {
        if (!current()) return
        setPresence(browserPresence())
        if (state.checking) busy.current = { scope, revision: request.revision }
        else if (sameRequest()) busy.current = null
        const { checkedAt, ...remaining } = state
        update(intent === 'readOnce' && checkedAt === null ? remaining : state)
      },
      onError: error => { const clear = inboxAccessLost(error) || inboxStatus(error) === 410; update({ error, ...(clear ? { data: null } : {}) }); return clear },
    })
    const visibility = () => { setPresence(browserPresence()); document.visibilityState === 'hidden' ? loop.pause() : loop.refresh() }
    const wake = () => { setPresence(browserPresence()); loop.refresh() }, pause = () => { setPresence(browserPresence()); loop.pause() }
    document.addEventListener('visibilitychange', visibility); window.addEventListener('online', wake)
    window.addEventListener('offline', pause); window.addEventListener('focus', wake); window.addEventListener('ildr:inbox-changed', wake)
    return () => {
      loop.dispose(); if (sameRequest()) busy.current = null
      document.removeEventListener('visibilitychange', visibility); window.removeEventListener('online', wake)
      window.removeEventListener('offline', pause); window.removeEventListener('focus', wake); window.removeEventListener('ildr:inbox-changed', wake)
    }
    // The key contains actor, source, cursor and review; each intent is scoped once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentKey, enabled])
  const next = (nextIntent: NetworkReadIntent) => {
    if (!enabled || latest.current.key !== currentKey) return
    if (nextIntent === 'readOnce' && (browserPresence().hidden || busy.current?.scope === scope)) return
    const revision = ++sequence.current
    busy.current = { scope, revision }
    setRequest({ revision, scope, intent: nextIntent })
  }
  const current = !enabled ? empty<T>(currentKey, scope) : snapshot.key === currentKey ? snapshot
    : intent === 'readOnce' && snapshot.scope === scope ? { ...snapshot, error: null, checking: true, stale: true } : empty<T>(currentKey, scope)
  const presence = browserPresence()
  return { data: current.data, error: current.error, checking: current.checking, checkedAt: current.checkedAt, stale: current.stale,
    offlineHint: presence.offlineHint, automaticPaused: presence.offlineHint || presence.hidden,
    refresh: () => next('automatic'), retryReadOnce: () => next('readOnce') }
}
