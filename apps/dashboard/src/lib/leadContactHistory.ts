export const CONTACT_HISTORY_LIMIT = 20
export const contactChannels = ['email', 'whatsapp', 'call'] as const
export const contactActions = ['draft_copied', 'composer_requested', 'call_requested', 'user_reported_contact'] as const
export const contactDirections = ['outbound', 'inbound'] as const
export const messageOutcomes = ['replied', 'no_reply'] as const
export const callOutcomes = ['connected', 'voicemail', 'missed', 'no_answer', 'declined'] as const
export type ContactChannel = typeof contactChannels[number]
export type ContactAction = typeof contactActions[number]
export type ContactDirection = typeof contactDirections[number]
export type ContactOutcome = typeof messageOutcomes[number] | typeof callOutcomes[number]
export type ContactHistoryIntent = {
  request_id: string; expected_actor_id: string; channel: ContactChannel; action: ContactAction; direction: ContactDirection
  occurred_at: string; outcome: ContactOutcome | null; note: string | null
}
export type ContactHistoryEvent = Omit<ContactHistoryIntent, 'expected_actor_id'> & {
  id: string; lead_id: string; actor_id: string | null; actor_name: string | null; created_at: string
}
export type ContactHistoryPage = { lead_id: string; viewer_id: string; items: ContactHistoryEvent[]; total: number; limit: number; offset: number }
export type ContactHistoryForm = {
  channel: ContactChannel; action: ContactAction; direction: ContactDirection
  occurredLocal: string; outcome: ContactOutcome | ''; note: string
}
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
export const contactHistoryId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)
const member = <T extends string>(values: readonly T[], value: unknown): value is T => typeof value === 'string' && values.includes(value as T)
function text(value: unknown, max: number, multiline = false): value is string {
  return typeof value === 'string' && [...value].length <= max
    && !(multiline ? /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/ : /[\u0000-\u001f\u007f-\u009f]/).test(value)
    && ![...value].some(char => char.length === 1 && char.charCodeAt(0) >= 0xd800 && char.charCodeAt(0) <= 0xdfff)
}
export function contactHistoryTimestamp(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value)) return false
  const day = value.slice(0, 10), date = new Date(day + 'T00:00:00Z')
  return Number(day.slice(0, 4)) > 0 && Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === day && Number.isFinite(Date.parse(value))
}
export function contactHistoryCompatible(value: { channel: unknown; action: unknown; direction: unknown; outcome: unknown }): boolean {
  if (!member(contactChannels, value.channel) || !member(contactActions, value.action) || !member(contactDirections, value.direction)) return false
  if (value.action !== 'user_reported_contact') {
    return value.direction === 'outbound' && value.outcome === null
      && (value.channel === 'call' ? value.action === 'call_requested' : ['draft_copied', 'composer_requested'].includes(value.action))
  }
  return value.outcome === null || member(value.channel === 'call' ? callOutcomes : messageOutcomes, value.outcome)
}
export function validContactHistoryIntent(value: unknown): value is ContactHistoryIntent {
  return record(value) && Object.keys(value).sort().join(',') === 'action,channel,direction,expected_actor_id,note,occurred_at,outcome,request_id'
    && contactHistoryId(value.request_id) && contactHistoryId(value.expected_actor_id) && contactHistoryTimestamp(value.occurred_at)
    && (value.note === null || text(value.note, 1000, true) && !!value.note.trim() && value.note === value.note.trim())
    && contactHistoryCompatible({ channel: value.channel, action: value.action, direction: value.direction, outcome: value.outcome })
}
export function localContactHistoryTime(date = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`
}
export function emptyContactHistoryForm(): ContactHistoryForm {
  return { channel: 'email', action: 'user_reported_contact', direction: 'outbound', occurredLocal: localContactHistoryTime(), outcome: '', note: '' }
}
export function contactHistoryIntent(form: ContactHistoryForm, requestId: string, actorId: string, now = Date.now()): ContactHistoryIntent | null {
  if (!contactHistoryId(requestId) || !contactHistoryId(actorId) || !text(form.note, Number.MAX_SAFE_INTEGER, true) || !text(form.note.trim(), 1000, true)
    || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(form.occurredLocal)) return null
  const date = new Date(form.occurredLocal)
  if (!Number.isFinite(date.getTime()) || date.getTime() < 0 || localContactHistoryTime(date) !== form.occurredLocal || date.getTime() > now + 300000) return null
  const intent = { request_id: requestId.toLowerCase(), expected_actor_id: actorId.toLowerCase(), channel: form.channel, action: form.action, direction: form.direction,
    occurred_at: date.toISOString(), outcome: form.outcome || null, note: form.note.trim() || null }
  return contactHistoryCompatible(intent) ? intent : null
}
function decodeEvent(value: unknown, leadId: string): ContactHistoryEvent {
  const fail = (): never => { throw new Error('Contact history unavailable') }
  if (!record(value) || Object.keys(value).sort().join(',') !== 'action,actor_id,actor_name,channel,created_at,direction,id,lead_id,note,occurred_at,outcome,request_id'
    || !contactHistoryId(value.id) || !contactHistoryId(value.request_id) || value.lead_id !== leadId.toLowerCase()
    || !(value.actor_id === null || contactHistoryId(value.actor_id))
    || !(value.actor_name === null || text(value.actor_name, 100) && !!value.actor_name.trim())
    || !(value.note === null || text(value.note, 1000, true) && !!value.note.trim() && value.note === value.note.trim())
    || !contactHistoryTimestamp(value.occurred_at) || !contactHistoryTimestamp(value.created_at)
    || !contactHistoryCompatible({ channel: value.channel, action: value.action, direction: value.direction, outcome: value.outcome })) return fail()
  return { id: value.id.toLowerCase(), lead_id: leadId.toLowerCase(), request_id: value.request_id.toLowerCase(),
    actor_id: typeof value.actor_id === 'string' ? value.actor_id.toLowerCase() : null, actor_name: value.actor_name as string | null,
    channel: value.channel as ContactChannel, action: value.action as ContactAction, direction: value.direction as ContactDirection,
    occurred_at: value.occurred_at, created_at: value.created_at, outcome: value.outcome as ContactOutcome | null, note: value.note as string | null }
}
export function decodeContactHistoryPage(value: unknown, leadId: string, offset: number, requestedLimit = CONTACT_HISTORY_LIMIT): ContactHistoryPage {
  if (!contactHistoryId(leadId) || !Number.isSafeInteger(offset) || offset < 0 || offset > 1000000 || !record(value)
    || !Number.isSafeInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > 100
    || Object.keys(value).sort().join(',') !== 'items,lead_id,limit,offset,total,viewer_id' || value.lead_id !== leadId.toLowerCase() || !contactHistoryId(value.viewer_id)
    || value.limit !== requestedLimit || value.offset !== offset || !Number.isSafeInteger(value.total) || Number(value.total) < 0
    || !Array.isArray(value.items) || value.items.length !== Math.min(requestedLimit, Math.max(0, Number(value.total) - offset))) throw new Error('Contact history unavailable')
  const items = value.items.map(item => decodeEvent(item, leadId)), ids = new Set(items.map(item => item.id.toLowerCase()))
  if (ids.size !== items.length) throw new Error('Contact history unavailable')
  return { lead_id: leadId.toLowerCase(), viewer_id: value.viewer_id.toLowerCase(), items, total: Number(value.total), limit: requestedLimit, offset }
}
function timestampIdentity(value: string): string {
  const fraction = value.match(/\.(\d+)/)?.[1] ?? ''
  return `${Date.parse(value)}:${fraction.padEnd(6, '0').slice(3, 6)}`
}
export function decodeContactHistorySave(value: unknown, leadId: string, intent: ContactHistoryIntent, status: number): { event: ContactHistoryEvent; replayed: boolean } {
  if (!record(value) || Object.keys(value).sort().join(',') !== 'event,replayed' || value.replayed !== (status === 200)
    || ![200, 201].includes(status)) throw new Error('Contact history save result unavailable')
  const event = decodeEvent(value.event, leadId)
  if (event.request_id !== intent.request_id.toLowerCase() || event.actor_id !== intent.expected_actor_id.toLowerCase() || event.channel !== intent.channel || event.action !== intent.action
    || event.direction !== intent.direction || event.outcome !== intent.outcome || event.note !== intent.note
    || timestampIdentity(event.occurred_at) !== timestampIdentity(intent.occurred_at)) throw new Error('Contact history save result unavailable')
  return { event, replayed: value.replayed as boolean }
}
