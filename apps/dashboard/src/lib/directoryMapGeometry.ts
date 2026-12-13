export type MapBounds = { west: number; east: number; south: number; north: number }
export const directoryMapViews: Record<'dominican_republic' | 'caribbean', MapBounds> = {
  dominican_republic: { west: -72.3, east: -68, south: 17.35, north: 20.3 },
  caribbean: { west: -75, east: -65, south: 16, north: 23 },
}
export type CountryGeometry = { type: string; coordinates: number[][][] | number[][][][] }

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

const minimumWidth = 0.04
const minimumHeight = 0.028
const maximumWidth = 360
const maximumHeight = 160
const clamp = (value: number, minimum: number, maximum: number) => Math.min(maximum, Math.max(minimum, value))

/** Keep an area-reference viewport finite and inside the geographic drawing. */
export function constrainMapBounds(bounds: MapBounds): MapBounds {
  if (![bounds.west, bounds.east, bounds.south, bounds.north].every(Number.isFinite) || bounds.east <= bounds.west || bounds.north <= bounds.south) {
    return { ...directoryMapViews.dominican_republic }
  }
  if (bounds.east - bounds.west >= minimumWidth && bounds.east - bounds.west <= maximumWidth
    && bounds.north - bounds.south >= minimumHeight && bounds.north - bounds.south <= maximumHeight
    && bounds.west >= -180 && bounds.east <= 180 && bounds.south >= -80 && bounds.north <= 80) return { ...bounds }
  const width = clamp(bounds.east - bounds.west, minimumWidth, maximumWidth)
  const height = clamp(bounds.north - bounds.south, minimumHeight, maximumHeight)
  const centerX = clamp((bounds.east + bounds.west) / 2, -180 + width / 2, 180 - width / 2)
  const centerY = clamp((bounds.north + bounds.south) / 2, -80 + height / 2, 80 - height / 2)
  return { west: centerX - width / 2, east: centerX + width / 2, south: centerY - height / 2, north: centerY + height / 2 }
}

/** factor < 1 zooms in; the normalized screen anchor stays over the same reference point. */
export function zoomMapBounds(bounds: MapBounds, factor: number, anchorX = 0.5, anchorY = 0.5): MapBounds {
  const current = constrainMapBounds(bounds)
  if (!Number.isFinite(factor) || factor <= 0 || !Number.isFinite(anchorX) || !Number.isFinite(anchorY)) return current
  const width = current.east - current.west, height = current.north - current.south
  const scale = clamp(factor, Math.max(minimumWidth / width, minimumHeight / height), Math.min(maximumWidth / width, maximumHeight / height))
  const x = clamp(anchorX, 0, 1), y = clamp(anchorY, 0, 1)
  const anchorLongitude = current.west + x * width, anchorLatitude = current.north - y * height
  return constrainMapBounds({ west: anchorLongitude - x * width * scale, east: anchorLongitude + (1 - x) * width * scale,
    north: anchorLatitude + y * height * scale, south: anchorLatitude - (1 - y) * height * scale })
}

/** Positive fractions move the viewport east and north, respectively. */
export function panMapBounds(bounds: MapBounds, eastFraction: number, northFraction: number): MapBounds {
  const current = constrainMapBounds(bounds)
  if (!Number.isFinite(eastFraction) || !Number.isFinite(northFraction)) return current
  const east = (current.east - current.west) * eastFraction, north = (current.north - current.south) * northFraction
  return constrainMapBounds({ west: current.west + east, east: current.east + east, south: current.south + north, north: current.north + north })
}

/** Fit existing approximate area references; never infer an office or an unmapped location. */
export function fitMapAreas(points: Array<{ latitude: number; longitude: number }>, fallback: MapBounds): MapBounds {
  const valid = points.filter(point => Number.isFinite(point.latitude) && Math.abs(point.latitude) <= 80
    && Number.isFinite(point.longitude) && Math.abs(point.longitude) <= 180)
  if (!valid.length) return constrainMapBounds(fallback)
  const current = constrainMapBounds(fallback), ratio = (current.east - current.west) / (current.north - current.south)
  const west = Math.min(...valid.map(point => point.longitude)), east = Math.max(...valid.map(point => point.longitude))
  const south = Math.min(...valid.map(point => point.latitude)), north = Math.max(...valid.map(point => point.latitude))
  let width = Math.max(0.3, (east - west) * 1.35), height = Math.max(0.2, (north - south) * 1.35)
  if (width / height < ratio) width = height * ratio
  else height = width / ratio
  return constrainMapBounds({ west: (west + east - width) / 2, east: (west + east + width) / 2,
    south: (south + north - height) / 2, north: (south + north + height) / 2 })
}
