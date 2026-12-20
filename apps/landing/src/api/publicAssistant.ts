export type AssistantLocale = 'en' | 'es'
export type ContactIntent = 'buy' | 'sell' | 'rent' | 'property_inquiry'
export interface AssistantSession { csrf_token: string; session_expires_at: number; model_enabled: boolean; contact_enabled: boolean }
export interface PublicCitation { listing_id: string; url: string; label: string }
export interface AssistantTurn { locale: AssistantLocale; answer: string; citations: PublicCitation[]; model_invoked: true; grounding_scope: 'cited_listing_facts_only'; availability_verified: false }
export interface ContactDraft { intent: ContactIntent; name: string; email: string | null; phone: string | null; message: string | null; property_id: string | null; contact_consent: true }
export interface ContactReview extends ContactDraft { locale: AssistantLocale; consent_version: 'contact_request_v1'; consent_text: string }
export interface PreparedReview { review: ContactReview; confirmation_token: string; expires_at: number }
export interface ContactReceipt { reference: string; recorded: true; replayed: boolean; delivery_confirmed: false }

const ERRORS = ['assistant_unavailable', 'assistant_request_refused', 'assistant_session_required', 'invalid_assistant_request', 'assistant_busy', 'assistant_disabled', 'invalid_contact_request', 'invalid_review', 'review_changed', 'review_expired', 'customer_confirmation_required', 'property_unavailable', 'submission_conflict', 'submission_unknown'] as const
export type AssistantIssue = typeof ERRORS[number] | 'network' | 'protocol' | 'storage_unavailable' | 'manual_recovery'
export class AssistantError extends Error { constructor(public readonly code: AssistantIssue) { super(code) } }
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const ORIGIN = 'https://ilovedrrealty.com'
const encoder = new TextEncoder()
function requireValue(value: unknown): asserts value { if (!value) throw new AssistantError('protocol') }
function object(value: unknown, keys: string[]): Record<string, unknown> {
  requireValue(value !== null && typeof value === 'object' && !Array.isArray(value))
  const result = value as Record<string, unknown>
  requireValue(Object.keys(result).length === keys.length && keys.every(key => Object.hasOwn(result, key)))
  return result
}
function text(value: unknown, min: number, max: number): string {
  requireValue(typeof value === 'string' && Array.from(value).length >= min && Array.from(value).length <= max && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value))
  requireValue(Array.from(value).every(character => { const code = character.codePointAt(0)!; return code < 0xd800 || code > 0xdfff }))
  return value
}
function integer(value: unknown): number { requireValue(typeof value === 'number' && Number.isSafeInteger(value) && value > 0); return value }
function locale(value: unknown): AssistantLocale { requireValue(value === 'en' || value === 'es'); return value }
function nullable(value: unknown, max: number): string | null { return value === null ? null : text(value, 0, max) }
export function decodeSession(value: unknown): AssistantSession {
  const v = object(value, ['csrf_token', 'session_expires_at', 'model_enabled', 'contact_enabled'])
  requireValue(typeof v.csrf_token === 'string' && /^[a-f0-9]{64}$/.test(v.csrf_token) && typeof v.model_enabled === 'boolean' && typeof v.contact_enabled === 'boolean')
  return { csrf_token: v.csrf_token, session_expires_at: integer(v.session_expires_at), model_enabled: v.model_enabled, contact_enabled: v.contact_enabled }
}
export function decodeCitation(value: unknown): PublicCitation {
  const v = object(value, ['listing_id', 'url', 'label'])
  requireValue(typeof v.listing_id === 'string' && UUID.test(v.listing_id) && v.url === ORIGIN + '/listing/' + v.listing_id + '/')
  return { listing_id: v.listing_id, url: v.url, label: text(v.label, 1, 500) }
}
export function decodeTurn(value: unknown): AssistantTurn {
  const v = object(value, ['locale', 'answer', 'citations', 'model_invoked', 'grounding_scope', 'availability_verified'])
  requireValue(v.model_invoked === true && v.grounding_scope === 'cited_listing_facts_only' && v.availability_verified === false && Array.isArray(v.citations) && v.citations.length <= 3)
  const citations = v.citations.map(decodeCitation)
  requireValue(new Set(citations.map(item => item.listing_id)).size === citations.length)
  return { locale: locale(v.locale), answer: text(v.answer, 1, 4000), citations, model_invoked: true, grounding_scope: 'cited_listing_facts_only', availability_verified: false }
}
export function decodeReview(value: unknown): PreparedReview {
  const v = object(value, ['review', 'confirmation_token', 'expires_at'])
  const r = object(v.review, ['intent', 'name', 'email', 'phone', 'message', 'property_id', 'contact_consent', 'locale', 'consent_version', 'consent_text'])
  requireValue(typeof r.intent === 'string' && ['buy', 'sell', 'rent', 'property_inquiry'].includes(r.intent) && r.contact_consent === true && r.consent_version === 'contact_request_v1')
  const property = r.property_id === null ? null : text(r.property_id, 36, 36)
  requireValue(property === null || UUID.test(property))
  requireValue(r.intent === 'property_inquiry' ? property !== null : property === null)
  const token = text(v.confirmation_token, 1, 256)
  requireValue(/^v1\.[1-9][0-9]{8,11}\.[a-f0-9-]{36}\.[a-f0-9]{64}\.[a-f0-9]{64}$/.test(token))
  const parts = token.split('.')
  requireValue(UUID.test(parts[2]) && parts[2][14] === '4' && integer(v.expires_at) === Number(parts[1]) + 600)
  const review: ContactReview = { intent: r.intent as ContactIntent, name: text(r.name, 1, 200), email: nullable(r.email, 254), phone: nullable(r.phone, 50), message: nullable(r.message, 2000), property_id: property, contact_consent: true, locale: locale(r.locale), consent_version: 'contact_request_v1', consent_text: text(r.consent_text, 1, 500) }
  return Object.freeze({ review: Object.freeze(review), confirmation_token: token, expires_at: integer(v.expires_at) })
}
export function decodeReceipt(value: unknown): ContactReceipt {
  const v = object(value, ['reference', 'recorded', 'replayed', 'delivery_confirmed'])
  requireValue(typeof v.reference === 'string' && UUID.test(v.reference) && v.recorded === true && typeof v.replayed === 'boolean' && v.delivery_confirmed === false)
  return { reference: v.reference, recorded: true, replayed: v.replayed, delivery_confirmed: false }
}
async function boundedJSON(response: Response): Promise<unknown> {
  requireValue(response.headers.get('cache-control')?.split(',').some(value => value.trim().toLowerCase() === 'no-store'))
  requireValue(response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() === 'application/json')
  const reader = response.body?.getReader(); requireValue(reader)
  const chunks: Uint8Array[] = []; let size = 0
  try {
    while (true) {
      const next = await reader.read(); if (next.done) break
      size += next.value.byteLength; requireValue(size <= 32768); chunks.push(next.value)
    }
    const bytes = new Uint8Array(size); let offset = 0
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.length }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch { throw new AssistantError('protocol') }
  finally { await reader.cancel().catch(() => {}); reader.releaseLock() }
}
async function post(path: 'session' | 'turn' | 'contact-review' | 'contact-confirm', body: string, session?: AssistantSession, signal?: AbortSignal): Promise<unknown> {
  const controller = new AbortController()
  const abort = () => controller.abort(); signal?.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(abort, path === 'turn' ? 45000 : 15000)
  try {
    if (signal?.aborted) controller.abort()
    const base = (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000').replace(/\/$/, '')
    const response = await fetch(base + '/public/assistant/' + path, { method: 'POST', credentials: 'include', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer', headers: { 'Content-Type': 'application/json', ...(session ? { 'X-Assistant-CSRF': session.csrf_token } : {}) }, body, signal: controller.signal })
    const value = await boundedJSON(response)
    if (!response.ok) {
      const error = object(value, ['error'])
      requireValue(ERRORS.includes(error.error as typeof ERRORS[number]))
      throw new AssistantError(error.error as typeof ERRORS[number])
    }
    requireValue(response.status === 200)
    return value
  } catch (error) { throw error instanceof AssistantError ? error : new AssistantError('network') }
  finally { controller.abort(); clearTimeout(timer); signal?.removeEventListener('abort', abort) }
}
export const publicAssistantAPI = {
  session: async (signal?: AbortSignal) => decodeSession(await post('session', '{}', undefined, signal)),
  turn: async (session: AssistantSession, language: AssistantLocale, message: string, signal?: AbortSignal) => {
    requireValue(message.trim().length > 0 && message.length <= 1500 && encoder.encode(message).length <= 4096)
    const value = decodeTurn(await post('turn', JSON.stringify({ locale: language, message }), session, signal))
    requireValue(value.locale === language); return value
  },
  prepare: async (session: AssistantSession, language: AssistantLocale, draft: ContactDraft, signal?: AbortSignal) => {
    const value = decodeReview(await post('contact-review', JSON.stringify({ locale: language, draft }), session, signal))
    requireValue(value.review.locale === language); return value
  },
  confirm: async (session: AssistantSession, frozenBody: string, signal?: AbortSignal) => decodeReceipt(await post('contact-confirm', frozenBody, session, signal)),
}
