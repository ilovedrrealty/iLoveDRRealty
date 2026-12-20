import client from './axios'
import { CONTACT_HISTORY_LIMIT, contactHistoryId, validContactHistoryIntent,
  decodeContactHistoryPage, decodeContactHistorySave, type ContactHistoryIntent } from '../lib/leadContactHistory'

export class ContactHistoryAccessLost extends Error {}
export class ContactHistoryRejected extends Error {
  constructor(public kind: 'conflict' | 'invalid') { super('Contact history record was not accepted') }
}
export class ContactHistoryUnknown extends Error {}
const noStore = (response: Response) => (response.headers.get('cache-control') ?? '').split(',').some(part => part.trim().toLowerCase() === 'no-store')
async function request(leadId: string, signal: AbortSignal, method: 'GET' | 'POST', offset = 0, intent?: ContactHistoryIntent): Promise<{ value: unknown; status: number }> {
  const controller = new AbortController(), abort = () => controller.abort()
  if (signal.aborted) controller.abort()
  signal.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(abort, 15000)
  try {
    const path = `/leads/${leadId.toLowerCase()}/contact-history` + (method === 'GET' ? `?limit=${CONTACT_HISTORY_LIMIT}&offset=${offset}` : '')
    const response = await fetch(client.getUri({ url: path }), { method, signal: controller.signal, credentials: 'include', cache: 'no-store', redirect: 'error',
      headers: { Accept: 'application/json', ...(method === 'POST' ? { 'Content-Type': 'application/json' } : {}) },
      ...(method === 'POST' ? { body: JSON.stringify(intent) } : {}) })
    if ([401, 403, 404].includes(response.status)) throw new ContactHistoryAccessLost()
    if (method === 'POST' && [409, 422].includes(response.status)) throw new ContactHistoryRejected(response.status === 409 ? 'conflict' : 'invalid')
    if (!(method === 'GET' ? response.status === 200 : [200, 201].includes(response.status)) || !noStore(response)) throw new Error('Contact history unavailable')
    return { value: await response.json(), status: response.status }
  } finally { clearTimeout(timer); signal.removeEventListener('abort', abort) }
}
export async function getLeadContactHistory(leadId: string, offset: number, signal: AbortSignal) {
  if (!contactHistoryId(leadId) || !Number.isSafeInteger(offset) || offset < 0 || offset > 1000000) throw new Error('Contact history unavailable')
  const response = await request(leadId, signal, 'GET', offset)
  return decodeContactHistoryPage(response.value, leadId, offset)
}
export async function saveLeadContactHistory(leadId: string, intent: ContactHistoryIntent, signal: AbortSignal) {
  if (!contactHistoryId(leadId) || !validContactHistoryIntent(intent)) throw new ContactHistoryRejected('invalid')
  const canonical = { ...intent, request_id: intent.request_id.toLowerCase(), expected_actor_id: intent.expected_actor_id.toLowerCase() }
  try {
    const response = await request(leadId, signal, 'POST', 0, canonical)
    return decodeContactHistorySave(response.value, leadId, canonical, response.status)
  } catch (error) {
    if (error instanceof ContactHistoryAccessLost || error instanceof ContactHistoryRejected) throw error
    // A timeout, network/5xx response or malformed success can occur after a
    // commit. The caller must preserve and explicitly retry the exact request.
    throw new ContactHistoryUnknown()
  }
}
