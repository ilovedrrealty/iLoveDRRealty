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
/** Interior anchors from the already validated local SVG path, never property points. */
export function areaLabelAnchor(shape: Pick<AreaShape, 'path' | 'box'>): Point {
  const rings = [...shape.path.matchAll(/M([^Z]+)Z/g)].map(match => [...match[0].matchAll(/[ML](-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map(point => ({ x: Number(point[1]), y: Number(point[2]) }))).filter(ring => ring.length >= 4)
  if (!rings.length) return { x: shape.box.x + shape.box.width / 2, y: shape.box.y + shape.box.height / 2 }
  const area = (ring: readonly Point[]) => Math.abs(ring.reduce((sum, point, i) => i ? sum + ring[i - 1].x * point.y - point.x * ring[i - 1].y : sum, 0))
  const outer = rings.reduce((largest, ring) => area(ring) > area(largest) ? ring : largest)
  const inside = (point: Point) => { let result = false; for (let i = 0, previous = outer.length - 1; i < outer.length; previous = i++) { const a = outer[i], b = outer[previous]; if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) result = !result } return result }
  return interiorLabel([outer, ...rings.filter(ring => ring !== outer && inside(ring[0]))])
}
type LabelBox = Readonly<{ x: number; y: number; width: number; height: number }>
export type AreaMapLabel = Readonly<{ id: string; name: string; lines: readonly string[]; point: Point; anchor: Point; fontSize: number; box: LabelBox }>
const compactNames: Readonly<Record<string, string>> = {
  'María Trinidad Sánchez': 'M. T. Sánchez', 'Monseñor Nouel': 'M. Nouel',
  'Santiago Rodríguez': 'S. Rodríguez', 'Hermanas Mirabal': 'Hnas. Mirabal',
  'San Pedro de Macorís': 'S. P. de Macorís',
}
function labelLines(name: string, compact: boolean): readonly string[] {
  if (name === 'Santo Domingo (capital)') return ['Santo Domingo', 'capital · DN']
  const display = (compactNames[name] ?? name).replace(/ \(D\.M\.\)$/, ''), limit = compact ? 14 : 19
  if (display.length <= limit) return [display]
  const words = display.split(' '), candidates = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
  return candidates.sort((a, b) => Math.max(...a.map(s => s.length)) - Math.max(...b.map(s => s.length)))[0] ?? [display]
}
const boxesOverlap = (a: LabelBox, b: LabelBox) => a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y
/**
 * Place every on-screen area label. Crowded names move to a nearby callout;
 * collision avoidance never silently removes a province. All layout is in CSS
 * pixels, then converted back into map coordinates for the existing pan/zoom.
 */
export function visibleAreaLabels(shapes: readonly AreaShape[], names: ReadonlyMap<string, string>, view: LocalView, pixelWidth: number, priority: readonly string[] = [], displayHeight = HEIGHT): readonly AreaMapLabel[] {
  if (![pixelWidth, view.x, view.y, view.scale, displayHeight].every(Number.isFinite) || pixelWidth <= 0 || view.scale <= 0 || displayHeight <= 0 || displayHeight > 1200) return []
  const unit = Math.max(0.2, pixelWidth / WIDTH), canvasHeight = displayHeight * unit, compact = pixelWidth < 640
  const cssFont = compact ? 10 : 12, margin = 5, used: LabelBox[] = [], result: AreaMapLabel[] = []
  const entries = shapes.filter(shape => names.get(shape.id)).map(shape => { const lines = labelLines(names.get(shape.id)!, compact); return { shape, footprint: Math.max(...lines.map(line => line.length)) * (lines.length === 1 ? 1 : 1.9), x: (shape.label.x * view.scale + view.x) * unit, y: (shape.label.y * view.scale + view.y) * unit } })
    .filter(item => item.x >= 0 && item.x <= pixelWidth && item.y >= 0 && item.y <= canvasHeight)
    .sort((a, b) => Number(priority.includes(b.shape.id)) - Number(priority.includes(a.shape.id)) || b.footprint - a.footprint || a.shape.box.width * a.shape.box.height - b.shape.box.width * b.shape.box.height || a.shape.id.localeCompare(b.shape.id))
  for (const { shape, x, y } of entries) {
    const name = names.get(shape.id)!, lines = labelLines(name, compact)
    // Conservative glyph/halo padding is independently checked against real SVG text.
    const width = Math.min(pixelWidth - margin * 2, Math.max(...lines.map(line => line.length)) * cssFont * 0.68 + 12)
    const height = cssFont * (lines.length === 1 ? 1.5 : 2.8) + 6
    const boxAt = (cx: number, cy: number): LabelBox => ({ x: cx - width / 2, y: cy - height / 2, width, height })
    const inFrame = (box: LabelBox) => box.x >= margin && box.y >= margin && box.x + box.width <= pixelWidth - margin && box.y + box.height <= canvasHeight - margin
    const available = (box: LabelBox) => inFrame(box) && !used.some(previous => boxesOverlap(box, previous))
    let chosen: LabelBox | null = null
    // Try the true area anchor first, followed by bounded nearby offsets.
    const offsets: Point[] = [{ x: 0, y: 0 }]
    for (const distance of [16, 28, 42, 58, 78, 100, 128, 160]) for (let step = 0; step < 16; step++) {
      const angle = step * Math.PI / 8
      offsets.push({ x: Math.cos(angle) * distance, y: Math.sin(angle) * distance })
    }
    for (const offset of offsets) {
      const candidate = boxAt(x + offset.x, y + offset.y)
      if (available(candidate)) { chosen = candidate; break }
    }
    // Narrow screens can require water-side callouts farther from the shape.
    if (!chosen) {
      let nearest = Infinity
      for (let cy = margin + height / 2; cy <= canvasHeight - margin - height / 2; cy += 5) for (let cx = margin + width / 2; cx <= pixelWidth - margin - width / 2; cx += 5) {
        const distance = (cx - x) ** 2 + (cy - y) ** 2
        if (distance < nearest) { const candidate = boxAt(cx, cy); if (available(candidate)) { chosen = candidate; nearest = distance } }
      }
    }
    // On unusually tiny canvases retain the name instead of deleting it.
    chosen ??= boxAt(Math.max(margin + width / 2, Math.min(pixelWidth - margin - width / 2, x)), Math.max(margin + height / 2, Math.min(canvasHeight - margin - height / 2, y)))
    used.push(chosen)
    result.push({ id: shape.id, name, lines, anchor: shape.label, point: { x: ((chosen.x + width / 2) / unit - view.x) / view.scale, y: ((chosen.y + height / 2) / unit - view.y) / view.scale }, fontSize: cssFont / (unit * view.scale), box: chosen })
  }
  return result
}
export const areaSourceNote = (locale: 'en' | 'es') => provenance.caution[locale]
