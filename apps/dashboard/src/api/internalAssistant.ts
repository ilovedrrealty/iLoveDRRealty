export type InternalAssistantLocale = 'en' | 'es'
export type InternalAssistantRole = 'buyer' | 'owner' | 'realtor' | 'admin'
export interface InternalAssistantSession { user_id: string; role: InternalAssistantRole; csrf_token: string; model_enabled: boolean }
export interface InternalAssistantCitation { surface: 'landing' | 'dashboard'; path: string; label: string }
export interface InternalAssistantTurn {
  locale: InternalAssistantLocale
  answer: string
  citations: readonly InternalAssistantCitation[]
  model_invoked: true
  read_only: true
  actions_performed: readonly []
  grounding_scope: 'current_authorized_read_facts'
}
export type InternalAssistantIssue = 'access-changed' | 'unavailable' | 'busy' | 'invalid' | 'canceled' | 'protocol'
export class InternalAssistantError extends Error {
  constructor(public readonly code: InternalAssistantIssue) { super(code) }
}

const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
const LANDING_PATHS = new Set(['/buying', '/contact', '/rentals', '/search', '/selling', '/signup'])
const DASHBOARD_PATHS = new Set(['/listings', '/inquiries', '/leads', '/leads?workspace=admin',
  '/professional-directory', '/professional-profile', '/property-network?tab=groups',
  '/property-network?tab=my-profile', '/property-network?tab=projects', '/trade-contacts?workspace=admin'])
const encoder = new TextEncoder()
function requireValue(value: unknown): asserts value { if (!value) throw new InternalAssistantError('protocol') }
function object(value: unknown, keys: string[]): Record<string, unknown> {
  requireValue(value !== null && typeof value === 'object' && !Array.isArray(value))
  const row = value as Record<string, unknown>
  requireValue(Object.keys(row).length === keys.length && keys.every(key => Object.prototype.hasOwnProperty.call(row, key)))
  return row
}
function text(value: unknown, minimum: number, maximum: number): string {
  requireValue(typeof value === 'string' && Array.from(value).length >= minimum && Array.from(value).length <= maximum
    && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)
    && Array.from(value).every(character => { const code = character.codePointAt(0)!; return code < 0xd800 || code > 0xdfff }))
  return value
}
export function decodeInternalSession(value: unknown): InternalAssistantSession {
  const row = object(value, ['user_id', 'role', 'csrf_token', 'model_enabled'])
  requireValue(typeof row.user_id === 'string' && UUID.test(row.user_id)
    && typeof row.role === 'string' && ['buyer', 'owner', 'realtor', 'admin'].includes(row.role)
    && typeof row.csrf_token === 'string' && /^[a-f0-9]{64}$/.test(row.csrf_token)
    && typeof row.model_enabled === 'boolean')
  return Object.freeze({ user_id: row.user_id, role: row.role as InternalAssistantRole,
    csrf_token: row.csrf_token, model_enabled: row.model_enabled })
}
export function decodeInternalCitation(value: unknown): InternalAssistantCitation {
  const row = object(value, ['surface', 'path', 'label'])
  const path = text(row.path, 1, 180)
  const allowed = row.surface === 'landing'
    ? LANDING_PATHS.has(path) || /^\/listing\/[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\/$/.test(path)
    : row.surface === 'dashboard' && DASHBOARD_PATHS.has(path)
  requireValue(allowed)
  return Object.freeze({ surface: row.surface as 'landing' | 'dashboard', path, label: text(row.label, 1, 200) })
}
export function internalCitationHref(citation: InternalAssistantCitation): string {
  const checked = decodeInternalCitation(citation)
  return checked.surface === 'landing' ? 'https://ilovedrrealty.com' + checked.path : checked.path
}
export function decodeInternalTurn(value: unknown): InternalAssistantTurn {
  const row = object(value, ['locale', 'answer', 'citations', 'model_invoked', 'read_only', 'actions_performed', 'grounding_scope'])
  requireValue((row.locale === 'en' || row.locale === 'es') && row.model_invoked === true && row.read_only === true
    && Array.isArray(row.actions_performed) && row.actions_performed.length === 0
    && row.grounding_scope === 'current_authorized_read_facts'
    && Array.isArray(row.citations) && row.citations.length <= 12)
  const citations = row.citations.map(decodeInternalCitation)
  requireValue(new Set(citations.map(item => item.surface + ':' + item.path)).size === citations.length)
  return Object.freeze({ locale: row.locale, answer: text(row.answer, 1, 4000), citations: Object.freeze(citations),
    model_invoked: true, read_only: true, actions_performed: Object.freeze([]) as readonly [],
    grounding_scope: 'current_authorized_read_facts' })
}
export function internalQuestionBody(locale: InternalAssistantLocale, message: string): string {
  requireValue(locale === 'en' || locale === 'es')
  let trimmed: string
  try { trimmed = text(message.trim(), 1, 1500) } catch { throw new InternalAssistantError('invalid') }
  const body = JSON.stringify({ locale, message: trimmed })
  if (encoder.encode(body).length > 4096) throw new InternalAssistantError('invalid')
  return body
}
function apiBase(value: string | undefined): string {
  try {
    const url = new URL(value ?? 'http://localhost:8000')
    const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)
    requireValue((url.protocol === 'https:' || url.protocol === 'http:' && local)
      && !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash)
    return url.origin
  } catch { throw new InternalAssistantError('unavailable') }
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
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes))
  } catch { throw new InternalAssistantError('protocol') }
  finally { await reader.cancel().catch(() => {}); reader.releaseLock() }
}
async function post(path: 'session' | 'turn', body: string, signal: AbortSignal, session?: InternalAssistantSession): Promise<unknown> {
  const controller = new AbortController()
  const abort = () => controller.abort()
  signal.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(abort, path === 'turn' ? 45000 : 15000)
  try {
    if (signal.aborted) throw new InternalAssistantError('canceled')
    const response = await fetch(apiBase(import.meta.env.VITE_API_URL) + '/internal/assistant/' + path, {
      method: 'POST', credentials: 'include', cache: 'no-store', redirect: 'error', referrerPolicy: 'no-referrer',
      headers: { 'Content-Type': 'application/json', ...(session ? { 'X-Internal-Assistant-CSRF': session.csrf_token } : {}) },
      body, signal: controller.signal,
    })
    // Access changes always erase private state, including malformed error bodies.
    if ([401, 403, 409].includes(response.status)) {
      await response.body?.cancel().catch(() => {})
      throw new InternalAssistantError('access-changed')
    }
    const value = await boundedJSON(response)
    if (response.status !== 200) {
      const error = object(value, ['error'])
      const issues: Record<string, InternalAssistantIssue> = { assistant_busy: 'busy', invalid_assistant_request: 'invalid',
        assistant_disabled: 'unavailable', assistant_unavailable: 'unavailable', assistant_timeout: 'unavailable', assistant_canceled: 'canceled' }
      requireValue(typeof error.error === 'string' && Object.prototype.hasOwnProperty.call(issues, error.error))
      throw new InternalAssistantError(issues[error.error])
    }
    return value
  } catch (error) {
    throw error instanceof InternalAssistantError ? error : new InternalAssistantError(signal.aborted ? 'canceled' : 'unavailable')
  } finally { controller.abort(); clearTimeout(timer); signal.removeEventListener('abort', abort) }
}
export const internalAssistantAPI = {
  session: async (signal: AbortSignal) => decodeInternalSession(await post('session', '{}', signal)),
  turn: async (session: InternalAssistantSession, locale: InternalAssistantLocale, message: string, signal: AbortSignal) => {
    const checked = decodeInternalSession(session)
    const result = decodeInternalTurn(await post('turn', internalQuestionBody(locale, message), signal, checked))
    requireValue(result.locale === locale); return result
  },
}
