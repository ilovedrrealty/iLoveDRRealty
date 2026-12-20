const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')

const source = fs.readFileSync(path.join(__dirname, '../apps/dashboard/src/lib/directoryMapGeometry.ts'), 'utf8')
const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } })
const exports_ = {}
vm.runInNewContext(compiled.outputText, { exports: exports_, Number, Math })
const { directoryMapViews, constrainMapBounds, zoomMapBounds, panMapBounds, fitMapAreas, mapPoint } = exports_
const clone = value => JSON.parse(JSON.stringify(value))
const span = bounds => [bounds.east - bounds.west, bounds.north - bounds.south]
function finiteBounds(value) {
  for (const key of ['west', 'east', 'south', 'north']) assert(Number.isFinite(value[key]), key)
  assert(value.east > value.west && value.north > value.south)
  assert(value.west >= -180 && value.east <= 180 && value.south >= -90 && value.north <= 90)
}
function near(actual, expected) { assert(Math.abs(actual - expected) < 1e-9, `${actual} != ${expected}`) }

test('zoom preserves center, supports reversal and keeps projected reference coordinates aligned', () => {
  const initial = directoryMapViews.dominican_republic
  const unchanged = clone(initial)
  const zoomed = zoomMapBounds(initial, .5)
  finiteBounds(zoomed)
  near(span(zoomed)[0], span(initial)[0] / 2); near(span(zoomed)[1], span(initial)[1] / 2)
  const center = [(initial.north + initial.south) / 2, (initial.east + initial.west) / 2]
  const point = mapPoint(...center, zoomed)
  near(point.left, 50); near(point.top, 50)
  const restored = zoomMapBounds(zoomed, 2)
  for (const key of ['west', 'east', 'south', 'north']) near(restored[key], initial[key])
  assert.deepEqual(clone(initial), unchanged)
})

test('off-center zoom keeps the chosen screen anchor on the same approximate reference point', () => {
  const initial = directoryMapViews.dominican_republic
  const longitude = initial.west + span(initial)[0] * .25
  const latitude = initial.north - span(initial)[1] * .75
  const zoomed = zoomMapBounds(initial, .5, .25, .75)
  const point = mapPoint(latitude, longitude, zoomed)
  near(point.left, 25); near(point.top, 75)
})

test('pan fractions move east and north in geographic coordinates without changing scale', () => {
  const initial = directoryMapViews.dominican_republic
  const moved = panMapBounds(initial, .25, .25)
  finiteBounds(moved)
  near(moved.west - initial.west, span(initial)[0] / 4)
  near(moved.south - initial.south, span(initial)[1] / 4)
  near(span(moved)[0], span(initial)[0]); near(span(moved)[1], span(initial)[1])
  const originalCenter = [(initial.north + initial.south) / 2, (initial.east + initial.west) / 2]
  const point = mapPoint(...originalCenter, moved)
  near(point.left, 25); near(point.top, 75)
})

test('extreme pan and repeated zoom remain finite and inside geographic limits', () => {
  let bounds = directoryMapViews.dominican_republic
  for (let step = 0; step < 80; step++) bounds = zoomMapBounds(bounds, .25)
  finiteBounds(bounds)
  assert(span(bounds).every(value => value > 0))
  bounds = panMapBounds(bounds, 1e12, -1e12); finiteBounds(bounds)
  for (let step = 0; step < 80; step++) bounds = zoomMapBounds(bounds, 4)
  finiteBounds(bounds)
  finiteBounds(panMapBounds(bounds, -1e12, 1e12))
})

test('invalid and degenerate viewport inputs cannot produce NaN or zero-area views', () => {
  for (const bounds of [
    { west: NaN, east: Infinity, south: -Infinity, north: NaN },
    { west: 3, east: 3, south: 5, north: 5 },
    { west: 500, east: 1000, south: -200, north: 200 },
    { west: 10, east: -10, south: 30, north: -30 },
  ]) finiteBounds(constrainMapBounds(bounds))
  for (const factor of [NaN, Infinity, 0, -1]) finiteBounds(zoomMapBounds(directoryMapViews.dominican_republic, factor))
})

test('fit contains all valid approximate reference points and ignores invalid coordinates', () => {
  const points = [{ latitude: 19.7517, longitude: -70.5172 }, { latitude: 19.7507, longitude: -70.4102 },
    { latitude: NaN, longitude: -70 }, { latitude: 100, longitude: 200 }]
  const fitted = fitMapAreas(points, directoryMapViews.dominican_republic)
  finiteBounds(fitted)
  for (const point of points.slice(0, 2)) {
    assert(fitted.west <= point.longitude && fitted.east >= point.longitude)
    assert(fitted.south <= point.latitude && fitted.north >= point.latitude)
    assert(mapPoint(point.latitude, point.longitude, fitted))
  }
  finiteBounds(fitMapAreas([points[0]], directoryMapViews.dominican_republic))
  assert.deepEqual(clone(fitMapAreas([], directoryMapViews.dominican_republic)), clone(directoryMapViews.dominican_republic))
})

const learningSource = fs.readFileSync(path.join(__dirname, '../apps/dashboard/src/data/learning.ts'), 'utf8')
const catalog = JSON.parse(fs.readFileSync(path.join(__dirname, '../apps/dashboard/src/data/learningCatalog.json'), 'utf8'))
const learningCompiled = ts.transpileModule(learningSource, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } })
const learning = {}
vm.runInNewContext(learningCompiled.outputText, { exports: learning, require(name) {
  assert.equal(name, './learningCatalog.json'); return { __esModule: true, default: catalog }
} })

test('buyer and seller paths exclude staff/client-management classes and retain their own practical guide', () => {
  for (const [track, own] of [['buyer', 'role-buyer-roadmap'], ['seller', 'role-seller-readiness']]) {
    const ids = learning.modulesForTrack(track).map(module => module.id)
    assert(ids.includes(own))
    for (const hidden of ['role-admin-platform-workflow', 'dr-foundations', 'dr-service-marketing', 'dr-rentals-current-law', 'dr-property-operations', 'dr-aml-payment-integrity']) assert(!ids.includes(hidden), track + ':' + hidden)
    assert(ids.length > 1 && ids.length < catalog.modules.length)
  }
})

test('realtor and all-learning paths remain available without treating a training choice as an Admin permission', () => {
  const realtor = learning.modulesForTrack('realtor').map(module => module.id)
  assert(realtor.includes('role-realtor-fieldwork'))
  assert(!realtor.includes('role-admin-platform-workflow'))
  assert.equal(learning.modulesForTrack('all').length, catalog.modules.length)
  assert(learning.modulesForTrack('all').some(module => module.id === 'role-admin-platform-workflow'))
  assert.equal(learning.learningTracks.includes('admin'), false)
  assert(learning.learningTracks.includes('all'))
  assert.deepEqual(clone(learning.searchModules('buyer', '')), clone(learning.modulesForTrack('buyer')))
})
