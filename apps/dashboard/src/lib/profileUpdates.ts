import { parsePhoneNumberFromString } from 'libphonenumber-js'
import type { ProfileUpdate, UserInfo } from './auth'
import { accountGuidance } from './accountOnboarding'

export type ProfileSaveCode = 'preflight' | 'rejected' | 'uncertain' | 'readback' | 'mismatch' | 'account'
export class ProfileSaveError extends Error {
  constructor(public readonly code: ProfileSaveCode, public readonly confirmationOnly = true) { super(code); this.name = 'ProfileSaveError' }
}
export interface ProfileIntent { readonly userId: string; readonly data: Readonly<ProfileUpdate>; readonly connection?: 'calendly_url' | 'paypal_email'; readonly preserveDisplayName?: boolean }
export interface ProfileTransport {
  put: (data: ProfileUpdate) => Promise<void>
  read: (signal?: AbortSignal) => Promise<UserInfo>
}
const fields = ['display_name', 'phone', 'calendly_url', 'paypal_email'] as const
const own = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key)

/** Connection actions intentionally omit every unrelated, possibly unsaved field. */
export function connectionIntent(saved: UserInfo, field: 'calendly_url' | 'paypal_email', value: string | null): ProfileIntent {
  return Object.freeze({ ...profileIntent(saved, { display_name: saved.display_name, [field]: value }), connection: field })
}
/** Older servers clear omitted optional values. Preserve only authoritative saved values there. */
export function prepareProfileIntent(intent: ProfileIntent, current: UserInfo): ProfileIntent {
  if (!current || current.id !== intent.userId || typeof current.display_name !== 'string' || !current.display_name.trim()) throw new ProfileSaveError('preflight', false)
  const state = accountGuidance(current).state
  if (state === 'unavailable') throw new ProfileSaveError('preflight', false)
  let data: ProfileUpdate = { ...intent.data }
  if (state === 'legacy') {
    const preserved: ProfileUpdate = { display_name: current.display_name }
    for (const field of ['phone', 'calendly_url', 'paypal_email'] as const) {
      if (!own(current, field) || (current[field] !== null && typeof current[field] !== 'string')) throw new ProfileSaveError('preflight', false)
      preserved[field] = current[field]
    }
    data = { ...preserved, ...data }
  }
  if (intent.connection || intent.preserveDisplayName) data.display_name = current.display_name
  return Object.freeze({ ...intent, data: Object.freeze(data) })
}
export function profileIntent(saved: UserInfo, data: ProfileUpdate): ProfileIntent {
  if (!saved.id || typeof data.display_name !== 'string' || !data.display_name.trim()
    || Object.keys(data).some(key => !fields.includes(key as typeof fields[number]))) throw new ProfileSaveError('rejected')
  const frozen: ProfileUpdate = { display_name: data.display_name.trim() }
  for (const key of fields.slice(1) as ('phone' | 'calendly_url' | 'paypal_email')[]) {
    if (!own(data, key)) continue
    const value = data[key]
    if (value !== null && typeof value !== 'string') throw new ProfileSaveError('rejected')
    frozen[key] = typeof value === 'string' ? value.trim() || null : null
  }
  return Object.freeze({ userId: saved.id, data: Object.freeze(frozen) })
}
/** Form baselines distinguish a deliberate edit from a stale, untouched mounted value. */
export function profileFormIntent(saved: UserInfo, baseline: { display_name: string; phone: string | null }, draft: { display_name: string; phone: string | null }): ProfileIntent | null {
  const nameChanged = draft.display_name.trim() !== baseline.display_name.trim()
  const phoneChanged = comparable('phone', draft.phone) !== comparable('phone', baseline.phone)
  if (!nameChanged && !phoneChanged) return null
  const intent = profileIntent(saved, { display_name: nameChanged ? draft.display_name : saved.display_name, ...(phoneChanged ? { phone: draft.phone } : {}) })
  return Object.freeze({ ...intent, preserveDisplayName: !nameChanged })
}
function comparable(key: string, value: string | null | undefined): string | null {
  if (value == null || value.trim() === '') return null
  if (key === 'phone') {
    const parsed = parsePhoneNumberFromString(value)
    return parsed?.isValid() ? parsed.number : value.trim()
  }
  if (key === 'paypal_email') {
    const at = value.lastIndexOf('@')
    return at < 0 ? value.trim() : value.slice(0, at).trim() + '@' + value.slice(at + 1).toLowerCase().trim()
  }
  return value.trim()
}
/** A retry of this function only reads. It never repeats a possibly committed write. */
export async function confirmProfileIntent(intent: ProfileIntent, read: ProfileTransport['read'], signal?: AbortSignal): Promise<UserInfo> {
  let current: UserInfo
  try { current = await read(signal) } catch { throw new ProfileSaveError('readback') }
  if (!current || current.id !== intent.userId) throw new ProfileSaveError('account')
  if (fields.some(key => own(intent.data, key) && (!own(current, key)
    || (key === 'display_name' ? typeof current[key] !== 'string' : current[key] !== null && typeof current[key] !== 'string')
    || comparable(key, current[key]) !== comparable(key, intent.data[key])))) {
    throw new ProfileSaveError('mismatch')
  }
  return current
}
export async function submitProfileIntent(intent: ProfileIntent, transport: ProfileTransport, signal?: AbortSignal,
  prepared?: (value: ProfileIntent) => boolean): Promise<UserInfo> {
  let snapshot: UserInfo
  try { snapshot = await transport.read(signal) } catch { throw new ProfileSaveError('preflight', false) }
  const effective = prepareProfileIntent(intent, snapshot)
  if (signal?.aborted || (prepared && !prepared(effective))) throw new ProfileSaveError('preflight', false)
  try { await transport.put({ ...effective.data }) }
  catch (error) {
    const status = (error as { response?: { status?: number } })?.response?.status
    const rejected = typeof status === 'number' && status >= 400 && status < 500 && status !== 408
    throw new ProfileSaveError(rejected ? 'rejected' : 'uncertain', !rejected)
  }
  return confirmProfileIntent(effective, transport.read, signal)
}
