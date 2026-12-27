import { AREA_VERSION, AREA_MATCH, AREA_ASSOCIATION_VERSION, validateAppliedArea, type AppliedArea, type CanonicalArea } from '../lib/canonicalAreas'

export type AreaInventory = Readonly<{ total: number; appliedArea: AppliedArea; excludedUnlocated: number; checkedAt: number }>
export async function readBoundedJSON(response: Response, maximum: number): Promise<unknown> {
  if (!response.ok || !response.body) { await response.body?.cancel(); throw new Error('AREA_READ_UNAVAILABLE') }
  const declared = response.headers.get('content-length')
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > maximum)) { await response.body.cancel(); throw new Error('AREA_READ_UNAVAILABLE') }
  const reader = response.body.getReader(), chunks: Uint8Array[] = []
  let bytes = 0
  try {
    for (;;) {
      const next = await reader.read()
      if (next.done) break
      bytes += next.value.byteLength
      if (bytes > maximum) { await reader.cancel(); throw new Error('AREA_READ_UNAVAILABLE') }
      chunks.push(next.value)
    }
  } finally { reader.releaseLock() }
  const body = new Uint8Array(bytes)
  let offset = 0
  for (const chunk of chunks) { body.set(chunk, offset); offset += chunk.byteLength }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body)) as unknown
}
export async function fetchAreaInventory(area: CanonicalArea, signal?: AbortSignal): Promise<AreaInventory> {
  const base = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'
  const url = new URL(`${base.replace(/\/$/, '')}/listings`)
  url.search = new URLSearchParams({ area_id: area.id, area_version: AREA_VERSION, area_match: AREA_MATCH, area_association_version: AREA_ASSOCIATION_VERSION, purpose: 'sale', price_currency: 'USD', page: '1', page_size: '1', include_aggregates: 'false' }).toString()
  const value = await readBoundedJSON(await fetch(url, { method: 'GET', credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal, headers: { Accept: 'application/json' } }), 262144)
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('AREA_READ_UNAVAILABLE')
  const row = value as Record<string, unknown>, appliedArea = validateAppliedArea(row.applied_area, area, AREA_MATCH)
  if (typeof row.total !== 'number' || !Number.isSafeInteger(row.total) || row.total < 0 || typeof row.spatial_excluded_unlocated !== 'number' || !Number.isSafeInteger(row.spatial_excluded_unlocated) || row.spatial_excluded_unlocated < 0) throw new Error('AREA_READ_UNAVAILABLE')
  return { total: row.total, appliedArea, excludedUnlocated: row.spatial_excluded_unlocated, checkedAt: Date.now() }
}
