import { decodeInternalSession, internalAssistantAPI } from './internalAssistant'
import type { InternalAssistantSession } from './internalAssistant'
import { actionUUID } from './internalAssistantActions'

export const propertyPickerStatuses = ['all', 'draft', 'pending_approval', 'active', 'rejected', 'archived'] as const
export type PropertyPickerStatus = typeof propertyPickerStatuses[number]
export interface PropertyChoice { readonly id: string; readonly title: string; readonly location: string; readonly status: Exclude<PropertyPickerStatus, 'all'> }
export interface PropertySearch { readonly q: string; readonly status: PropertyPickerStatus; readonly page: number }
export interface PropertyChoices { readonly items: readonly PropertyChoice[]; readonly total: number; readonly page: number; readonly page_size: 10 }
export class PropertyPickerError extends Error {
  constructor(public readonly code: 'invalid' | 'protocol' | 'access-changed' | 'unavailable' | 'canceled') { super(code) }
}
function need(value: unknown): asserts value { if (!value) throw new PropertyPickerError('protocol') }
function plain(value: unknown, maximum: number, empty = false): string {
  need(typeof value === 'string' && Array.from(value).length <= maximum && (empty || !!value.trim())
    && !/[\u0000-\u001f\u007f]/.test(value)
    && Array.from(value).every(c => { const n = c.codePointAt(0)!; return n < 0xd800 || n > 0xdfff }))
  return value
}
export function propertySearch(value: PropertySearch): PropertySearch {
  try {
    const q = plain(value.q, 120, true).trim()
    need((q.length === 0 || Array.from(q).length >= 2) && propertyPickerStatuses.includes(value.status)
      && Number.isInteger(value.page) && value.page >= 1 && value.page <= 1000)
    return Object.freeze({ q, status: value.status, page: value.page })
  } catch { throw new PropertyPickerError('invalid') }
}
/** The existing Admin route returns full rows. Only these four fields escape this decoder. */
export function decodePropertyChoices(value: unknown, search: PropertySearch): PropertyChoices {
  const expected = propertySearch(search)
  need(value !== null && typeof value === 'object' && !Array.isArray(value))
  const row = value as Record<string, unknown>
  need(Object.keys(row).length === 4 && ['items', 'total', 'page', 'page_size'].every(k => Object.prototype.hasOwnProperty.call(row, k))
    && row.page === expected.page && row.page_size === 10 && Number.isInteger(row.total)
    && (row.total as number) >= 0 && (row.total as number) <= 10000000 && Array.isArray(row.items) && row.items.length <= 10)
  const seen = new Set<string>()
  const items = row.items.map((item: unknown) => {
    need(item !== null && typeof item === 'object' && !Array.isArray(item))
    const v = item as Record<string, unknown>
    need(typeof v.id === 'string' && actionUUID(v.id) && !seen.has(v.id)
      && typeof v.status === 'string' && v.status !== 'all' && propertyPickerStatuses.includes(v.status as PropertyPickerStatus)
      && (expected.status === 'all' || v.status === expected.status))
    seen.add(v.id)
    return Object.freeze({ id: v.id, title: plain(v.title, 300), location: plain(v.location, 200),
      status: v.status as PropertyChoice['status'] })
  })
  need(items.length <= (row.total as number) && (items.length === 0 || (expected.page - 1) * 10 + items.length <= (row.total as number)))
  return Object.freeze({ items: Object.freeze(items), total: row.total as number, page: expected.page, page_size: 10 })
}
async function boundedJSON(response: Response): Promise<unknown> {
  // Client cache:no-store is deliberate. This existing Admin route does not promise a response no-store header.
  need(response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json')
  const reader = response.body?.getReader(); need(reader)
  const chunks: Uint8Array[] = []; let size = 0
  try {
    while (true) { const next = await reader.read(); if (next.done) break
      size += next.value.byteLength; need(size <= 1048576); chunks.push(next.value) }
    const bytes = new Uint8Array(size); let at = 0
    for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.byteLength }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch { throw new PropertyPickerError('protocol') }
  finally { await reader.cancel().catch(() => {}); reader.releaseLock() }
}
function baseURL() {
  try {
    const url = new URL(import.meta.env.VITE_API_URL ?? 'http://localhost:8000')
    need((url.protocol === 'https:' || url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash)
    return url.origin
  } catch { throw new PropertyPickerError('unavailable') }
}
export const internalActionListingsAPI = {
  session: internalAssistantAPI.session,
  search: async (session: InternalAssistantSession, search: PropertySearch, signal: AbortSignal): Promise<PropertyChoices> => {
    if (decodeInternalSession(session).role !== 'admin') throw new PropertyPickerError('access-changed')
    const checked = propertySearch(search), params = new URLSearchParams({ page: String(checked.page), page_size: '10' })
    if (checked.q) params.set('q', checked.q)
    if (checked.status !== 'all') params.set('status', checked.status)
    const active = new AbortController(), abort = () => active.abort(), timer = setTimeout(abort, 15000)
    signal.addEventListener('abort', abort, { once: true })
    try {
      if (signal.aborted) throw new PropertyPickerError('canceled')
      const response = await fetch(baseURL() + '/admin/listings?' + params.toString(), {
        method: 'GET', credentials: 'include', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
        headers: { Accept: 'application/json' }, signal: active.signal,
      })
      if (active.signal.aborted) { await response.body?.cancel().catch(() => {}); throw new PropertyPickerError(signal.aborted ? 'canceled' : 'unavailable') }
      if (response.status !== 200) {
        await response.body?.cancel().catch(() => {})
        throw new PropertyPickerError([401, 403].includes(response.status) ? 'access-changed' : 'unavailable')
      }
      const reply = await boundedJSON(response)
      if (active.signal.aborted) throw new PropertyPickerError(signal.aborted ? 'canceled' : 'unavailable')
      return decodePropertyChoices(reply, checked)
    } catch (error) { throw error instanceof PropertyPickerError ? error : new PropertyPickerError(signal.aborted ? 'canceled' : 'unavailable') }
    finally { active.abort(); clearTimeout(timer); signal.removeEventListener('abort', abort) }
  },
}
