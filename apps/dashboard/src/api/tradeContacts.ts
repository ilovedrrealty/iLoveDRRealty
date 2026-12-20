import client from './axios'
import type { DirectoryLocationFilters } from './directoryMaps'

export const TRADE_CONTACT_BATCH_LIMIT = 250
export const TRADE_CONTACT_FILE_LIMIT = 512 * 1024
export const TRADE_CONTACT_PAGE_SIZE = 50
export const tradeContactFilterLimits = { q: 160, category: 160, subtype: 160, province: 160, locality: 160, service_area: 320 } as const
export const tradeVerificationStatuses = ['owner_source', 'public_source', 'official_registry'] as const
export type TradeVerificationStatus = typeof tradeVerificationStatuses[number]

export const requiredTradeContactFields = ['name', 'category', 'source_authority', 'source_url', 'verified_on'] as const
export const optionalTradeContactFields = [
  'subtype', 'province', 'locality', 'service_area', 'contact_name', 'contact_title',
  'phone', 'email', 'website', 'address', 'postal_code', 'external_id',
] as const

type RequiredTradeContactField = typeof requiredTradeContactFields[number]
type OptionalTradeContactField = typeof optionalTradeContactFields[number]

export type TradeContactEntry = Record<RequiredTradeContactField, string>
  & Partial<Record<OptionalTradeContactField, string | null>>
  & { verification_status: TradeVerificationStatus; source_details?: Record<string, string> | null }

export type TradeContact = TradeContactEntry & { id: string; source_count?: number }
export type TradeContactPage = { items: TradeContact[]; total: number }
export const TRADE_CONTACT_SOURCE_PAGE_SIZE = 20
export type TradeContactSource = TradeContactEntry & { id: string; created_at: string; updated_at: string }
export type TradeContactSourcePage = { contact_id: string; items: TradeContactSource[]; total: number; limit: number; offset: number }
export type TradeContactImport = { inserted: number; updated: number; unchanged: number }
export type TradeContactFilters = DirectoryLocationFilters & { q: string; category: string; province: string; locality: string;
  subtype?: string; service_area?: string;
  verification_status: '' | TradeVerificationStatus; contact_channel: '' | 'phone' | 'email' | 'website' | 'no_contact' }
export type TradeContactOptions = { categories: string[]; provinces: string[]; localities: string[]; subtypes: string[]; service_areas: string[] }
export type TradeContactTable = { columns: string[]; rows: { row_number: number; values: string[] }[];
  file_sha256: string; sheets: string[]; sheet: string | null; suggested_mapping: Record<string, number> }
export type TradeContactIssue = { row: number; field: string; code: 'required' | 'invalid' | 'note_limit' }
export type TradeContactPreview = { entries: TradeContactEntry[]; issues: TradeContactIssue[];
  issue_count: number; result: TradeContactImport | null; preserve_source_details: true }

const inputFields = new Set<string>([
  ...requiredTradeContactFields, ...optionalTradeContactFields, 'verification_status', 'source_details',
])

export function httpsTradeContactLink(value: string | null | undefined) {
  if (!value) return undefined
  try {
    const url = new URL(value)
    if (url.protocol === 'https:' && !url.username && !url.password) return url.href
  } catch {
    return undefined
  }
  return undefined
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function isVerificationStatus(value: unknown): value is TradeVerificationStatus {
  return tradeVerificationStatuses.some(status => status === value)
}

export function readTradeContact(value: unknown): TradeContactEntry | null {
  if (!isRecord(value) || Object.keys(value).some(key => !inputFields.has(key))) return null
  const { name, category, source_authority, source_url, verified_on, verification_status, source_details } = value
  if (typeof name !== 'string' || !name.trim() || typeof category !== 'string' || !category.trim()
    || typeof source_authority !== 'string' || !source_authority.trim()
    || typeof source_url !== 'string' || !httpsTradeContactLink(source_url.trim())
    || typeof verified_on !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(verified_on)
    || !isVerificationStatus(verification_status)) return null

  const entry: TradeContactEntry = {
    name: name.trim(), category: category.trim(), source_authority: source_authority.trim(),
    source_url: source_url.trim(), verified_on, verification_status,
  }
  for (const field of optionalTradeContactFields) {
    const raw = value[field]
    if (raw == null) continue
    if (typeof raw !== 'string') return null
    if (raw.trim()) entry[field] = raw.trim()
  }
  if (source_details != null) {
    if (!isRecord(source_details)) return null
    const details = Object.entries(source_details)
    if (details.some(([, detail]) => typeof detail !== 'string')) return null
    entry.source_details = Object.fromEntries(details) as Record<string, string>
  }
  return entry
}

type TradeContactFile = { entries: TradeContactEntry[] } | { error: 'invalid_file' | 'too_many_rows' | 'invalid_row'; row?: number }

export function readTradeContactFile(text: string): TradeContactFile {
  let parsed: unknown
  try {
    parsed = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    return { error: 'invalid_file' }
  }
  const rows = isRecord(parsed) ? parsed.entries : parsed
  if (!Array.isArray(rows) || !rows.length) return { error: 'invalid_file' }
  if (rows.length > TRADE_CONTACT_BATCH_LIMIT) return { error: 'too_many_rows' }
  const entries: TradeContactEntry[] = []
  for (const [index, row] of rows.entries()) {
    const entry = readTradeContact(row)
    if (!entry) return { error: 'invalid_row', row: index + 1 }
    entries.push(entry)
  }
  return { entries }
}

export async function listTradeContacts(filters: TradeContactFilters, offset: number, signal?: AbortSignal) {
  const { data } = await client.get<TradeContactPage>('/admin/trade-contacts', {
    params: {
      q: filters.q || undefined, category: filters.category || undefined, province: filters.province || undefined,
      locality: filters.locality || undefined, verification_status: filters.verification_status || undefined,
      contact_channel: filters.contact_channel || undefined,
      subtype: filters.subtype || undefined, service_area: filters.service_area || undefined,
      map_area: filters.map_area || undefined,
      location_status: filters.location_status && filters.location_status !== 'all' ? filters.location_status : undefined,
      limit: TRADE_CONTACT_PAGE_SIZE, offset,
    },
    signal,
  })
  return data
}

export async function importTradeContacts(entries: TradeContactEntry[], dryRun: boolean, preserveSourceDetails = false) {
  const body = { dry_run: dryRun, entries, ...(preserveSourceDetails ? { preserve_source_details: true } : {}) }
  const { data } = await client.post<TradeContactImport>('/admin/trade-contacts/import', body)
  return data
}

export async function getTradeContactOptions(signal?: AbortSignal) {
  return (await client.get<TradeContactOptions>('/admin/trade-contacts/options', { signal })).data
}

export async function getTradeContact(id: string, signal?: AbortSignal) {
  if (!/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)) throw new Error('Invalid contact identifier')
  return (await client.get<TradeContact>(`/admin/trade-contacts/${id.toLowerCase()}`, { signal })).data
}

const sourceId = (value: unknown): value is string => typeof value === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(value)
const sourceText = (value: unknown, max: number, blank = false): value is string => typeof value === 'string' && value.length <= max && (blank || !!value.trim())
function sourceUrl(value: unknown): value is string {
  if (!sourceText(value, 1400) || /[\u0000-\u0020\u007f]/.test(value)) return false
  try { const url = new URL(value); return ['http:', 'https:'].includes(url.protocol) && !!url.hostname && !url.username && !url.password } catch { return false }
}
function sourceDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value
}
function sourceTimestamp(value: unknown): value is string {
  return typeof value === 'string' && sourceDate(value.slice(0, 10))
    && /^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d(?:\.\d{1,6})?(?:Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.test(value) && Number.isFinite(Date.parse(value))
}

/** Source observations accept existing HTTP evidence, but never arbitrary keys or private account data. */
export function decodeTradeContactSources(value: unknown, contactId: string, offset: number): TradeContactSourcePage {
  const fail = (): never => { throw new Error('Source observations unavailable') }
  if (!sourceId(contactId) || !Number.isSafeInteger(offset) || offset < 0 || offset > 1000000 || !isRecord(value)) return fail()
  if (Object.keys(value).sort().join(',') !== 'contact_id,items,limit,offset,total' || value.contact_id !== contactId.toLowerCase()
    || value.limit !== TRADE_CONTACT_SOURCE_PAGE_SIZE || value.offset !== offset || !Number.isSafeInteger(value.total) || Number(value.total) < 0
    || !Array.isArray(value.items) || value.items.length !== Math.min(TRADE_CONTACT_SOURCE_PAGE_SIZE, Math.max(0, Number(value.total) - offset))) return fail()
  const ids = new Set<string>()
  const limits: Record<string, number> = { name: 240, contact_name: 240, service_area: 320, address: 500, postal_code: 24, email: 254 }
  const items = value.items.map((raw): TradeContactSource => {
    if (!isRecord(raw) || Object.keys(raw).some(key => !inputFields.has(key) && !['id', 'created_at', 'updated_at'].includes(key))
      || !sourceId(raw.id) || ids.has(raw.id.toLowerCase()) || !sourceTimestamp(raw.created_at) || !sourceTimestamp(raw.updated_at)
      || !sourceText(raw.name, 240) || !sourceText(raw.category, 160) || !sourceText(raw.source_authority, 160)
      || !sourceUrl(raw.source_url) || !sourceDate(raw.verified_on) || !isVerificationStatus(raw.verification_status)) return fail()
    const item: TradeContactSource = { id: raw.id, created_at: raw.created_at, updated_at: raw.updated_at,
      name: raw.name, category: raw.category, source_authority: raw.source_authority, source_url: raw.source_url,
      verified_on: raw.verified_on, verification_status: raw.verification_status }
    ids.add(raw.id.toLowerCase())
    for (const field of optionalTradeContactFields) {
      const text = raw[field]
      if (text == null) { if (text === null) item[field] = null; continue }
      if (field === 'website' ? !sourceUrl(text) : !sourceText(text, limits[field] ?? 160, ['service_area', 'address', 'postal_code'].includes(field))) return fail()
      item[field] = text as string
    }
    if (raw.source_details != null) {
      if (!isRecord(raw.source_details) || Object.keys(raw.source_details).length > 20
        || Object.entries(raw.source_details).some(([key, detail]) => !sourceText(key, 160) || !sourceText(detail, 1000, true))) return fail()
      item.source_details = Object.fromEntries(Object.entries(raw.source_details)) as Record<string, string>
    } else if (raw.source_details === null) item.source_details = null
    return item
  })
  return { contact_id: contactId.toLowerCase(), items, total: Number(value.total), limit: TRADE_CONTACT_SOURCE_PAGE_SIZE, offset }
}

export async function getTradeContactSources(contactId: string, offset: number, signal: AbortSignal): Promise<TradeContactSourcePage> {
  if (!sourceId(contactId) || !Number.isSafeInteger(offset) || offset < 0 || offset > 1000000) throw new Error('Source observations unavailable')
  const response = await client.get(`/admin/trade-contacts/${contactId.toLowerCase()}/sources`, {
    params: { limit: TRADE_CONTACT_SOURCE_PAGE_SIZE, offset }, signal, timeout: 15000,
  })
  if (response.status !== 200 || !String(response.headers['cache-control'] ?? '').split(',').some(part => part.trim().toLowerCase() === 'no-store')) throw new Error('Source observations unavailable')
  return decodeTradeContactSources(response.data, contactId, offset)
}

export async function analyzeTradeContactFile(file: File, sheet?: string, delimiter = 'auto', signal?: AbortSignal) {
  const data = new FormData()
  data.append('file', file)
  if (sheet) data.append('sheet', sheet)
  data.append('delimiter', delimiter)
  return (await client.post<TradeContactTable>('/admin/trade-contacts/preview-file', data, { signal, timeout: 15000 })).data
}

export async function previewTradeContactMapping(table: TradeContactTable, mapping: Record<string, number>,
  defaults: Record<string, string>, signal?: AbortSignal) {
  return (await client.post<TradeContactPreview>('/admin/trade-contacts/preview-mapping', { table, mapping, defaults },
    { signal, timeout: 15000 })).data
}
