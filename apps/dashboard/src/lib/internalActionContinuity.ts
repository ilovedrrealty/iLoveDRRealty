import { actionUUID, PropertyActionError } from '../api/internalAssistantActions'

export interface ActionContinuityRecord { version: 1; request_id: string; phase: 'preview-only' | 'execution-possible' }
export interface ActionContinuityStore {
  read(actor: string): ActionContinuityRecord | null
  claim(actor: string, requestId: string, phase: ActionContinuityRecord['phase']): ActionContinuityRecord
  clear(actor: string, requestId: string): void
}
export class ActionContinuityConflict extends Error {
  constructor(public readonly record: ActionContinuityRecord) { super('unresolved-action') }
}

/** Essential recovery metadata only: opaque IDs/phase, never facts/tokens/results.
 * This is a conservative client continuity aid, not an atomic cross-device lock.
 */
export function browserActionContinuity(storage: () => Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>): ActionContinuityStore {
  const key = (actor: string) => {
    if (!actionUUID(actor)) throw new PropertyActionError('unavailable')
    return 'ildr:internal-action:v1:' + actor
  }
  const read = (actor: string): ActionContinuityRecord | null => {
    try {
      const raw = storage().getItem(key(actor))
      if (raw === null) return null
      if (raw.length > 180) throw new Error()
      const value: unknown = JSON.parse(raw)
      if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error()
      const row = value as Record<string, unknown>
      if (Object.keys(row).length !== 3 || row.version !== 1 || typeof row.request_id !== 'string'
        || !actionUUID(row.request_id) || !['preview-only', 'execution-possible'].includes(row.phase as string)) throw new Error()
      return Object.freeze({ version: 1, request_id: row.request_id, phase: row.phase as ActionContinuityRecord['phase'] })
    } catch { throw new PropertyActionError('unavailable') }
  }
  return {
    read,
    claim(actor, requestId, phase) {
      if (!actionUUID(requestId) || !['preview-only', 'execution-possible'].includes(phase)) throw new PropertyActionError('invalid')
      const prior = read(actor)
      if (prior && prior.request_id !== requestId) throw new ActionContinuityConflict(prior)
      const value: ActionContinuityRecord = Object.freeze({ version: 1, request_id: requestId,
        phase: prior?.phase === 'execution-possible' ? 'execution-possible' : phase })
      try { storage().setItem(key(actor), JSON.stringify(value)) }
      catch { throw new PropertyActionError('unavailable') }
      const saved = read(actor)
      if (!saved || saved.request_id !== requestId) {
        if (saved) throw new ActionContinuityConflict(saved)
        throw new PropertyActionError('unavailable')
      }
      if (saved.phase !== value.phase) throw new PropertyActionError('unavailable')
      return saved
    },
    clear(actor, requestId) {
      const prior = read(actor)
      if (prior && prior.request_id !== requestId) throw new ActionContinuityConflict(prior)
      try { storage().removeItem(key(actor)) }
      catch { throw new PropertyActionError('unavailable') }
      const remains = read(actor)
      if (remains) throw new ActionContinuityConflict(remains)
    },
  }
}
