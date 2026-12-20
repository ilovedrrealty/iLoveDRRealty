import type { CreateProjectInput } from '../api/propertyNetwork'

const KEY = 'ildr:project-create:v1'
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/
export const PROJECT_BODY_LIFETIME_MS = 60 * 60 * 1000
export const PROJECT_CREATION_RETIRED_EVENT = 'ildr:project-create-retired'
const MAX_CHARS = 32 * 1024, MAX_ACTORS = 8
type StoragePort = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
export type ProjectCreationReference = {
  actor: string; scope: string; submission_id: string; source_kind: 'listing' | 'private'; source_id: string
  created_at: number; body: CreateProjectInput | null
}
type Ledger = { version: 1; active_scope: string; records: ProjectCreationReference[] }
export class ProjectContinuityError extends Error { constructor() { super('project-recovery-unavailable') } }
const fail = (): never => { throw new ProjectContinuityError() }
function object(value: unknown, keys: string[]): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail()
  const row = value as Record<string, unknown>
  if (Object.keys(row).length !== keys.length || keys.some(key => !Object.prototype.hasOwnProperty.call(row, key))) return fail()
  return row
}
function text(value: unknown, min: number, max: number): string {
  if (typeof value !== 'string' || [...value].length < min || [...value].length > max
    || /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(value)) return fail()
  return value
}
function uuid(value: unknown): string { return typeof value === 'string' && UUID.test(value) ? value : fail() }
function scope(value: unknown): string { return text(value, 1, 180) }
function body(value: unknown, reference: Pick<ProjectCreationReference, 'submission_id' | 'source_kind' | 'source_id'>): CreateProjectInput {
  const source = reference.source_kind === 'listing' ? 'listing_id' : 'property_id'
  const row = object(value, [source, 'submission_id', 'title', 'summary', 'property_class', 'service_category_ids'])
  if (uuid(row[source]) !== reference.source_id || uuid(row.submission_id) !== reference.submission_id) return fail()
  const propertyClass = text(row.property_class, 1, 80)
  if (!/^[a-z][a-z0-9_]*$/.test(propertyClass) || !Array.isArray(row.service_category_ids)
    || row.service_category_ids.length < 1 || row.service_category_ids.length > 12) return fail()
  const categories = row.service_category_ids.map(value => text(value, 1, 80))
  if (categories.some(value => !/^[a-z][a-z0-9_]*$/.test(value)) || new Set(categories).size !== categories.length) return fail()
  return { [source]: reference.source_id, submission_id: reference.submission_id, title: text(row.title, 1, 180),
    summary: text(row.summary, 0, 4000), property_class: propertyClass, service_category_ids: categories }
}

/** One tab, eight unresolved actors at most. Only the current scope may retain a
 * minimal create body for one hour. Opaque unresolved references never expire or
 * become permission to start a different request. No tokens, files or responses.
 */
export function projectCreationContinuity(storage: () => StoragePort, now = Date.now) {
  function load(): Ledger {
    try {
      const raw = storage().getItem(KEY)
      if (raw === null) return { version: 1, active_scope: '', records: [] }
      if (raw.length > MAX_CHARS) return fail()
      const row = object(JSON.parse(raw), ['version', 'active_scope', 'records'])
      if (row.version !== 1 || typeof row.active_scope !== 'string' || row.active_scope.length > 220
        || !Array.isArray(row.records) || row.records.length > MAX_ACTORS) return fail()
      const records = row.records.map(value => {
        const item = object(value, ['actor', 'scope', 'submission_id', 'source_kind', 'source_id', 'created_at', 'body'])
        if (!['listing', 'private'].includes(item.source_kind as string) || typeof item.created_at !== 'number'
          || !Number.isSafeInteger(item.created_at) || item.created_at < 0 || item.created_at > now() + 60000) return fail()
        const reference: ProjectCreationReference = { actor: uuid(item.actor), scope: scope(item.scope),
          submission_id: uuid(item.submission_id), source_kind: item.source_kind as 'listing' | 'private',
          source_id: uuid(item.source_id), created_at: item.created_at, body: null }
        // An invalid or old private body is retired; its valid opaque sentinel remains.
        if (item.body !== null && now() - reference.created_at < PROJECT_BODY_LIFETIME_MS) {
          try { reference.body = body(item.body, reference) } catch { /* Status lookup only. */ }
        }
        return reference
      })
      if (new Set(records.map(item => item.actor)).size !== records.length
        || new Set(records.map(item => item.submission_id)).size !== records.length) return fail()
      return { version: 1, active_scope: row.active_scope, records }
    } catch { return fail() }
  }
  function write(ledger: Ledger) {
    try {
      const raw = JSON.stringify(ledger)
      if (raw.length > MAX_CHARS) return fail()
      storage().setItem(KEY, raw)
      if (storage().getItem(KEY) !== raw) return fail()
    } catch { return fail() }
  }
  function enter(actor: string, context: string): Ledger {
    uuid(actor); scope(context)
    const ledger = load(), active = actor + ':' + context
    // Actor/role/source-context changes retire text even if that actor returns later.
    // Inconsistent cross-actor body records are never rendered from browser storage.
    ledger.records.forEach(record => {
      if (ledger.active_scope !== active || record.actor !== actor || record.scope !== context) record.body = null
    })
    ledger.active_scope = active
    write(ledger) // Also removes expired/invalid private bodies from the stored bytes.
    return ledger
  }
  return {
    read(actor: string, context: string): ProjectCreationReference | null {
      return enter(actor, context).records.find(item => item.actor === actor) ?? null
    },
    claim(actor: string, context: string, input: CreateProjectInput): ProjectCreationReference {
      const ledger = enter(actor, context)
      if (ledger.records.some(item => item.actor === actor) || ledger.records.length >= MAX_ACTORS) return fail()
      const reference: ProjectCreationReference = { actor, scope: context, submission_id: uuid(input.submission_id),
        source_kind: input.property_id ? 'private' : 'listing', source_id: uuid(input.property_id ?? input.listing_id), created_at: now(), body: null }
      reference.body = body(input, reference)
      ledger.records.push(reference); write(ledger)
      return reference
    },
    clear(actor: string, submissionId: string) {
      const ledger = load(), record = ledger.records.find(item => item.actor === uuid(actor))
      if (!record || record.submission_id !== uuid(submissionId)) return fail()
      ledger.records = ledger.records.filter(item => item !== record); write(ledger)
    },
    retireBodies() {
      const ledger = load(); ledger.records.forEach(record => { record.body = null }); ledger.active_scope = ''; write(ledger)
    },
  }
}

/** Called on deliberate logout; unresolved opaque references remain recoverable. */
export function retireProjectCreationBodies() {
  try { projectCreationContinuity(() => window.sessionStorage).retireBodies() } catch { /* Storage is unavailable; never resend. */ }
  // sessionStorage does not send a storage event back to the current document.
  // Clear mounted private state even if persistence failed or logout is pending.
  window.dispatchEvent(new Event(PROJECT_CREATION_RETIRED_EVENT))
}
