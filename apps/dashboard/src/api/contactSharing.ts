import client from './axios'
import type { ShareContact } from '../lib/contactShare'

export type ContactShareSource = { kind: 'lead' | 'user' | 'trade'; id: string }
export type AssignedClient = ShareContact & { id: string }
export type AssignedClientPage = { items: AssignedClient[]; total: number; page: number; page_size: 50 }
const uuid = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)
const object = (value: unknown): Record<string, unknown> => {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Contact unavailable')
  return value as Record<string, unknown>
}
function exact(value: Record<string, unknown>, keys: string[]) {
  if (Object.keys(value).sort().join(',') !== keys.sort().join(',')) throw new Error('Contact unavailable')
}
export function decodeContact(value: unknown): ShareContact {
  const row = object(value); exact(row, ['name', 'email', 'phone'])
  if (typeof row.name !== 'string' || row.name.length > 480 || /[\ud800-\udfff]/u.test(row.name) || [...row.name].length > 240
    || !(row.email === null || typeof row.email === 'string' && row.email.length <= 254)
    || !(row.phone === null || typeof row.phone === 'string' && row.phone.length <= 160)) throw new Error('Contact unavailable')
  return { name: row.name, email: row.email as string | null, phone: row.phone as string | null }
}
function privateResponse(response: { status: number; headers: Record<string, unknown>; data: unknown }): unknown {
  if (response.status !== 200 || !String(response.headers['cache-control'] ?? '').split(',').some(x => x.trim().toLowerCase() === 'no-store')) throw new Error('Contact unavailable')
  return response.data
}
export async function getContactSharePreview(source: ContactShareSource, signal: AbortSignal): Promise<ShareContact> {
  if (!uuid(source.id) || !['lead', 'user', 'trade'].includes(source.kind)) throw new Error('Contact unavailable')
  return decodeContact(privateResponse(await client.get(`/contacts/share-preview/${source.kind}/${source.id}`, { signal, timeout: 15000 })))
}
export function decodeClients(value: unknown, page: number): AssignedClientPage {
  const row = object(value); exact(row, ['items', 'total', 'page', 'page_size'])
  if (!Array.isArray(row.items) || row.items.length > 50 || !Number.isSafeInteger(row.total) || Number(row.total) < row.items.length
    || row.page !== page || row.page_size !== 50) throw new Error('Clients unavailable')
  const ids = new Set<string>()
  const items = row.items.map(value => {
    const item = object(value); exact(item, ['id', 'name', 'email', 'phone'])
    if (!uuid(item.id) || ids.has(item.id.toLowerCase())) throw new Error('Clients unavailable')
    ids.add(item.id.toLowerCase())
    return { id: item.id, ...decodeContact({ name: item.name, email: item.email, phone: item.phone }) }
  })
  return { items, total: Number(row.total), page, page_size: 50 }
}
export async function getAssignedClients(page: number, q: string, signal: AbortSignal): Promise<AssignedClientPage> {
  if (!Number.isInteger(page) || page < 1 || page > 10000 || q.length > 160) throw new Error('Clients unavailable')
  return decodeClients(privateResponse(await client.get('/realtor/clients', { params: { page, q }, signal, timeout: 15000 })), page)
}
