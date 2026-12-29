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


/** Country-only placement. Local maps deliberately keep visibleAreaLabels above. */
/** Native SVG text bounds in CSS pixels relative to its exact text origin.
 * The UI supplies the same font, weight, tspans, baseline and stroke as painted.
 */
export type CountryNativeTextBox = Readonly<{ x: number; y: number; width: number; height: number }>
export type CountryLabelFootprints = ReadonlyMap<string, CountryNativeTextBox>
export type CountryLabelVariant = Readonly<{ lines: readonly string[]; display: 'full' | 'compact' }>
export function countryLabelMeasurementKey(lines: readonly string[], fontCss: number, fontWeight: 600 | 700): string {
  return JSON.stringify([fontCss, fontWeight, lines])
}
export type CountryMapLabel = AreaMapLabel & Readonly<{
  display: 'full' | 'compact'
  leader?: Readonly<{ start: Point; end: Point }>
}>
export type CountryLabelLayout = Readonly<{
  status: 'placed' | 'infeasible' | 'invalid'
  labels: readonly CountryMapLabel[]
  unplaced: readonly string[]
  metrics: Readonly<{ fontCss: number; maxLeaderCss: number; maxOwnDistanceCss: number; compactCount: number; conflicts: number; evaluations: number; fullEvaluations: number; compactEvaluations: number; bestCompactCount: number; breakoutUpdates: number; cacheHit: boolean; insideCanvas: number }>
}>
export const COUNTRY_LABEL_POLICY = Object.freeze({ mobileFont: 10, desktopFont: 12, margin: 5, maxLeaderEm: 3, maxOwnDistanceEm: 3, candidatesPerVariant: 64, maxCandidateOffsetCss: 54, maxEvaluations: 250000, restarts: 6, iterations: 600 })
type CountryCandidate = { label: CountryMapLabel; box: LabelBox; leader?: { start: Point; end: Point }; cost: number; ownDistance: number; leaderLength: number }
type CountrySolution = { candidates: readonly CountryCandidate[]; conflicts: number; evaluations: number; fullEvaluations: number; compactEvaluations: number; breakoutUpdates: number }
const countrySolutions = new Map<string, CountrySolution>()
function countryRings(path: string): Point[][] {
  return [...path.matchAll(/M([^Z]+)Z/g)].map(m => [...m[0].matchAll(/[ML](-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/g)].map(p => ({ x: +p[1], y: +p[2] }))).filter(r => r.length >= 4)
}
function countryInside(point: Point, rings: readonly (readonly Point[])[]): boolean {
  let inside = false
  for (const ring of rings) for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > point.y) !== (b.y > point.y) && point.x < (b.x - a.x) * (point.y - a.y) / (b.y - a.y) + a.x) inside = !inside
  }
  return inside
}
function countryDistance(point: Point, rings: readonly (readonly Point[])[]): number {
  if (countryInside(point, rings)) return 0
  let distance = Infinity
  for (const ring of rings) for (let i = 1; i < ring.length; i++) {
    const a = ring[i - 1], b = ring[i], dx = b.x - a.x, dy = b.y - a.y
    const t = Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    distance = Math.min(distance, Math.hypot(point.x - a.x - t * dx, point.y - a.y - t * dy))
  }
  return distance
}
function countrySegmentCross(a: Point, b: Point, c: Point, d: Point): boolean {
  if (Math.max(a.x, b.x) < Math.min(c.x, d.x) || Math.min(a.x, b.x) > Math.max(c.x, d.x) || Math.max(a.y, b.y) < Math.min(c.y, d.y) || Math.min(a.y, b.y) > Math.max(c.y, d.y)) return false
  const cross = (p: Point, q: Point, r: Point) => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  const abC = cross(a, b, c), abD = cross(a, b, d), cdA = cross(c, d, a), cdB = cross(c, d, b)
  const on = (p: Point, q: Point, r: Point) => r.x >= Math.min(p.x, q.x) - 1e-8 && r.x <= Math.max(p.x, q.x) + 1e-8 && r.y >= Math.min(p.y, q.y) - 1e-8 && r.y <= Math.max(p.y, q.y) + 1e-8
  return abC * abD < -1e-8 && cdA * cdB < -1e-8 || Math.abs(abC) < 1e-8 && on(a, b, c) || Math.abs(abD) < 1e-8 && on(a, b, d) || Math.abs(cdA) < 1e-8 && on(c, d, a) || Math.abs(cdB) < 1e-8 && on(c, d, b)
}
function countryLineBox(line: { start: Point; end: Point }, box: LabelBox): boolean {
  if (Math.max(line.start.x, line.end.x) < box.x || Math.min(line.start.x, line.end.x) > box.x + box.width || Math.max(line.start.y, line.end.y) < box.y || Math.min(line.start.y, line.end.y) > box.y + box.height) return false
  const inside = (p: Point) => p.x > box.x && p.x < box.x + box.width && p.y > box.y && p.y < box.y + box.height
  if (inside(line.start) || inside(line.end)) return true
  const points = [{ x: box.x, y: box.y }, { x: box.x + box.width, y: box.y }, { x: box.x + box.width, y: box.y + box.height }, { x: box.x, y: box.y + box.height }]
  return points.some((p, i) => countrySegmentCross(line.start, line.end, p, points[(i + 1) % 4]))
}
function countryConflict(a: CountryCandidate, b: CountryCandidate): boolean {
  return boxesOverlap(a.box, b.box) || Boolean(a.leader && countryLineBox(a.leader, b.box)) || Boolean(b.leader && countryLineBox(b.leader, a.box))
    || Boolean(a.leader && b.leader && countrySegmentCross(a.leader.start, a.leader.end, b.leader.start, b.leader.end))
}
// Conservative broad-phase Latin advance classes; native glyph/halo admission remains separate.
function countryTextAdvance(text: string): number {
  let advance = 0
  for (const char of text.normalize('NFD').replace(/[\u0300-\u036f]/g, '')) {
    advance += 'MWmw'.includes(char) ? .95 : 'ilI '.includes(char) ? .34 : 'frtj'.includes(char) ? .42 : '.,'.includes(char) ? .3 : char === '·' ? .4 : char === char.toUpperCase() ? .75 : .6
  }
  return advance
}
export function countryLabelVariants(name: string): CountryLabelVariant[] {
  if (name === 'Santo Domingo (capital)') return [{ lines: ['Santo Domingo', 'capital · DN'], display: 'full' }, { lines: ['Capital · DN'], display: 'compact' }]
  const split = (text: string) => {
    const words = text.split(' '), pairs = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(' '), words.slice(i + 1).join(' ')])
    return pairs.sort((a, b) => Math.max(...a.map(s => s.length)) - Math.max(...b.map(s => s.length)))[0]
  }
  const result: CountryLabelVariant[] = [{ lines: [name], display: 'full' }]
  const full = split(name); if (full) result.push({ lines: full, display: 'full' })
  if (compactNames[name]) { result.push({ lines: [compactNames[name]], display: 'compact' }); const compact = split(compactNames[name]); if (compact) result.push({ lines: compact, display: 'compact' }) }
  return result
}
/** pixelWidth is the logical SVG CSS width, not its possibly narrower scrollport.
 * Supplied footprints must cover every exact variant and include native stroke.
 * The UI waits for those measurements; omitted input is an unmeasured estimate
 * retained for independent pure planning controls, never native glyph evidence.
 */
export function countryAreaLabels(shapes: readonly AreaShape[], names: ReadonlyMap<string, string>, view: LocalView, pixelWidth: number, displayHeight = HEIGHT, priority: readonly string[] = ['DO-01'], footprints?: CountryLabelFootprints): CountryLabelLayout {
  const font = pixelWidth < 640 ? 10 : 12, empty = { fontCss: font, maxLeaderCss: 0, maxOwnDistanceCss: 0, compactCount: 0, conflicts: 0, evaluations: 0, fullEvaluations: 0, compactEvaluations: 0, bestCompactCount: 0, breakoutUpdates: 0, cacheHit: false, insideCanvas: 0 }
  if (![pixelWidth, displayHeight, view.x, view.y, view.scale].every(Number.isFinite) || pixelWidth <= 0 || displayHeight <= 0 || displayHeight > 1200 || view.scale <= 0 || shapes.length > 32) return { status: 'invalid', labels: [], unplaced: [], metrics: empty }
  const entries = shapes.filter(s => names.get(s.id)).slice().sort((a, b) => a.id.localeCompare(b.id))
  if (new Set(entries.map(s => s.id)).size !== entries.length) return { status: 'invalid', labels: [], unplaced: [], metrics: empty }
  // Snapshot the supplied measurements once. Incomplete or invalid measured
  // input must never reuse an estimated solution from the same view.
  const measured = footprints === undefined ? undefined : new Map<string, CountryNativeTextBox>()
  if (footprints !== undefined) {
    if (!footprints || typeof footprints.get !== 'function') return { status: 'invalid', labels: [], unplaced: [], metrics: empty }
    for (const shape of entries) for (const variant of countryLabelVariants(names.get(shape.id)!)) {
      const key = countryLabelMeasurementKey(variant.lines, font, shape.id === 'DO-01' ? 700 : 600), box = footprints.get(key)
      if (!box || !record(box) || Object.keys(box).length !== 4 || ![box.x, box.y, box.width, box.height].every(finite) || box.width <= 0 || box.height <= 0)
        return { status: 'invalid', labels: [], unplaced: [], metrics: empty }
      const halfWidth = Math.max(-box.x, box.x + box.width), halfHeight = Math.max(-box.y, box.y + box.height)
      if (!Number.isFinite(halfWidth * 2) || !Number.isFinite(halfHeight * 2) || halfWidth <= 0 || halfHeight <= 0)
        return { status: 'invalid', labels: [], unplaced: [], metrics: empty }
      measured!.set(key, { x: box.x, y: box.y, width: box.width, height: box.height })
    }
  }
  const unit = pixelWidth / WIDTH, worldUnit = unit * view.scale, worldWidth = pixelWidth * view.scale, worldHeight = displayHeight * worldUnit
  const key = JSON.stringify([pixelWidth, displayHeight, view.scale, priority, entries.map(s => [s.id, names.get(s.id), s.path, s.label, s.box]), measured ? [...measured].sort(([a], [b]) => a.localeCompare(b)) : null])
  let solution = countrySolutions.get(key), cacheHit = Boolean(solution)
  if (!solution) {
    const options = entries.map(shape => {
      const rings = countryRings(shape.path), anchor = { x: shape.label.x * worldUnit, y: shape.label.y * worldUnit }, result: CountryCandidate[] = []
      if (!rings.length || !countryInside(shape.label, rings)) return result
      const ownDistances = new Map<string, number>()
      for (const variant of countryLabelVariants(names.get(shape.id)!)) {
        const native = measured?.get(countryLabelMeasurementKey(variant.lines, font, shape.id === 'DO-01' ? 700 : 600))
        // Keep the declared box centered on the actual text origin, containing
        // both asymmetric native extrema without guessed extra padding.
        const width = native ? Math.max(-native.x, native.x + native.width) * 2 : Math.max(...variant.lines.map(countryTextAdvance)) * font + font / 7 + 4
        const height = native ? Math.max(-native.y, native.y + native.height) * 2 : font * 1.32 + font / 7 + 2 + (variant.lines.length - 1) * font * 1.25
        const candidates: CountryCandidate[] = [], radius = Math.min(COUNTRY_LABEL_POLICY.maxCandidateOffsetCss, width / 2 + font * 3), grid = pixelWidth < 640 ? 4 : 6
        for (let dy = -Math.ceil(radius / grid) * grid; dy <= radius; dy += grid) for (let dx = -Math.ceil(radius / grid) * grid; dx <= radius; dx += grid) {
          if (Math.hypot(dx, dy) > radius) continue
          const x = anchor.x + dx, y = anchor.y + dy, point = { x: x / worldUnit, y: y / worldUnit }, box = { x: x - width / 2, y: y - height / 2, width, height }
          if (box.x < 5 || box.y < 5 || box.x + width > worldWidth - 5 || box.y + height > worldHeight - 5) continue
          const gridKey = `${dx},${dy}`
          let ownDistance = ownDistances.get(gridKey)
          if (ownDistance === undefined) { ownDistance = countryDistance(point, rings) * worldUnit; ownDistances.set(gridKey, ownDistance) }
          if (ownDistance > font * 3 + 1e-8) continue
          let leader: { start: Point; end: Point } | undefined
          if (ownDistance > 0) {
            const end = { x: Math.max(box.x, Math.min(box.x + width, anchor.x)), y: Math.max(box.y, Math.min(box.y + height, anchor.y)) }
            const exposed = Math.hypot(end.x - anchor.x, end.y - anchor.y)
            if (exposed > font * 3 + 1e-8) continue
            if (exposed > 1e-8) leader = { start: anchor, end }
          }
          const leaderLength = leader ? Math.hypot(leader.end.x - anchor.x, leader.end.y - anchor.y) : 0
          candidates.push({ box, leader, ownDistance, leaderLength, cost: Math.hypot(dx, dy) + leaderLength * 2 + (variant.display === 'compact' ? 1000 : 0) + variant.lines.length,
            label: { id: shape.id, name: names.get(shape.id)!, lines: variant.lines, display: variant.display, point, anchor: shape.label, fontSize: font / worldUnit, box,
              ...(leader ? { leader: { start: shape.label, end: { x: leader.end.x / worldUnit, y: leader.end.y / worldUnit } } } : {}) } })
        }
        candidates.sort((a, b) => a.cost - b.cost || a.box.y - b.box.y || a.box.x - b.box.x)
        const chosen = new Set(candidates.slice(0, 8))
        for (let sector = 0; sector < 8; sector++) {
          const group = candidates.filter(c => (Math.floor((Math.atan2(c.box.y + height / 2 - anchor.y, c.box.x + width / 2 - anchor.x) + Math.PI) / (Math.PI / 4)) % 8) === sector)
          for (let q = 0; q < 7 && group.length; q++) chosen.add(group[Math.round(q * (group.length - 1) / 6)])
        }
        for (const candidate of candidates) { if (chosen.size >= 64) break; chosen.add(candidate) }
        result.push(...chosen)
      }
      return result.sort((a, b) => a.cost - b.cost || a.box.y - b.box.y || a.box.x - b.box.x)
    })
    let best: CountryCandidate[] = [], bestConflicts = Infinity, evaluations = 0, fullEvaluations = 0, compactEvaluations = 0, breakoutUpdates = 0
    const conflictCounts = (selected: readonly CountryCandidate[]) => selected.map((a, i) => selected.reduce((sum, b, j) => sum + Number(i !== j && countryConflict(a, b)), 0))
    const weights = entries.map(() => entries.map(() => 1))
    if (options.every(o => o.length)) for (const compact of [false, true]) {
      const choices = options.map(o => compact ? o : o.filter(c => c.label.display === 'full'))
      if (!choices.every(o => o.length)) continue
      const stageEnd = compact ? 250000 : 125000
      for (let restart = 0; restart < 6 && evaluations < stageEnd; restart++) {
        const restartEnd = Math.min(stageEnd, evaluations + Math.ceil(125000 / 6))
        const selected = choices.map((o, i) => {
          const compactOptions = compact && (restart % 3 === 0 || (i + restart) % 2 === 0) ? o.filter(c => c.label.display === 'compact') : []
          const pool = compactOptions.length ? compactOptions : o
          return pool[restart ? (restart * 13 + i * 7) % Math.min(pool.length, 32) : 0]
        })
        let localBest = Infinity, stagnant = 0
        for (let iteration = 0; iteration < 600 && evaluations < restartEnd; iteration++) {
          const counts = conflictCounts(selected), total = counts.reduce((a, b) => a + b, 0) / 2
          if (total < bestConflicts) { bestConflicts = total; best = selected.slice() }
          if (!total) break
          if (total < localBest) { localBest = total; stagnant = 0 } else stagnant++
          if (stagnant >= 12) {
            for (let i = 0; i < selected.length; i++) for (let j = i + 1; j < selected.length; j++) if (countryConflict(selected[i], selected[j])) {
              weights[i][j] = weights[j][i] = Math.min(32, weights[i][j] + 1); breakoutUpdates++
            }
            stagnant = 0
          }
          const bad = counts.map((count, i) => ({ count, i })).filter(c => c.count).sort((a, b) => b.count - a.count || Number(priority.includes(entries[b.i].id)) - Number(priority.includes(entries[a.i].id)) || a.i - b.i)
          const index = iteration % 23 === 22 ? (iteration * 13 + restart * 7) % selected.length : bad[(iteration + restart * 7) % Math.min(bad.length, 5)].i
          let winner = selected[index], score = Infinity
          for (let j = 0; j < choices[index].length && evaluations < restartEnd; j++) {
            const candidate = choices[index][j]; evaluations++; if (compact) compactEvaluations++; else fullEvaluations++
            const conflicts = selected.reduce((sum, other, k) => sum + (k !== index && countryConflict(candidate, other) ? weights[index][k] : 0), 0)
            const value = conflicts * 100000 + candidate.cost + (candidate === selected[index] ? 30 : 0) + ((j * 31 + iteration * 13 + restart * 11) % 97)
            if (value < score) { winner = candidate; score = value }
          }
          selected[index] = winner
        }
        if (!bestConflicts) break
      }
      if (!bestConflicts) break
    }
    if (!entries.length) { best = []; bestConflicts = 0 }
    if (!bestConflicts) for (let i = 0; i < best.length; i++) if (best[i].label.display === 'compact') {
      const full = options[i].find(c => c.label.display === 'full' && best.every((other, j) => i === j || !countryConflict(c, other)))
      if (full) best[i] = full
    }
    solution = { candidates: best, conflicts: bestConflicts, evaluations, fullEvaluations, compactEvaluations, breakoutUpdates }
    if (countrySolutions.size >= 8) countrySolutions.delete(countrySolutions.keys().next().value!)
    countrySolutions.set(key, solution)
  }
  const placed = solution.conflicts === 0, labels = placed ? solution.candidates.map(c => ({ ...c.label, box: { ...c.box, x: c.box.x + view.x * unit, y: c.box.y + view.y * unit } })) : []
  return { status: placed ? 'placed' : 'infeasible', labels, unplaced: placed ? [] : entries.map(s => s.id), metrics: {
    ...empty, cacheHit, conflicts: Number.isFinite(solution.conflicts) ? solution.conflicts : entries.length, evaluations: cacheHit ? 0 : solution.evaluations,
    fullEvaluations: cacheHit ? 0 : solution.fullEvaluations, compactEvaluations: cacheHit ? 0 : solution.compactEvaluations, bestCompactCount: solution.candidates.filter(c => c.label.display === 'compact').length, breakoutUpdates: cacheHit ? 0 : solution.breakoutUpdates,
    maxLeaderCss: Math.max(0, ...solution.candidates.map(c => c.leaderLength)), maxOwnDistanceCss: Math.max(0, ...solution.candidates.map(c => c.ownDistance)),
    compactCount: placed ? labels.filter(l => l.display === 'compact').length : 0,
    insideCanvas: labels.filter(l => l.box.x >= 5 && l.box.y >= 5 && l.box.x + l.box.width <= pixelWidth - 5 && l.box.y + l.box.height <= displayHeight * unit - 5).length } }
}
