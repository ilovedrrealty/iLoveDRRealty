import provenance from '../data/drAreaSources.json'
import { AREA_VERSION, CANONICAL_AREAS, areaById, type AreaLevel } from './canonicalAreas'
import { readBoundedJSON } from '../api/areaInventory'

export type Point = Readonly<{ x: number; y: number }>
export type AreaShape = Readonly<{ id: string; path: string; box: { x: number; y: number; width: number; height: number }; label: Point }>
export type AreaDisplay = Readonly<{ level: AreaLevel; shapes: readonly AreaShape[] }>
export type LocalView = Readonly<{ x: number; y: number; scale: number }>
type Coordinate = readonly [number, number]
const WIDTH = 1000, HEIGHT = 620
const files = { 2: 'provinces-v1.json', 3: 'municipalities-v1.json', 4: 'local-units-v1.json' } as const
const loaded = new Map<AreaLevel, AreaDisplay>()
const finite = (n: unknown): n is number => typeof n === 'number' && Number.isFinite(n)
const record = (v: unknown): v is Record<string, unknown> => Boolean(v) && typeof v === 'object' && !Array.isArray(v)
// One fixed derived country frame keeps parent and child shapes aligned.
const frame = { west: -72.05, south: 17.4, east: -68.25, north: 20.0 }
export function projectAreaPoint(point: Coordinate): Point {
  const scale = Math.min(952 / (frame.east - frame.west), 572 / (frame.north - frame.south))
  return { x: (WIDTH - (frame.east - frame.west) * scale) / 2 + (point[0] - frame.west) * scale,
    y: (HEIGHT - (frame.north - frame.south) * scale) / 2 + (frame.north - point[1]) * scale }
}
function interiorLabel(rings: readonly (readonly Point[])[]): Point {
  const outer = rings[0], xs = outer.map(p => p.x), ys = outer.map(p => p.y)
  const top = Math.min(...ys), bottom = Math.max(...ys)
  let best = { width: -1, x: outer[0].x, y: outer[0].y }
  for (const fraction of [0.5, 0.35, 0.65]) {
    const y = top + (bottom - top) * fraction, crossings: number[] = []
    for (const ring of rings) for (let i = 1; i < ring.length; i++) {
      const a = ring[i - 1], b = ring[i]
      if ((a.y > y) !== (b.y > y)) crossings.push(a.x + (y - a.y) * (b.x - a.x) / (b.y - a.y))
    }
    crossings.sort((a, b) => a - b)
    for (let i = 1; i < crossings.length; i += 2) if (crossings[i] - crossings[i - 1] > best.width)
      best = { width: crossings[i] - crossings[i - 1], x: (crossings[i] + crossings[i - 1]) / 2, y }
  }
  return { x: Math.max(Math.min(...xs), Math.min(Math.max(...xs), best.x)), y: best.y }
}
export function parseAreaDisplay(value: unknown, level: AreaLevel): AreaDisplay {
  if (!record(value) || value.type !== 'FeatureCollection' || value.version !== AREA_VERSION || value.level !== level || value.generalized !== true || !Array.isArray(value.features)) throw new Error('AREA_GEOMETRY_UNAVAILABLE')
  const expected = CANONICAL_AREAS.filter(area => area.level === level), seen = new Set<string>(), shapes: AreaShape[] = []
  let total = 0
  if (value.features.length !== expected.length) throw new Error('AREA_GEOMETRY_UNAVAILABLE')
  for (const feature of value.features) {
    if (!record(feature) || feature.type !== 'Feature' || !record(feature.properties) || !record(feature.geometry)) throw new Error('AREA_GEOMETRY_UNAVAILABLE')
    const id = feature.properties.area_id, area = typeof id === 'string' ? areaById(id) : null
    if (!area || area.level !== level || seen.has(area.id)) throw new Error('AREA_GEOMETRY_UNAVAILABLE')
    seen.add(area.id)
    const geometry = feature.geometry, coordinates = geometry.coordinates
    if (!Array.isArray(coordinates) || !['Polygon', 'MultiPolygon'].includes(String(geometry.type))) throw new Error('AREA_GEOMETRY_UNAVAILABLE')
    const polygons = geometry.type === 'Polygon' ? [coordinates] : coordinates
    const all: Point[] = [], paths: string[] = []
    let largest = -1, label: Point | null = null
    for (const polygon of polygons) {
      if (!Array.isArray(polygon) || !polygon.length || polygon.length > 100) throw new Error('AREA_GEOMETRY_UNAVAILABLE')
      const rings: Point[][] = []
      for (const ring of polygon) {
        if (!Array.isArray(ring) || ring.length < 4 || ring.length > 10000) throw new Error('AREA_GEOMETRY_UNAVAILABLE')
        total += ring.length
        if (total > 40000) throw new Error('AREA_GEOMETRY_UNAVAILABLE')
        const points = ring.map((p: unknown) => {
          if (!Array.isArray(p) || p.length !== 2 || !finite(p[0]) || !finite(p[1]) || p[0] < -73 || p[0] > -68 || p[1] < 17 || p[1] > 21) throw new Error('AREA_GEOMETRY_UNAVAILABLE')
          return projectAreaPoint(p as unknown as Coordinate)
        })
        if (points[0].x !== points.at(-1)!.x || points[0].y !== points.at(-1)!.y) throw new Error('AREA_GEOMETRY_UNAVAILABLE')
        rings.push(points); all.push(...points)
        paths.push(points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' ') + 'Z')
      }
      const first = rings[0], size = Math.abs(first.reduce((sum, p, i) => i ? sum + first[i - 1].x * p.y - p.x * first[i - 1].y : sum, 0))
      if (size > largest) { largest = size; label = interiorLabel(rings) }
    }
    if (!all.length || !label) throw new Error('AREA_GEOMETRY_UNAVAILABLE')
    const xs = all.map(p => p.x), ys = all.map(p => p.y), x = Math.min(...xs), y = Math.min(...ys)
    shapes.push({ id: area.id, path: paths.join(' '), box: { x, y, width: Math.max(...xs) - x, height: Math.max(...ys) - y }, label })
  }
  return { level, shapes }
}
export async function loadAreaDisplay(level: AreaLevel, signal?: AbortSignal): Promise<AreaDisplay> {
  const previous = loaded.get(level)
  if (previous) return previous
  const result = parseAreaDisplay(await readBoundedJSON(await fetch(`/data/area-explorer/${files[level]}`, { signal, credentials: 'omit', cache: 'force-cache' }), 2097152), level)
  if (!signal?.aborted) loaded.set(level, result)
  return result
}
export function fitAreaShapes(shapes: readonly AreaShape[]): LocalView {
  if (!shapes.length) return { x: 0, y: 0, scale: 1 }
  const left = Math.min(...shapes.map(s => s.box.x)), top = Math.min(...shapes.map(s => s.box.y))
  const right = Math.max(...shapes.map(s => s.box.x + s.box.width)), bottom = Math.max(...shapes.map(s => s.box.y + s.box.height))
  const scale = Math.max(1, Math.min(120, 920 / Math.max(0.1, right - left), 540 / Math.max(0.1, bottom - top)))
  return { x: WIDTH / 2 - (left + right) / 2 * scale, y: HEIGHT / 2 - (top + bottom) / 2 * scale, scale }
}
export function localZoom(view: LocalView, ratio: number, anchor: Point = { x: WIDTH / 2, y: HEIGHT / 2 }): LocalView {
  if (![view.x, view.y, view.scale, ratio, anchor.x, anchor.y].every(Number.isFinite) || ratio <= 0) return view
  const scale = Math.max(1, Math.min(120, view.scale * ratio)), factor = scale / view.scale
  return { x: anchor.x - (anchor.x - view.x) * factor, y: anchor.y - (anchor.y - view.y) * factor, scale }
}
export function localPan(view: LocalView, dx: number, dy: number): LocalView {
  if (![dx, dy].every(Number.isFinite)) return view
  return { ...view, x: Math.max(-120000, Math.min(120000, view.x + dx)), y: Math.max(-74400, Math.min(74400, view.y + dy)) }
}
export function visibleAreaLabels(shapes: readonly AreaShape[], names: ReadonlyMap<string, string>, view: LocalView, pixelWidth: number, priority: readonly string[] = []): readonly { id: string; point: Point; fontSize: number }[] {
  const unit = Math.max(0.2, pixelWidth / WIDTH), fontSize = 12 / (unit * view.scale), used: { x: number; y: number; width: number; height: number }[] = [], result = []
  for (const shape of [...shapes].sort((a, b) => Number(priority.includes(b.id)) - Number(priority.includes(a.id)) || b.box.width * b.box.height - a.box.width * a.box.height)) {
    const name = names.get(shape.id) ?? '', width = Math.min(190, name.length * 6.1), height = 16
    const x = (shape.label.x * view.scale + view.x) * unit, y = (shape.label.y * view.scale + view.y) * unit
    const box = { x: x - width / 2, y: y - height / 2, width, height }
    if (!name || box.x < 6 || box.y < 6 || box.x + width > pixelWidth - 6 || box.y + height > HEIGHT * unit - 6 || used.some(p => box.x < p.x + p.width + 6 && box.x + width + 6 > p.x && box.y < p.y + p.height + 4 && box.y + height + 4 > p.y)) continue
    used.push(box); result.push({ id: shape.id, point: shape.label, fontSize })
  }
  return result
}
export const areaSourceNote = (locale: 'en' | 'es') => provenance.caution[locale]
