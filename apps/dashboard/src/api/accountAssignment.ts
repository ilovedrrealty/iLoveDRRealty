import client from './axios'
import { AccountAssignmentError, decodeAccountAssignment, type AccountAssignmentCurrent } from '../lib/accountAssignment'

export async function assignAccountAgent(userId: string, realtorId: string | null, signal?: AbortSignal): Promise<void> {
  const validId = (value: unknown) => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)
  if (!validId(userId) || !(realtorId === null || validId(realtorId))) throw new AccountAssignmentError('refused')
  if (signal?.aborted) throw new AccountAssignmentError('unconfirmed')
  try {
    const response = await client.put(`/admin/users/${userId}/assign-realtor`, { realtor_id: realtorId }, { signal, timeout: 15000 })
    if (response.status !== 204) throw new AccountAssignmentError('unconfirmed')
  } catch (error) {
    if (error instanceof AccountAssignmentError) throw error
    const status = (error as { response?: { status?: number } })?.response?.status
    throw new AccountAssignmentError(status === 401 || status === 403 ? 'denied'
      : status === 400 || status === 404 || status === 409 || status === 422 ? 'refused' : 'unconfirmed')
  }
}

/** Fresh existing99 read contract. No new endpoint/query or CORS header. */
export async function getAdminAccountAssignment(userId: string, signal: AbortSignal): Promise<AccountAssignmentCurrent> {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(userId)) throw new AccountAssignmentError('unavailable')
  const controller = new AbortController(), abort = () => controller.abort()
  signal.addEventListener('abort', abort, { once: true })
  const timer = setTimeout(abort, 15000)
  try {
    if (signal.aborted) throw new AccountAssignmentError('unavailable')
    const response = await fetch(client.getUri({ url: '/admin/users' }), { method: 'GET', credentials: 'include', cache: 'no-store',
      redirect: 'error', referrerPolicy: 'no-referrer', signal: controller.signal })
    if (response.status === 401 || response.status === 403) { await response.body?.cancel().catch(() => {}); throw new AccountAssignmentError('denied') }
    if (response.status !== 200 || response.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json') throw new AccountAssignmentError('unavailable')
    const reader = response.body?.getReader()
    if (!reader) throw new AccountAssignmentError('unavailable')
    let size = 0; const chunks: Uint8Array[] = []
    try {
      while (true) {
        const next = await reader.read(); if (next.done) break
        size += next.value.byteLength
        if (size > 8 * 1024 * 1024) throw new AccountAssignmentError('unavailable')
        chunks.push(next.value)
      }
      const bytes = new Uint8Array(size); let offset = 0
      for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength }
      return decodeAccountAssignment(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)), userId)
    } finally { await reader.cancel().catch(() => {}); reader.releaseLock() }
  } catch (error) { throw error instanceof AccountAssignmentError ? error : new AccountAssignmentError('unavailable') }
  finally { controller.abort(); clearTimeout(timer); signal.removeEventListener('abort', abort) }
}
