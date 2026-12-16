import { areaSummaryPoints, type ListingMapData, type MapBounds } from './searchMap'

export const OVERVIEW_BOUNDS: MapBounds = { west: -72.3, east: -68, south: 17.35, north: 20.3 }
export type CountryGeometry = { type: string; coordinates: number[][][] | number[][][][] }

// Same local Natural Earth projection used by the directory. These paths are
// geography, never property coordinates or a street-level location service.
export function countryPath(geometry: CountryGeometry) {
  const polygons = geometry.type === 'Polygon' ? [geometry.coordinates as number[][][]]
    : geometry.type === 'MultiPolygon' ? geometry.coordinates as number[][][][] : []
  return polygons.map(polygon => polygon.map(ring => ring.map(([longitude, latitude], index) =>
    `${index ? 'L' : 'M'}${longitude},${-latitude}`).join(' ') + 'Z').join(' ')).join(' ')
}

export function mapPoint(latitude: number, longitude: number, bounds: MapBounds) {
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)
    || latitude < bounds.south || latitude > bounds.north || longitude < bounds.west || longitude > bounds.east) return null
  return { left: (longitude - bounds.west) / (bounds.east - bounds.west) * 100,
    top: (bounds.north - latitude) / (bounds.north - bounds.south) * 100 }
}

const clamp = (value: number, low: number, high: number) => Math.min(high, Math.max(low, value))
const MIN_WIDTH = 0.5, MIN_HEIGHT = 0.35, MAX_WIDTH = 12, MAX_HEIGHT = 8

/** Local view only. No bounds from this overview become a property search. */
export function constrainOverview(bounds: MapBounds): MapBounds {
  if (![bounds.west, bounds.east, bounds.south, bounds.north].every(Number.isFinite)
    || bounds.east <= bounds.west || bounds.north <= bounds.south) return { ...OVERVIEW_BOUNDS }
  const width = clamp(bounds.east - bounds.west, MIN_WIDTH, MAX_WIDTH)
  const height = clamp(bounds.north - bounds.south, MIN_HEIGHT, MAX_HEIGHT)
  const x = clamp((bounds.east + bounds.west) / 2, -180 + width / 2, 180 - width / 2)
  const y = clamp((bounds.north + bounds.south) / 2, -80 + height / 2, 80 - height / 2)
  return { west: x - width / 2, east: x + width / 2, south: y - height / 2, north: y + height / 2 }
}

export function zoomOverview(bounds: MapBounds, factor: number): MapBounds {
  const current = constrainOverview(bounds)
  if (!Number.isFinite(factor) || factor <= 0) return current
  const width = current.east - current.west, height = current.north - current.south
  const scale = clamp(factor, Math.max(MIN_WIDTH / width, MIN_HEIGHT / height), Math.min(MAX_WIDTH / width, MAX_HEIGHT / height))
  const x = (current.east + current.west) / 2, y = (current.north + current.south) / 2
  return constrainOverview({ west: x - width * scale / 2, east: x + width * scale / 2,
    south: y - height * scale / 2, north: y + height * scale / 2 })
}

export function panOverview(bounds: MapBounds, eastFraction: number, northFraction: number): MapBounds {
  const current = constrainOverview(bounds)
  if (!Number.isFinite(eastFraction) || !Number.isFinite(northFraction)) return current
  const east = (current.east - current.west) * eastFraction, north = (current.north - current.south) * northFraction
  return constrainOverview({ west: current.west + east, east: current.east + east,
    south: current.south + north, north: current.north + north })
}

export function overviewAreas(areas: ListingMapData['areas']) {
  // The public API returns at most 200 grouped summaries. Never reconstruct
  // missing groups from cards, saved coordinates or private review records.
  if (!Array.isArray(areas) || areas.length > 200) return []
  return areas.filter(area => area && typeof area.location === 'string'
    && Number.isSafeInteger(area.count) && area.count > 0)
}

export function overviewCoverage(areas: ListingMapData['areas']) {
  const safe = overviewAreas(areas), points = areaSummaryPoints(safe)
  const shown = points.reduce((total, area) => total + area.count, 0)
  return { areas: safe, points, shown, unknown: safe.reduce((total, area) => total + area.count, 0) - shown }
}
