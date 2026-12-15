/** Opaque continuity only: never store guest contact fields or notes in the browser. */
export type ViewingPayload = {
  listing_id: string; contact_source: 'guest' | 'profile'; tracking: Record<string, unknown>
  name?: string; email?: string; phone?: string; note?: string; profile_user_id?: string
  mode?: 'in_person' | 'virtual'; preferred_at?: string
}
export type ViewingReceipt = { id: string; status: string; viewing_request_registered: true; measurement?: unknown }
export interface ViewingStorage { getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem(key: string): void }
export class ViewingRequestError extends Error {
  constructor(public code: 'invalid' | 'unavailable' | 'locked' | 'access' | 'unknown', public safeToEdit = false) { super(code) }
}
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/
export function viewingReceipt(value: unknown): ViewingReceipt {
  const v = value as Partial<ViewingReceipt> | null
  if (!v || typeof v.id !== 'string' || !uuid.test(v.id) || typeof v.status !== 'string'
    || !['new', 'assigned', 'schedule', 'contacted', 'closed'].includes(v.status) || v.viewing_request_registered !== true) throw new ViewingRequestError('unknown')
  return v as ViewingReceipt
}
export function viewingBusiness(payload: ViewingPayload): string {
  if (!uuid.test(payload.listing_id) || !['guest', 'profile'].includes(payload.contact_source)) throw new ViewingRequestError('invalid')
  const contact = payload.contact_source === 'guest' ? { name: payload.name?.trim(), email: payload.email?.trim() || null, phone: payload.phone?.trim() || null } : {}
  if (payload.contact_source === 'profile' && (!payload.profile_user_id || !uuid.test(payload.profile_user_id) || [payload.name, payload.email, payload.phone].some(v => v !== undefined))) throw new ViewingRequestError('invalid')
  if (payload.contact_source === 'guest' && payload.profile_user_id !== undefined) throw new ViewingRequestError('invalid')
  return JSON.stringify({ listing_id: payload.listing_id, contact_source: payload.contact_source, ...(payload.contact_source === 'profile' ? { profile_user_id: payload.profile_user_id } : {}), ...contact,
    mode: payload.mode || null, preferred_at: payload.preferred_at || null, note: payload.note?.trim() || '' })
}
export function preferredViewingTime(value: string): string | undefined {
  if (!value) return undefined
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value) || !Number.isFinite(Date.parse(value + '-04:00'))) throw new ViewingRequestError('invalid')
  if (new Date(Date.parse(value + '-04:00') - 4 * 3600000).toISOString().slice(0, 16) !== value) throw new ViewingRequestError('invalid')
  return value + ':00-04:00'
}
type Saved = { version: 1; request_id: string; digest: string; receipt: { id: string; status: string; viewing_request_registered: true } | null }
export class ViewingRequestAttempt {
  readonly key: string
  private inFlight: Promise<ViewingReceipt> | null = null
  constructor(readonly scope: string, readonly listingId: string, private storage: () => ViewingStorage,
    private wire: (id: string, payload: ViewingPayload) => Promise<ViewingReceipt>,
    private hash: (value: string) => Promise<string>, private makeId: () => string) {
    if (!uuid.test(listingId) || scope !== 'guest' && !(scope.startsWith('profile:') && uuid.test(scope.slice(8)))) throw new ViewingRequestError('invalid')
    this.key = 'ildr:viewing-request:v1:' + scope + ':' + listingId
  }
  saved(): Saved | null {
    try {
      const raw = this.storage().getItem(this.key)
      if (raw === null) return null
      if (raw.length > 500) throw new Error()
      const v = JSON.parse(raw) as Saved
      if (Object.keys(v).sort().join(',') !== 'digest,receipt,request_id,version' || v.version !== 1 || !uuid.test(v.request_id)
        || typeof v.digest !== 'string' || !/^[a-f0-9]{64}$/.test(v.digest)) throw new Error()
      if (v.receipt !== null) viewingReceipt(v.receipt)
      return v
    } catch { throw new ViewingRequestError('unavailable') }
  }
  async submit(payload: ViewingPayload): Promise<ViewingReceipt> {
    if (payload.listing_id !== this.listingId || (payload.contact_source === 'profile') !== this.scope.startsWith('profile:')) throw new ViewingRequestError('invalid')
    if (payload.contact_source === 'profile' && this.scope !== 'profile:' + payload.profile_user_id) throw new ViewingRequestError('access')
    const digest = await this.hash(viewingBusiness(payload))
    if (!/^[a-f0-9]{64}$/.test(digest)) throw new ViewingRequestError('unavailable')
    let prior = this.saved()
    if (prior && prior.digest !== digest) throw new ViewingRequestError('locked')
    if (prior?.receipt) return viewingReceipt(prior.receipt)
    if (this.inFlight) return this.inFlight
    if (!prior) {
      const id = this.makeId()
      if (!uuid.test(id)) throw new ViewingRequestError('unavailable')
      prior = { version: 1, request_id: id, digest, receipt: null }
      try { this.storage().setItem(this.key, JSON.stringify(prior)) } catch { throw new ViewingRequestError('unavailable') }
    }
    const retained = prior
    const pending = Promise.resolve().then(() => this.wire(retained.request_id, payload)).then(value => {
      const receipt = viewingReceipt(value)
      const current = this.saved()
      if (!current || current.request_id !== retained.request_id || current.digest !== retained.digest) throw new ViewingRequestError('locked')
      const savedReceipt = { id: receipt.id, status: receipt.status, viewing_request_registered: true as const }
      try { this.storage().setItem(this.key, JSON.stringify({ ...retained, receipt: savedReceipt })) } catch { throw new ViewingRequestError('unknown') }
      return receipt
    }).catch(error => {
      if (error instanceof ViewingRequestError && error.safeToEdit) {
        try { const current = this.saved(); if (current?.request_id === retained.request_id && current.digest === retained.digest && current.receipt === null) this.storage().removeItem(this.key) } catch { throw new ViewingRequestError('unknown') }
      }
      throw error
    })
    this.inFlight = pending
    try { return await pending } finally { if (this.inFlight === pending) this.inFlight = null }
  }
}
export async function viewingDigest(value: string): Promise<string> {
  const bytes = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(bytes), n => n.toString(16).padStart(2, '0')).join('')
}
