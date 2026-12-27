'use client'
import { useEffect, useRef, useState } from 'react'
import { fetchAreaInventory, type AreaInventory } from '../api/areaInventory'
import { AREA_VERSION, type CanonicalArea } from '../lib/canonicalAreas'

export type AreaInventoryState = Readonly<{ status: 'idle' | 'loading' | 'ready' | 'error'; value: AreaInventory | null }>
const cache = new Map<string, AreaInventory>()
const MAX_CACHE = 64, FRESH_MS = 60000
export function useAreaInventory(area: CanonicalArea | null, enabled = true): AreaInventoryState & { retry: () => void } {
  const key = enabled && area ? `${AREA_VERSION}:${area.id}:sale` : ''
  const current = useRef(key), ticket = useRef(0)
  current.current = key
  const [attempt, setAttempt] = useState(0), [state, setState] = useState<AreaInventoryState & { key: string }>({ key: '', status: 'idle', value: null })
  useEffect(() => {
    const expected = key, revision = ++ticket.current
    if (!expected || !area) return
    const now = Date.now(), previous = cache.get(expected)
    if (previous && now >= previous.checkedAt && now - previous.checkedAt < FRESH_MS) {
      setState({ key: expected, status: 'ready', value: previous }); return
    }
    cache.delete(expected)
    const controller = new AbortController()
    const timer = window.setTimeout(() => controller.abort(), 8000)
    const live = () => current.current === expected && ticket.current === revision
    setState({ key: expected, status: 'loading', value: null })
    fetchAreaInventory(area, controller.signal).then(value => {
      if (!live() || controller.signal.aborted) return
      if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!)
      cache.set(expected, value); setState({ key: expected, status: 'ready', value })
    }).catch(() => { if (live()) setState({ key: expected, status: 'error', value: null }) })
      .finally(() => window.clearTimeout(timer))
    return () => { ticket.current++; controller.abort(); window.clearTimeout(timer) }
  }, [key, attempt, area])
  const active = key && state.key === key ? state : { status: key ? 'loading' as const : 'idle' as const, value: null }
  return { status: active.status, value: active.value, retry: () => {
    if (!key || active.status === 'loading') return
    ticket.current++; cache.delete(key); setState({ key, status: 'loading', value: null }); setAttempt(value => value + 1)
  } }
}
