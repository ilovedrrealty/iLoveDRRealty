import type { ProvinceProfile } from '../data/drProvinceProfiles'
import { serializeSpatialSearch } from '../data/spatialSearch'

export type ExplorerLocale = 'en' | 'es'
export type ExplorerMetric = 'geography' | 'population' | 'density' | 'area'
export type CoastalFilter = 'all' | 'coastal' | 'inland'
export type ExplorerView = { x: number; y: number; scale: number }
export type ProvinceShape = {
  iso: string; path: string
  bounds: { west: number; south: number; east: number; north: number }
  box: { x: number; y: number; width: number; height: number }
}
export const EXPLORER_WIDTH = 1000, EXPLORER_HEIGHT = 620
export const INITIAL_EXPLORER_VIEW: ExplorerView = { x: 0, y: 0, scale: 1 }
const MAX_SCALE = 12, PADDING = 34
const validIso = (value: unknown): value is string => typeof value === 'string' && /^DO-(?:0[1-9]|[12][0-9]|3[0-2])$/.test(value)
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value))
const record = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value)
type Point = readonly [number, number]
type Polygon = Point[][]

/** All-or-nothing known-ID geometry; no labels/HTML from the raw boundary file. */
export function buildProvinceMap(input: unknown, expected: readonly string[]): ProvinceShape[] | null {
  if (!record(input) || input.type !== 'FeatureCollection' || !Array.isArray(input.features)
    || expected.length === 0 || expected.length > 32 || new Set(expected).size !== expected.length
    || !expected.every(validIso) || input.features.length !== expected.length) return null
  const seen = new Set<string>(), parsed: { iso: string; polygons: Polygon[] }[] = []
  let points = 0, west = Infinity, south = Infinity, east = -Infinity, north = -Infinity
  for (const item of input.features) {
    if (!record(item) || !record(item.properties) || !validIso(item.properties.iso)
      || !expected.includes(item.properties.iso) || seen.has(item.properties.iso) || !record(item.geometry)) return null
    const geometry = item.geometry
    const polygons = geometry.type === 'Polygon' ? [geometry.coordinates]
      : geometry.type === 'MultiPolygon' && Array.isArray(geometry.coordinates) ? geometry.coordinates : null
    if (!polygons?.length || polygons.length > 200) return null
    const safe: Polygon[] = []
    for (const polygon of polygons) {
      if (!Array.isArray(polygon) || !polygon.length || polygon.length > 100) return null
      const rings: Polygon = []
      for (const ring of polygon) {
        if (!Array.isArray(ring) || ring.length < 4 || ring.length > 10000) return null
        const coordinates: Point[] = []
        for (const point of ring) {
          if (!Array.isArray(point) || point.length < 2 || !finite(point[0]) || !finite(point[1])
            || point[0] < -73 || point[0] > -67 || point[1] < 17 || point[1] > 21 || ++points > 20000) return null
          const [lng, lat] = point
          west = Math.min(west, lng); east = Math.max(east, lng)
          south = Math.min(south, lat); north = Math.max(north, lat)
          coordinates.push([lng, lat])
        }
        if (coordinates[0][0] !== coordinates.at(-1)?.[0] || coordinates[0][1] !== coordinates.at(-1)?.[1]) return null
        rings.push(coordinates)
      }
      safe.push(rings)
    }
    seen.add(item.properties.iso); parsed.push({ iso: item.properties.iso, polygons: safe })
  }
  if (!(east > west && north > south)) return null
  // A local equirectangular display fit. Official areas/densities are NOT derived
  // from this generalized geometry, and no parcel/property coordinates are made.
  const longitudeScale = Math.cos((north + south) / 2 * Math.PI / 180)
  const scale = Math.min((EXPLORER_WIDTH - PADDING * 2) / ((east - west) * longitudeScale),
    (EXPLORER_HEIGHT - PADDING * 2) / (north - south))
  const xOffset = (EXPLORER_WIDTH - (east - west) * longitudeScale * scale) / 2
  const yOffset = (EXPLORER_HEIGHT - (north - south) * scale) / 2
  return parsed.map(item => {
    let left = Infinity, right = -Infinity, top = Infinity, bottom = -Infinity
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity
    const path = item.polygons.map(polygon => polygon.map(ring => ring.map(([lng, lat], index) => {
      const x = xOffset + (lng - west) * longitudeScale * scale, y = yOffset + (north - lat) * scale
      left = Math.min(left, x); right = Math.max(right, x); top = Math.min(top, y); bottom = Math.max(bottom, y)
      w = Math.min(w, lng); e = Math.max(e, lng); s = Math.min(s, lat); n = Math.max(n, lat)
      return `${index ? 'L' : 'M'}${x.toFixed(2)},${y.toFixed(2)}`
    }).join(' ') + 'Z').join(' ')).join(' ')
    return { iso: item.iso, path, bounds: { west: w, south: s, east: e, north: n },
      box: { x: left, y: top, width: right - left, height: bottom - top } }
  })
}

export function constrainExplorerView(view: ExplorerView): ExplorerView {
  if (!view || !finite(view.x) || !finite(view.y) || !finite(view.scale)) return { ...INITIAL_EXPLORER_VIEW }
  const scale = clamp(view.scale, 1, MAX_SCALE), margin = 70
  return { scale, x: clamp(view.x, EXPLORER_WIDTH * (1 - scale) - margin, margin),
    y: clamp(view.y, EXPLORER_HEIGHT * (1 - scale) - margin, margin) }
}

export function panExplorer(view: ExplorerView, dx: number, dy: number): ExplorerView {
  const current = constrainExplorerView(view)
  return finite(dx) && finite(dy) ? constrainExplorerView({ ...current, x: current.x + dx, y: current.y + dy }) : current
}

export function zoomExplorer(view: ExplorerView, factor: number, anchor = { x: EXPLORER_WIDTH / 2, y: EXPLORER_HEIGHT / 2 }): ExplorerView {
  const current = constrainExplorerView(view)
  if (!finite(factor) || factor <= 0 || !finite(anchor.x) || !finite(anchor.y)) return current
  const scale = clamp(current.scale * factor, 1, MAX_SCALE), ratio = scale / current.scale
  return constrainExplorerView({ scale, x: anchor.x - (anchor.x - current.x) * ratio,
    y: anchor.y - (anchor.y - current.y) * ratio })
}

export function focusProvince(shape: ProvinceShape): ExplorerView {
  const b = shape?.box
  if (!b || ![b.x, b.y, b.width, b.height].every(finite) || b.width <= 0 || b.height <= 0) return { ...INITIAL_EXPLORER_VIEW }
  const scale = clamp(Math.min(EXPLORER_WIDTH / (b.width + 140), EXPLORER_HEIGHT / (b.height + 100)), 1, 8)
  return constrainExplorerView({ scale, x: EXPLORER_WIDTH / 2 - (b.x + b.width / 2) * scale,
    y: EXPLORER_HEIGHT / 2 - (b.y + b.height / 2) * scale })
}

export function explorerMetricValue(profile: ProvinceProfile, metric: ExplorerMetric): number | null {
  const value = metric === 'population' ? profile.population : metric === 'area' ? profile.areaKm2 : metric === 'density' ? profile.densityPerKm2 : null
  return finite(value) && value >= 0 ? value : null
}

export function explorerRank(profiles: readonly ProvinceProfile[], iso: string, metric: ExplorerMetric): number | null {
  const selected = profiles.find(profile => profile.iso === iso), value = selected && explorerMetricValue(selected, metric)
  return value === undefined || value === null ? null : 1 + profiles.filter(profile => {
    const other = explorerMetricValue(profile, metric); return other !== null && other > value
  }).length
}

export function normalizeProvinceSearch(value: string): string {
  return value.slice(0, 120).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim()
}

export function filterProvinces(profiles: readonly ProvinceProfile[], query: string, region: string, coastal: CoastalFilter): ProvinceProfile[] {
  const search = normalizeProvinceSearch(query)
  return profiles.filter(profile => (!region || profile.region === region)
    && (!search || normalizeProvinceSearch(`${profile.name} ${profile.region}`).includes(search))
    && (coastal === 'all' || coastal === 'coastal' && profile.coastal === true || coastal === 'inland' && profile.coastal === false))
}

export function readProvinceQuery(search: string): { iso: string | null; invalid: boolean } {
  if (typeof search !== 'string' || search.length > 2048) return { iso: null, invalid: true }
  const values = new URLSearchParams(search).getAll('province')
  return !values.length ? { iso: null, invalid: false } : values.length === 1 && validIso(values[0])
    ? { iso: values[0], invalid: false } : { iso: null, invalid: true }
}

export function provinceExplorerPath(iso: string | null, locale: ExplorerLocale): string | null {
  if (locale !== 'en' && locale !== 'es' || iso !== null && !validIso(iso)) return null
  const path = locale === 'es' ? '/es/explore/' : '/explore/'
  return iso === null ? path : `${path}?province=${iso}`
}

export function provinceShareUrl(iso: string, locale: ExplorerLocale): string | null {
  const path = validIso(iso) && provinceExplorerPath(iso, locale)
  return path ? `https://ilovedrrealty.com${path}` : null
}

export function provinceWhatsAppUrl(iso: string, locale: ExplorerLocale): string | null {
  const url = provinceShareUrl(iso, locale)
  return url ? `https://wa.me/?text=${encodeURIComponent((locale === 'es' ? 'Explora esta provincia: ' : 'Explore this province: ') + url)}` : null
}

/** The real Search contract accepts a polygon, not province/city equivalence.
 * A four-vertex bounding rectangle is explicitly labelled as approximate in UI.
 */
export function provincePropertyAreaPath(shape: ProvinceShape, purpose: 'sale' | 'rent'): string | null {
  const b = shape?.bounds
  if (!b || !validIso(shape.iso) || !['sale', 'rent'].includes(purpose)
    || ![b.west, b.south, b.east, b.north].every(finite) || b.west >= b.east || b.south >= b.north
    || b.west < -73 || b.east > -67 || b.south < 17 || b.north > 21) return null
  const spatial = serializeSpatialSearch({ kind: 'polygon', vertices: [
    { lat: b.south, lng: b.west }, { lat: b.south, lng: b.east },
    { lat: b.north, lng: b.east }, { lat: b.north, lng: b.west },
  ] })
  if (!spatial) return null
  const params = new URLSearchParams({ spatial })
  if (purpose === 'rent') params.set('purpose', 'rent')
  return `/search/?${params}`
}
