export const CONTACT_EXPORT_LIMIT = 10000
export const CONTACT_EXPORT_SELECTION_LIMIT = 250
export const CONTACT_EXPORT_BYTES = 20 * 1024 * 1024
export type ContactExportRow = { id: string; values: Record<string, string> }
export type ContactExportPage = { items: ContactExportRow[]; total: number }
export type ContactExportColumn = { key: string; label: string }
export type ContactExportRequest = { scope: 'selected' | 'filtered'; ids: string[]; signal: AbortSignal; progress: (count: number) => void }
export class ContactExportError extends Error {
  constructor(public readonly code: 'limit' | 'changed' | 'protocol' | 'empty') { super(code) }
}

const isId = (id: unknown): id is string => typeof id === 'string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id)
const active = (signal: AbortSignal) => { if (signal.aborted) throw new DOMException('Export canceled', 'AbortError') }

/** Explicit fresh reads only. The existing server endpoints retain all access checks. */
export async function collectContactExport(request: ContactExportRequest, pageSize: number,
  page: (offset: number, signal: AbortSignal) => Promise<ContactExportPage>,
  detail: (id: string, signal: AbortSignal) => Promise<ContactExportRow>): Promise<ContactExportRow[]> {
  const rows: ContactExportRow[] = [], seen = new Set<string>()
  let collectedBytes = 0
  const add = (row: ContactExportRow) => {
    if (!row || !isId(row.id) || seen.has(row.id.toLowerCase()) || !row.values || Object.values(row.values).some(value => typeof value !== 'string')) throw new ContactExportError('changed')
    for (const value of Object.values(row.values)) {
      collectedBytes += new TextEncoder().encode(value).byteLength
      if (collectedBytes > CONTACT_EXPORT_BYTES) throw new ContactExportError('limit')
    }
    seen.add(row.id.toLowerCase()); rows.push(row)
    if (rows.length > CONTACT_EXPORT_LIMIT) throw new ContactExportError('limit')
  }
  active(request.signal)
  if (request.scope === 'selected') {
    if (!request.ids.length) throw new ContactExportError('empty')
    if (request.ids.length > CONTACT_EXPORT_SELECTION_LIMIT || request.ids.some(id => !isId(id)) || new Set(request.ids.map(id => id.toLowerCase())).size !== request.ids.length) throw new ContactExportError('limit')
    for (const id of request.ids) {
      active(request.signal)
      const row = await detail(id, request.signal)
      active(request.signal)
      if (row.id.toLowerCase() !== id.toLowerCase()) throw new ContactExportError('protocol')
      add(row); request.progress(rows.length)
    }
  } else {
    if (!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 250) throw new ContactExportError('protocol')
    let expected: number | null = null
    for (let offset = 0; expected === null || offset < expected; offset += pageSize) {
      active(request.signal)
      const next = await page(offset, request.signal)
      active(request.signal)
      if (!next || !Number.isSafeInteger(next.total) || next.total < 0 || !Array.isArray(next.items)) throw new ContactExportError('protocol')
      if (next.total > CONTACT_EXPORT_LIMIT) throw new ContactExportError('limit')
      if (expected === null) expected = next.total
      if (next.total !== expected || next.items.length !== Math.min(pageSize, expected - offset)) throw new ContactExportError('changed')
      next.items.forEach(add); request.progress(rows.length)
    }
  }
  if (!rows.length) throw new ContactExportError('empty')
  return rows
}

export function contactCSVCell(value: string): string {
  const clean = value.replace(/\u0000/g, '')
  // CSV quoting does not stop spreadsheet formulas. Preserve text with an apostrophe.
  const text = /^[\s\uFEFF]*[=+\-@]/u.test(clean) || /^[\t\r\n]/.test(clean) ? "'" + clean : clean
  return '"' + text.replace(/"/g, '""') + '"'
}

export function contactExportCSV(rows: ContactExportRow[], columns: ContactExportColumn[]): string {
  if (!rows.length || rows.length > CONTACT_EXPORT_LIMIT) throw new ContactExportError(rows.length ? 'limit' : 'empty')
  if (!columns.length || columns.length > 24 || new Set(columns.map(column => column.key)).size !== columns.length) throw new ContactExportError('protocol')
  const lines = [columns.map(column => contactCSVCell(column.label)).join(',')]
  let bytes = new TextEncoder().encode('\uFEFF' + lines[0] + '\r\n').byteLength
  for (const row of rows) {
    const line = columns.map(column => contactCSVCell(row.values[column.key] ?? '')).join(',')
    bytes += new TextEncoder().encode(line + '\r\n').byteLength
    if (bytes > CONTACT_EXPORT_BYTES) throw new ContactExportError('limit')
    lines.push(line)
  }
  return '\uFEFF' + lines.join('\r\n') + '\r\n'
}

export function toggleContactSelection(ids: string[], id: string, checked: boolean): string[] {
  if (!isId(id)) return ids
  if (!checked) return ids.filter(value => value !== id)
  return ids.includes(id) || ids.length >= CONTACT_EXPORT_SELECTION_LIMIT ? ids : [...ids, id]
}
