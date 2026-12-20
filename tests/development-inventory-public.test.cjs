const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { test } = require('node:test')
const { renderToStaticMarkup } = require('react-dom/server')
const ts = require('typescript')

const root = path.resolve(__dirname, '..')
const landing = 'apps/landing/src'
const id = '00000000-0000-4000-8000-000000000005'
const listing = {
  id, title: 'Synthetic residence', description: 'Synthetic source content', transaction: 'sale',
  construction_status: 'completed', currency: 'DOP', price: '8437500.00', location: 'Cabarete', location_precision: 'area', status: 'active',
  images: [], share_image_url: null, bedrooms: 2, bathrooms: 2, area_sqft: 1200, tag: null, tags: [], updated_at: null,
}

function load(file, imports = {}, fetch = () => { throw new Error('Unexpected request') }) {
  const source = fs.readFileSync(path.join(root, landing, file), 'utf8')
  const module = { exports: {} }
  const { outputText, diagnostics } = ts.transpileModule(source, { fileName: file, reportDiagnostics: true, compilerOptions: {
    target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } })
  assert.deepEqual(diagnostics, [])
  vm.runInNewContext(outputText, {
    module, exports: module.exports, URL, Date, AbortSignal, fetch, process: { env: { NEXT_PUBLIC_API_URL: 'https://api.example.test/' } },
    require: name => {
      if (name === 'react/jsx-runtime') return require(name)
      assert.ok(Object.hasOwn(imports, name), name)
      return imports[name]
    },
  })
  return module.exports
}

test('public inventory uses the listing UUID without cached or authenticated reads and tolerates withdrawals', async () => {
  const calls = []
  const results = [
    { status: 200, ok: true, json: async () => ({ listing_id: id, revision: 1 }) },
    { status: 404, ok: false },
    { status: 200, ok: true, json: async () => ({ listing_id: 'unrelated-id', revision: 1 }) },
    { status: 503, ok: false },
  ]
  const api = load('api/developmentInventory.ts', {}, async (url, options) => {
    calls.push({ url, options })
    return results.shift()
  })
  const { signal } = new AbortController()
  assert.equal((await api.fetchDevelopmentInventory(id, signal)).revision, 1)
  assert.equal(await api.fetchDevelopmentInventory(id, signal), null)
  assert.equal(await api.fetchDevelopmentInventory(id, signal), null)
  await assert.rejects(api.fetchDevelopmentInventory(id, signal), /inventory unavailable/)
  for (const { url, options } of calls) {
    assert.equal(url, `https://api.example.test/listings/${id}/development`)
    assert.equal(options.signal, signal)
    assert.equal(options.credentials, 'omit')
    assert.equal(options.cache, 'no-store')
  }
})

test('a displayed availability snapshot expires at midnight in Santo Domingo and honors server unconfirmed status', () => {
  const api = load('api/developmentInventory.ts')
  const snapshot = { availability_current: true, availability_valid_through: '2026-12-09' }
  assert.equal(api.developmentAvailabilityEnd(snapshot.availability_valid_through), Date.parse('2026-12-10T04:00:00Z'))
  assert.equal(api.developmentAvailabilityCurrent(snapshot, Date.parse('2026-12-10T03:59:59.999Z')), true)
  assert.equal(api.developmentAvailabilityCurrent(snapshot, Date.parse('2026-12-10T04:00:00Z')), false)
  assert.equal(api.developmentAvailabilityCurrent({ ...snapshot, availability_current: false }, Date.parse('2026-12-09T15:00:00Z')), false)
})

test('floor plan links require HTTPS and no embedded credentials', () => {
  const api = load('api/developmentInventory.ts')
  assert.equal(api.developmentFloorPlanHref('https://example.test/developer/101.pdf'), 'https://example.test/developer/101.pdf')
  for (const value of [null, 'http://example.test/plan.pdf', '//example.test/plan.pdf', 'javascript:alert(1)', 'https://x:secret@example.test/plan.pdf']) {
    assert.equal(api.developmentFloorPlanHref(value), null)
  }
})

test('the listing route retains canonical URLs and ordinary currency while omitting static stock and undeveloped unit pricing', async () => {
  function route(item) {
    return load('app/listing/[id]/page.tsx', {
      '../../../lib/listingExport': {},
      '../../../lib/listingSeo': load('lib/listingSeo.ts', { '../data/searchLocations': load('data/searchLocations.ts', { './searchData': load('data/searchData.ts', { '../design': load('design.ts') }) }) }),
      '../../../lib/seo': load('lib/seo.ts'),
      'next/link': { __esModule: true, default: () => null },
      'next/navigation': { notFound: () => { throw new Error('Unexpected notFound for an active synthetic property') } },
      '../../../views/PropertyDetail': { __esModule: true, default: () => null },
    }, async () => ({ ok: true, json: async () => item }))
  }
  const context = { params: Promise.resolve({ id }) }
  const ordinary = route(listing)
  const metadata = await ordinary.generateMetadata(context)
  assert.equal(metadata.title.absolute, 'Property for Sale in Cabarete, DR | 2 bd | RD$8,437,500')
  assert.ok(metadata.description.length <= 155)
  assert.ok(metadata.title.absolute.length <= 60)
  assert.equal(metadata.alternates.canonical, `https://ilovedrrealty.com/listing/${id}/`)
  const ordinaryHtml = renderToStaticMarkup(await ordinary.default(context))
  assert.match(ordinaryHtml, /"priceCurrency":"DOP"/)
  const structured = Array.from(ordinaryHtml.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g), ([, text]) => JSON.parse(text))
  assert.ok(structured.length >= 1)
  assert.doesNotMatch(JSON.stringify(structured), /InStock|availability/)
  // An uncatalogued locality is not a reason to discard approved listing
  // content. Only its free-form area label is omitted; hidden precision still
  // suppresses title/body and cannot become indexable from generic copy.
  for (const location_precision of ['area', 'exact']) {
    const description = 'Approved inland description. ' + Array.from({ length: 110 }, (_, i) => `sourceword${i}`).join(' ')
    const uncatalogued = { ...listing, location_precision, location: 'UNCATALOGUED_RAW_AREA_CANARY',
      title: 'Approved inland residence', description, images: ['https://owned.example.invalid/photo.jpg'] }
    const publicRoute = route(uncatalogued)
    const publicMetadata = await publicRoute.generateMetadata(context)
    const publicHtml = renderToStaticMarkup(await publicRoute.default(context))
    assert.ok(publicHtml.includes(uncatalogued.title) && publicHtml.includes(description))
    assert.ok(!JSON.stringify(publicMetadata).includes(uncatalogued.location) && !publicHtml.includes(uncatalogued.location))
    assert.notEqual(publicMetadata.robots?.index, false, 'A reviewed public locality need not be in the search catalog to be indexable')
    assert.doesNotMatch(publicHtml, /addressLocality/)
    const hiddenRoute = route({ ...uncatalogued, location_precision: 'hidden' })
    const hiddenMetadata = await hiddenRoute.generateMetadata(context)
    const hiddenHtml = renderToStaticMarkup(await hiddenRoute.default(context))
    assert.equal(hiddenMetadata.robots.index, false)
    assert.ok(!hiddenHtml.includes(uncatalogued.title) && !hiddenHtml.includes(description) && !hiddenHtml.includes(uncatalogued.location))
  }
  for (const construction_status of ['pre_construction', 'Under-Construction']) {
    const development = route({ ...listing, construction_status })
    assert.equal((await development.generateMetadata(context)).title.absolute, 'Property for Sale in Cabarete, DR | 2 bd')
    const html = renderToStaticMarkup(await development.default(context))
    assert.doesNotMatch(html, /InStock|"offers"|8437500/)
  }
})

test('development vocabulary and placeholders match in both listing locales', () => {
  const dictionaries = ['en', 'es'].map(lang => JSON.parse(fs.readFileSync(path.join(root, landing, 'locales', lang, 'property_detail.json'), 'utf8')).development)
  function describe(value) {
    if (typeof value === 'string') return Array.from(value.matchAll(/{{\s*(\w+)\s*}}/g), ([, name]) => name).sort()
    return Object.fromEntries(Object.keys(value).sort().map(key => [key, describe(value[key])]))
  }
  assert.deepEqual(describe(dictionaries[1]), describe(dictionaries[0]))
})
