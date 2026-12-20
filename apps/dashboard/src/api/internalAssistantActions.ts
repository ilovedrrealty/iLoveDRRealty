import { decodeInternalSession, internalAssistantAPI } from './internalAssistant'
import type { InternalAssistantSession } from './internalAssistant'

export type PropertyAction = 'listing.create_draft' | 'listing.edit' | 'listing.archive'
export type PropertyActionState = 'pending' | 'executed' | 'expired' | 'refused'
export type CoreFields = Readonly<Record<string, string | number>>
export interface PropertyIntent { action: PropertyAction; target_id?: string; payload: CoreFields }
export interface PropertyPreview {
  action: PropertyAction; target_id: string
  before: Readonly<Record<string, string | number | null>>
  after: Readonly<Record<string, string | number>>
  effects: readonly string[]; confirmation: string
}
export interface PropertyActionReceipt {
  request_id: string; preview_id: string; preview_sha256: string; state: PropertyActionState
  expires_at: string; preview: PropertyPreview; executed_at: string | null; model_executed: false
  result: null | { code: 'target_changed' | 'preview_expired' } | {
    code: 'executed'; listing_id: string; status: string; event_id: string; external_actions: 0
  }
}
export type ActionIssue = 'invalid' | 'access-changed' | 'unavailable' | 'busy' | 'disabled' | 'canceled' | 'protocol'
export class PropertyActionError extends Error {
  constructor(public readonly code: ActionIssue) { super(code) }
}
export const actionUUID = (value: string) => /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(value)
export const coreFieldNames = ['title', 'type', 'transaction', 'price', 'location', 'currency', 'bedrooms',
  'bathrooms', 'area_sqft', 'lot_size_sqft', 'description', 'description_es'] as const
const fields = new Set<string>(coreFieldNames)
const statuses = new Set(['draft', 'pending_approval', 'active', 'rejected', 'archived'])
const effects = new Set(['private_draft_not_published', 'soft_archive_not_physical_delete',
  'room_tour_and_staged_tour_bindings_invalidated', 'share_image_cleared_no_external_generation',
  'changed_location_clears_public_coordinates_until_existing_location_review', 'rejection_reason_cleared'])
const encoder = new TextEncoder()
function need(value: unknown): asserts value { if (!value) throw new PropertyActionError('protocol') }
function object(value: unknown): Record<string, unknown> {
  need(value !== null && typeof value === 'object' && !Array.isArray(value))
  return value as Record<string, unknown>
}
function exact(value: unknown, keys: readonly string[]) {
  const row = object(value)
  need(Object.keys(row).length === keys.length && keys.every(key => Object.prototype.hasOwnProperty.call(row, key)))
  return row
}
function plain(value: unknown, max: number, allowEmpty = false): string {
  need(typeof value === 'string' && Array.from(value).length <= max && (allowEmpty || value.trim().length > 0)
    && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)
    && Array.from(value).every(c => { const n = c.codePointAt(0)!; return n < 0xd800 || n > 0xdfff }))
  return value
}
const asciiLength = (value: unknown) => JSON.stringify(value).replace(/[\u007f-\uffff]/g,
  c => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0')).length
const phrase = (action: PropertyAction, id: string) => ({ 'listing.create_draft': 'CREATE DRAFT ',
  'listing.edit': 'EDIT LISTING ', 'listing.archive': 'ARCHIVE LISTING ' }[action]) + id
function normalizedFields(raw: unknown): CoreFields {
  const value = object(raw), result: Record<string, string | number> = {}
  need(Object.keys(value).length <= 12)
  for (const [key, item] of Object.entries(value)) {
    need(fields.has(key))
    if (['bedrooms', 'bathrooms', 'area_sqft', 'lot_size_sqft'].includes(key)) {
      const maximum = key === 'bedrooms' ? 100 : key === 'bathrooms' ? 99 : 2000000000
      need(typeof item === 'number' && Number.isFinite(item) && item >= 0 && item <= maximum
        && (key === 'bathrooms' ? Number.isInteger(item * 2) : Number.isInteger(item)))
      result[key] = item
    } else if (key === 'price') {
      need(typeof item === 'string' && /^(?:0|[1-9][0-9]{0,9})(?:\.[0-9]{1,2})?$/.test(item))
      const [whole, fraction = ''] = item.split('.')
      result[key] = whole + '.' + fraction.padEnd(2, '0')
    } else if (key === 'type' || key === 'transaction' || key === 'currency') {
      const allowed = key === 'type' ? ['villa', 'apartment', 'condo', 'land', 'commercial']
        : key === 'transaction' ? ['sale', 'rent', 'both'] : ['USD', 'DOP', 'EUR', 'CAD']
      need(typeof item === 'string' && allowed.includes(item)); result[key] = item
    } else result[key] = plain(item, key === 'title' ? 300 : key === 'location' ? 200 : 6000).trim()
  }
  need(asciiLength(result) <= 16000)
  return Object.freeze(result)
}
export function normalizePropertyIntent(value: unknown): PropertyIntent {
  try {
    const row = object(value), action = row.action
    need(action === 'listing.create_draft' || action === 'listing.edit' || action === 'listing.archive')
    exact(row, action === 'listing.create_draft' ? ['action', 'payload'] : ['action', 'target_id', 'payload'])
    if (action !== 'listing.create_draft') need(typeof row.target_id === 'string' && actionUUID(row.target_id))
    const payload = normalizedFields(row.payload)
    if (action === 'listing.create_draft') need(['title', 'type', 'transaction', 'price', 'location', 'currency'].every(key => key in payload))
    if (action === 'listing.edit') need(Object.keys(payload).length > 0)
    if (action === 'listing.archive') need(Object.keys(payload).length === 0)
    return Object.freeze({ action, ...(action === 'listing.create_draft' ? {} : { target_id: row.target_id as string }), payload })
  } catch { throw new PropertyActionError('invalid') }
}
function date(value: unknown): string {
  need(typeof value === 'string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,6})?(?:Z|[+-]\d\d:\d\d)$/.test(value)
    && Number.isFinite(Date.parse(value)))
  return value
}
export function decodePropertyActionReceipt(value: unknown): PropertyActionReceipt {
  const row = exact(value, ['request_id', 'preview_id', 'preview_sha256', 'state', 'expires_at', 'preview', 'result', 'executed_at', 'model_executed'])
  need(typeof row.request_id === 'string' && actionUUID(row.request_id) && typeof row.preview_id === 'string' && actionUUID(row.preview_id)
    && typeof row.preview_sha256 === 'string' && /^[a-f0-9]{64}$/.test(row.preview_sha256)
    && ['pending', 'executed', 'expired', 'refused'].includes(row.state as string) && row.model_executed === false)
  const p = exact(row.preview, ['action', 'target_id', 'before', 'after', 'effects', 'confirmation'])
  need(p.action === 'listing.create_draft' || p.action === 'listing.edit' || p.action === 'listing.archive')
  need(typeof p.target_id === 'string' && actionUUID(p.target_id) && p.confirmation === phrase(p.action, p.target_id))
  const before = object(p.before), after = object(p.after)
  need(Object.keys(before).length <= 13 && Object.keys(after).length <= 13)
  for (const [key, item] of Object.entries(before)) {
    need((fields.has(key) || key === 'status') && (item === null || typeof item === 'number' && Number.isFinite(item)
      || typeof item === 'string' && plain(item, 32000, true) === item))
    if (key === 'status') need(typeof item === 'string' && statuses.has(item))
  }
  need(typeof after.status === 'string' && statuses.has(after.status))
  const afterFields = { ...after }; delete afterFields.status
  const normalized = normalizedFields(afterFields)
  need(Object.entries(normalized).every(([key, item]) => after[key] === item))
  if (p.action === 'listing.create_draft') need(Object.keys(before).length === 0 && after.status === 'draft'
    && ['title', 'type', 'transaction', 'price', 'location', 'currency'].every(key => key in after))
  if (p.action === 'listing.archive') need(Object.keys(before).length === 1 && 'status' in before
    && Object.keys(after).length === 1 && after.status === 'archived')
  if (p.action === 'listing.edit') need('status' in before && Object.keys(afterFields).length > 0
    && Object.keys(before).length === Object.keys(after).length && Object.keys(after).every(key => key in before))
  need(Array.isArray(p.effects) && p.effects.length <= 6 && p.effects.every(e => typeof e === 'string' && effects.has(e))
    && new Set(p.effects).size === p.effects.length && asciiLength(p) <= 32000)
  const expectedEffects = p.action === 'listing.create_draft' ? ['private_draft_not_published']
    : p.action === 'listing.archive' ? ['soft_archive_not_physical_delete', 'room_tour_and_staged_tour_bindings_invalidated']
      : ['share_image_cleared_no_external_generation',
        ...('location' in afterFields ? ['changed_location_clears_public_coordinates_until_existing_location_review'] : []),
        ...(before.status === 'rejected' ? ['rejection_reason_cleared'] : [])]
  need(JSON.stringify(p.effects) === JSON.stringify(expectedEffects))
  if (p.action === 'listing.edit') need(after.status === (before.status === 'rejected' ? 'pending_approval' : before.status))
  let result: PropertyActionReceipt['result'] = null
  let executedAt: string | null = null
  if (row.state === 'pending') need(row.result === null && row.executed_at === null)
  else if (row.state === 'executed') {
    const r = exact(row.result, ['code', 'listing_id', 'status', 'event_id', 'external_actions'])
    need(r.code === 'executed' && r.listing_id === p.target_id && r.status === after.status
      && typeof r.event_id === 'string' && actionUUID(r.event_id) && r.external_actions === 0)
    executedAt = date(row.executed_at)
    result = Object.freeze({ code: 'executed', listing_id: r.listing_id as string, status: r.status as string, event_id: r.event_id, external_actions: 0 })
  } else {
    const r = exact(row.result, ['code'])
    need(r.code === (row.state === 'expired' ? 'preview_expired' : 'target_changed') && row.executed_at === null)
    result = Object.freeze({ code: r.code as 'preview_expired' | 'target_changed' })
  }
  return Object.freeze({ request_id: row.request_id, preview_id: row.preview_id, preview_sha256: row.preview_sha256,
    state: row.state as PropertyActionState, expires_at: date(row.expires_at), executed_at: executedAt, model_executed: false,
    preview: Object.freeze({ action: p.action, target_id: p.target_id, before: Object.freeze({ ...before }) as PropertyPreview['before'],
      after: Object.freeze({ ...after }) as PropertyPreview['after'], effects: Object.freeze([...p.effects]) as readonly string[],
      confirmation: p.confirmation as string }), result })
}
export function receiptMatchesIntent(receipt: PropertyActionReceipt, intent: PropertyIntent) {
  const p = receipt.preview
  const after = { ...p.after }; delete after.status
  return p.action === intent.action && (!intent.target_id || p.target_id === intent.target_id)
    && Object.keys(after).length === Object.keys(intent.payload).length
    && Object.entries(intent.payload).every(([key, value]) => after[key] === value)
}
export function samePropertyPreview(a: PropertyActionReceipt, b: PropertyActionReceipt) {
  const projection = (r: PropertyActionReceipt) => JSON.stringify([r.request_id, r.preview_id, r.preview_sha256,
    r.expires_at, r.preview.action, r.preview.target_id, Object.entries(r.preview.before).sort(([a], [b]) => a.localeCompare(b)),
    Object.entries(r.preview.after).sort(([a], [b]) => a.localeCompare(b)), r.preview.effects, r.preview.confirmation])
  return projection(a) === projection(b)
}
async function boundedJSON(response: Response): Promise<unknown> {
  need(response.headers.get('cache-control')?.split(',').some(s => s.trim().toLowerCase() === 'no-store')
    && response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json')
  const reader = response.body?.getReader(); need(reader)
  const chunks: Uint8Array[] = []; let size = 0
  try {
    while (true) { const next = await reader.read(); if (next.done) break
      size += next.value.byteLength; need(size <= 65536); chunks.push(next.value) }
    const bytes = new Uint8Array(size); let at = 0
    for (const chunk of chunks) { bytes.set(chunk, at); at += chunk.byteLength }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch { throw new PropertyActionError('protocol') }
  finally { await reader.cancel().catch(() => {}); reader.releaseLock() }
}
function baseURL() {
  try {
    const url = new URL(import.meta.env.VITE_API_URL ?? 'http://localhost:8000')
    need((url.protocol === 'https:' || url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
      && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash)
    return url.origin
  } catch { throw new PropertyActionError('unavailable') }
}
async function post(path: 'preview' | 'execute' | 'status', session: InternalAssistantSession, value: object, signal: AbortSignal) {
  const checked = decodeInternalSession(session)
  if (checked.role !== 'admin') throw new PropertyActionError('access-changed')
  const body = JSON.stringify(value), maximum = path === 'preview' ? 20000 : path === 'execute' ? 1024 : 256
  if (encoder.encode(body).length > maximum) throw new PropertyActionError('invalid')
  const active = new AbortController(), abort = () => active.abort()
  const timer = setTimeout(abort, 45000)
  signal.addEventListener('abort', abort, { once: true })
  try {
    if (signal.aborted) throw new PropertyActionError('canceled')
    const response = await fetch(baseURL() + '/internal/assistant/actions/' + path, {
      method: 'POST', credentials: 'include', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json', 'X-Internal-Assistant-CSRF': checked.csrf_token }, body, signal: active.signal,
    })
    if ([401, 403, 409].includes(response.status)) {
      await response.body?.cancel().catch(() => {}); throw new PropertyActionError('access-changed')
    }
    const reply = await boundedJSON(response)
    if (response.status !== 200) {
      const row = exact(reply, ['error'])
      const codes: Record<string, ActionIssue> = { invalid_assistant_request: 'invalid', assistant_busy: 'busy',
        assistant_disabled: 'disabled', assistant_unavailable: 'unavailable', assistant_timeout: 'unavailable', assistant_canceled: 'canceled' }
      need(typeof row.error === 'string' && Object.prototype.hasOwnProperty.call(codes, row.error))
      throw new PropertyActionError(codes[row.error])
    }
    return decodePropertyActionReceipt(reply)
  } catch (error) { throw error instanceof PropertyActionError ? error : new PropertyActionError(signal.aborted ? 'canceled' : 'unavailable') }
  finally { active.abort(); clearTimeout(timer); signal.removeEventListener('abort', abort) }
}
export const internalPropertyActionsAPI = {
  session: internalAssistantAPI.session,
  preview: (session: InternalAssistantSession, requestId: string, intent: PropertyIntent, signal: AbortSignal) => {
    if (!actionUUID(requestId)) throw new PropertyActionError('invalid')
    return post('preview', session, { request_id: requestId, ...normalizePropertyIntent(intent) }, signal)
  },
  execute: (session: InternalAssistantSession, receipt: PropertyActionReceipt, confirmation: string, signal: AbortSignal) => {
    const checked = decodePropertyActionReceipt(receipt)
    if (checked.state !== 'pending' || confirmation !== checked.preview.confirmation) throw new PropertyActionError('invalid')
    return post('execute', session, { request_id: checked.request_id, preview_id: checked.preview_id,
      preview_sha256: checked.preview_sha256, confirmed: true, confirmation }, signal)
  },
  status: (session: InternalAssistantSession, requestId: string, signal: AbortSignal) => {
    if (!actionUUID(requestId)) throw new PropertyActionError('invalid')
    return post('status', session, { request_id: requestId }, signal)
  },
}
