// Actual bundled translations, i18next and React SSR. No browser, provider or API is contacted.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { Writable } = require('node:stream')
const ts = require('typescript')
const React = require('react')
const { renderToStaticMarkup, renderToPipeableStream } = require('react-dom/server')
const ReactI18n = require('react-i18next')
const globalI18n = require('i18next')
const root = path.resolve(__dirname, '..')
const app = path.join(root, 'apps/landing/src')
const dictionaries = Object.fromEntries(['en', 'es'].map(locale => [locale,
  JSON.parse(fs.readFileSync(path.join(app, 'locales', locale, 'common.json'), 'utf8')),
]))

function sourceGraph({ react = React, browser = false, storageUnavailable = false } = {}) {
  const cache = new Map(), storage = { reads: 0, writes: [] }
  const localStorage = {
    getItem() { storage.reads++; if (storageUnavailable) throw Error('Browser preference storage is disabled'); return 'es' },
    setItem(key, value) { if (storageUnavailable) throw Error('Browser preference storage is disabled'); storage.writes.push({ key, value }) },
  }
  function load(relative) {
    const filename = path.resolve(app, relative)
    assert.ok(filename.startsWith(app + path.sep), 'Source import must stay in the Landing source')
    if (cache.has(filename)) return cache.get(filename).exports
    const module = { exports: {} }; cache.set(filename, module)
    if (filename.endsWith('.json')) { module.exports = JSON.parse(fs.readFileSync(filename, 'utf8')); return module.exports }
    const compiled = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { fileName: filename, reportDiagnostics: true, compilerOptions: {
      target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
    } })
    assert.deepEqual(compiled.diagnostics, [])
    vm.runInNewContext(compiled.outputText, {
      module, exports: module.exports, structuredClone, URL, URLSearchParams, atob, btoa,
      ...(browser ? { window: { localStorage }, localStorage, document: { documentElement: { lang: 'en' } } } : {}),
      fetch() { throw Error('No network is permitted in locale isolation checks') },
      require(name) {
        if (name === 'react') return react
        if (name === 'react/jsx-runtime' || name === 'react-i18next' || name === 'i18next') return require(name)
        assert.ok(name.startsWith('.'), 'Unreviewed locale dependency: ' + name)
        const base = path.resolve(path.dirname(filename), name)
        const dependency = [base, base + '.ts', base + '.tsx', base + '.json', path.join(base, 'index.ts')]
          .find(candidate => fs.existsSync(candidate) && fs.statSync(candidate).isFile())
        assert.ok(dependency, 'Missing actual source dependency: ' + name)
        return load(path.relative(app, dependency))
      },
    }, { filename, timeout: 3000 })
    return module.exports
  }
  return { load, storage }
}

function Probe() {
  const { t, i18n } = ReactI18n.useTranslation('common')
  return React.createElement('output', { lang: i18n.language },
    [t('nav.landing'), t('nav.search'), t('auth.signup')].join(' | '))
}
function renderInstance(instance, child = React.createElement(Probe)) {
  return renderToStaticMarkup(React.createElement(ReactI18n.I18nextProvider, { i18n: instance }, child))
}
function expectedLabel(locale) {
  const copy = dictionaries[locale]
  return [copy.nav.landing, copy.nav.search, copy.auth.signup].join(' | ')
}
function globalSnapshot() {
  return { reactDefault: ReactI18n.getI18n(), language: globalI18n.language, resources: globalI18n.store }
}
function assertGlobalSame(before) {
  assert.equal(ReactI18n.getI18n(), before.reactDefault, 'A local provider must not replace react-i18next global fallback')
  assert.equal(globalI18n.language, before.language, 'A local provider must not change default i18next language')
  assert.equal(globalI18n.store, before.resources, 'A local provider must not initialize or replace the global resource store')
}

test('locale resolution accepts exact preferences and gives dedicated routes deterministic initial languages', () => {
  const locale = sourceGraph().load('lib/landingLocale.ts')
  for (const value of ['en', 'es']) assert.equal(locale.supportedLandingLocale(value), value)
  for (const value of [null, undefined, '', 'EN', 'es-DO', 'en-US', ' es', 'es ', 'fr', {}, []]) {
    assert.equal(locale.supportedLandingLocale(value), null)
  }
  const routes = [
    ['/es', 'es'], ['/es/', 'es'], ['/es/article/owned-guide/', 'es'], ['/es/bienes-raices/cabarete/', 'es'],
    ['/article/', 'en'], ['/article/owned-guide/', 'en'], ['/real-estate/cabarete/', 'en'], ['/cabarete-real-estate/', 'en'],
    [null, null], ['/', null], ['/search/', null], ['/contact/', null], ['/buying/', null], ['/newsletter/', null],
    ['/esoteric/', null], ['/not-an-es-route/', null],
  ]
  for (const [pathname, expected] of routes) assert.equal(locale.landingRouteLocale(pathname), expected, String(pathname))
})

test('actual factories are immediately ready and alternating real SSR renders never change the default global instance', () => {
  const before = globalSnapshot(), factory = sourceGraph().load('i18n.ts').createLandingI18n
  assert.equal(typeof factory, 'function')
  for (const language of ['en', 'es', 'en', 'es', 'es', 'en']) {
    const instance = factory(language)
    assert.equal(instance.isInitialized, true)
    assert.equal(instance.language, language)
    assert.equal(instance.hasLoadedNamespace('common'), true)
    assert.equal(instance.t('nav.landing', { ns: 'common' }), dictionaries[language].nav.landing)
    const html = renderInstance(instance)
    assert.ok(html.includes(expectedLabel(language)), html)
    assert.match(html, new RegExp('lang="' + language + '"'))
    assertGlobalSame(before)
  }
})

test('fresh instances deeply isolate bundled languages and later resource mutations', () => {
  const before = globalSnapshot(), factory = sourceGraph().load('i18n.ts').createLandingI18n
  const one = factory('en'), two = factory('es'), three = factory('en')
  assert.notEqual(one, two); assert.notEqual(one.store, two.store); assert.notEqual(one.store.data, two.store.data)
  assert.notEqual(one.getResourceBundle('en', 'common'), two.getResourceBundle('en', 'common'))
  assert.notEqual(one.getResourceBundle('en', 'common').nav, three.getResourceBundle('en', 'common').nav)
  one.addResource('en', 'common', 'nav.landing', 'SYNTHETIC_ONE_ONLY')
  one.addResource('es', 'common', 'auth.signup', 'SYNTHETIC_ES_ONE_ONLY')
  assert.equal(two.getResource('en', 'common', 'nav.landing'), dictionaries.en.nav.landing)
  assert.equal(two.t('auth.signup', { ns: 'common' }), dictionaries.es.auth.signup)
  assert.equal(three.t('nav.landing', { ns: 'common' }), dictionaries.en.nav.landing)
  assert.equal(factory('en').t('nav.landing', { ns: 'common' }), dictionaries.en.nav.landing)
  assertGlobalSame(before)
})

test('CMS copy is applied before exposure, survives locale recreation and disappears when the override is removed', () => {
  const before = globalSnapshot(), factory = sourceGraph().load('i18n.ts').createLandingI18n
  const copy = { en: { common: { 'nav.landing': 'SYNTHETIC_CUSTOM_EN' } }, es: { common: { 'nav.landing': 'SYNTHETIC_CUSTOM_ES' } } }
  const input = JSON.stringify(copy), en = factory('en', copy), es = factory('es', copy)
  assert.equal(en.t('nav.landing', { ns: 'common' }), 'SYNTHETIC_CUSTOM_EN')
  assert.equal(es.t('nav.landing', { ns: 'common' }), 'SYNTHETIC_CUSTOM_ES')
  assert.ok(renderInstance(en).includes('SYNTHETIC_CUSTOM_EN'))
  assert.ok(renderInstance(es).includes('SYNTHETIC_CUSTOM_ES'))
  assert.equal(factory('en', copy).t('nav.landing', { ns: 'common' }), 'SYNTHETIC_CUSTOM_EN')
  assert.equal(factory('en', {}).t('nav.landing', { ns: 'common' }), dictionaries.en.nav.landing)
  assert.equal(JSON.stringify(copy), input)
  assert.equal(factory('es').t('nav.landing', { ns: 'common' }), dictionaries.es.nav.landing)
  assertGlobalSame(before)
})

test('the actual provider gives route-matched first SSR copy even when browser storage contains a conflicting preference', () => {
  const before = globalSnapshot()
  for (const browser of [false, true]) {
    const graph = sourceGraph({ browser }), provider = graph.load('components/I18nProvider.tsx')
    function ContextProbe() {
      assert.equal(typeof provider.useLandingLanguage(), 'function')
      assert.equal(typeof provider.useLandingCopy(), 'function')
      return React.createElement(Probe)
    }
    for (const [routeLocale, expected] of [['es', 'es'], ['en', 'en'], [null, 'en'], [undefined, 'en']]) {
      const html = renderToStaticMarkup(React.createElement(provider.default, { routeLocale }, React.createElement(ContextProbe)))
      assert.ok(html.includes(expectedLabel(expected)), html)
      assert.match(html, new RegExp('lang="' + expected + '"'))
      assert.equal(graph.storage.reads, 0, 'The server/first-client snapshot cannot depend on localStorage')
      assertGlobalSame(before)
    }
  }
})

function delayedProbe() {
  let open = false, release
  const waiting = new Promise(resolve => { release = () => { open = true; resolve() } })
  function Delayed() { if (!open) throw waiting; return React.createElement(Probe) }
  return { Delayed, release }
}
function streamInstance(instance, Delayed) {
  let stream, ended = false, timer
  const chunks = [], result = new Promise((resolve, reject) => {
    const sink = new Writable({ write(chunk, _encoding, done) {
      chunks.push(Buffer.from(chunk)); if (Buffer.concat(chunks).length > 64000) return done(Error('Bounded locale SSR exceeded64KiB')); done()
    } })
    const fail = error => { if (ended) return; ended = true; clearTimeout(timer); reject(error) }
    sink.once('error', fail)
    sink.once('finish', () => { if (!ended) { ended = true; clearTimeout(timer); resolve(Buffer.concat(chunks).toString('utf8')) } })
    stream = renderToPipeableStream(React.createElement(ReactI18n.I18nextProvider, { i18n: instance },
      React.createElement(React.Suspense, { fallback: React.createElement('span', null, 'OWNED_PENDING') }, React.createElement(Delayed))), {
      onShellReady() { stream.pipe(sink) }, onShellError: fail, onError: fail,
    })
    timer = setTimeout(() => { stream.abort(); fail(Error('Bounded locale SSR timed out')) }, 2000)
  })
  return { result, abort() { if (!ended) { stream.abort(); clearTimeout(timer) } } }
}

test('overlapping real React SSR streams retain their own language and copy while another instance changes', async () => {
  const before = globalSnapshot(), factory = sourceGraph().load('i18n.ts').createLandingI18n
  const en = factory('en'), es = factory('es'), enGate = delayedProbe(), esGate = delayedProbe()
  const enStream = streamInstance(en, enGate.Delayed), esStream = streamInstance(es, esGate.Delayed)
  try {
    await new Promise(resolve => setImmediate(resolve))
    es.addResource('es', 'common', 'nav.landing', 'SYNTHETIC_STREAM_ES')
    enGate.release(); esGate.release()
    const [enHtml, esHtml] = await Promise.all([enStream.result, esStream.result])
    assert.ok(enHtml.includes(expectedLabel('en')) && !enHtml.includes('SYNTHETIC_STREAM_ES'))
    assert.ok(esHtml.includes('SYNTHETIC_STREAM_ES') && esHtml.includes(dictionaries.es.auth.signup))
    assert.equal(en.getResource('es', 'common', 'nav.landing'), dictionaries.es.nav.landing)
    assertGlobalSame(before)
  } finally { enGate.release(); esGate.release(); enStream.abort(); esStream.abort() }
})

// This bounded hook adapter invokes the actual exported controllers. It is not
// a DOM renderer or hydration proof; the compiled browser journey separately
// checks that editing a contact draft survives a language change.
function controllerProbe() {
  const cells = [], contexts = [], values = new Map(), effects = [], writes = []
  let cursor = 0, transitionDepth = 0, transitions = 0
  const same = (a, b) => a && b && a.length === b.length && a.every((v, i) => Object.is(v, b[i]))
  const hooks = { ...React,
    createContext(initial) { const context = React.createContext(initial); contexts.push(context); values.set(context, initial); return context },
    useContext(context) { assert.ok(values.has(context), 'Unreviewed controller context'); return values.get(context) },
    useState(initial) {
      const at = cursor++
      if (!cells[at]) {
        const cell = { value: typeof initial === 'function' ? initial() : initial }
        cell.set = next => { assert.ok(transitionDepth > 0, 'Locale/copy state must be scheduled in a React transition'); writes.push(at); cell.value = typeof next === 'function' ? next(cell.value) : next }
        cells[at] = cell
      }
      return [cells[at].value, cells[at].set]
    },
    useMemo(create, deps) { const at = cursor++; if (!cells[at] || !same(cells[at].deps, deps)) cells[at] = { value: create(), deps }; return cells[at].value },
    useCallback(fn, deps) { return hooks.useMemo(() => fn, deps) },
    useRef(initial) { const at = cursor++; if (!cells[at]) cells[at] = { current: initial }; return cells[at] },
    useEffect(fn, deps) { const at = cursor++; if (!cells[at] || !same(cells[at].deps, deps)) { effects.push(fn); cells[at] = { deps } } },
    startTransition(fn) { transitions++; transitionDepth++; try { return React.startTransition(fn) } finally { transitionDepth-- } },
  }
  const graph = sourceGraph({ react: hooks, browser: true, storageUnavailable: true }), provider = graph.load('components/I18nProvider.tsx')
  function render() {
    cursor = 0
    const tree = provider.default({ routeLocale: null, children: React.createElement('span', null, 'SYNTHETIC_RETAINED_CHILD') })
    let instance
    function visit(node) {
      if (Array.isArray(node)) { node.forEach(visit); return }
      if (!React.isValidElement(node)) return
      const context = contexts.find(value => value.Provider === node.type)
      if (context) values.set(context, node.props.value)
      if (node.type === ReactI18n.I18nextProvider) instance = node.props.i18n
      visit(node.props.children)
    }
    visit(tree); assert.ok(instance, 'Actual provider must expose an instance through I18nextProvider')
    return { instance, language: provider.useLandingLanguage(), copy: provider.useLandingCopy() }
  }
  return { render, writes, effects, commitEffects() { const pending = effects.splice(0); for (const effect of pending) effect() }, get transitions() { return transitions } }
}

test('actual language and copy controllers transition to fresh instances without mutating snapshots already exposed', async () => {
  const before = globalSnapshot(), probe = controllerProbe(), initial = probe.render(), old = initial.instance
  let oldLanguageEvents = 0, oldStoreEvents = 0
  old.on('languageChanged', () => { oldLanguageEvents++ }); old.store.on('added', () => { oldStoreEvents++ })
  probe.commitEffects()
  assert.equal(oldLanguageEvents, 1, 'Initial post-commit notification concerns the initial instance only')
  assert.equal(old.language, 'en'); assert.equal(oldStoreEvents, 0)
  await initial.language('es')
  assert.equal(old.language, 'en')
  const spanish = probe.render()
  assert.notEqual(spanish.instance, old); assert.equal(spanish.instance.language, 'es')
  let newLanguageEvents = 0
  const beforeNotification = JSON.stringify(spanish.instance.store.data)
  spanish.instance.on('languageChanged', locale => { assert.equal(locale, 'es'); newLanguageEvents++ })
  assert.equal(newLanguageEvents, 0, 'Constructing/rendering a replacement must not emit a mutable-store notification')
  probe.commitEffects()
  assert.equal(newLanguageEvents, 1)
  assert.equal(JSON.stringify(spanish.instance.store.data), beforeNotification)
  assert.equal(spanish.instance.language, 'es')
  assert.equal(oldLanguageEvents, 1, 'The replaced instance must not be notified by the new commit')
  assert.ok(renderInstance(spanish.instance).includes(expectedLabel('es')))
  spanish.copy({ en: { common: { 'nav.landing': 'SYNTHETIC_STATE_EN' } }, es: { common: { 'nav.landing': 'SYNTHETIC_STATE_ES' } } })
  const customSpanish = probe.render()
  assert.notEqual(customSpanish.instance, spanish.instance)
  assert.equal(spanish.instance.t('nav.landing', { ns: 'common' }), dictionaries.es.nav.landing)
  assert.equal(customSpanish.instance.t('nav.landing', { ns: 'common' }), 'SYNTHETIC_STATE_ES')
  let sameLanguageEvents = 0
  const customResources = JSON.stringify(customSpanish.instance.store.data)
  customSpanish.instance.on('languageChanged', locale => { assert.equal(locale, 'es'); sameLanguageEvents++ })
  assert.equal(sameLanguageEvents, 0)
  probe.commitEffects()
  assert.equal(sameLanguageEvents, 1, 'Same-language CMS instance needs an after-commit translator invalidation')
  assert.equal(newLanguageEvents, 1, 'Previous Spanish instance remains untouched')
  assert.equal(JSON.stringify(customSpanish.instance.store.data), customResources)
  await customSpanish.language('en')
  const customEnglish = probe.render()
  assert.equal(customEnglish.instance.t('nav.landing', { ns: 'common' }), 'SYNTHETIC_STATE_EN')
  probe.commitEffects()
  customEnglish.copy({})
  const restored = probe.render()
  assert.equal(restored.instance.t('nav.landing', { ns: 'common' }), dictionaries.en.nav.landing)
  probe.commitEffects()
  assert.equal(oldLanguageEvents, 1); assert.equal(oldStoreEvents, 0)
  assert.ok(probe.transitions >= 4 && probe.writes.length >= 4)
  assertGlobalSame(before)
})


// The calculator's actual component and ROI helpers run with a bounded state
// scheduler. Only locale scheduling, PDF download and clipboard are test seams;
// no real PDF library, clipboard, browser, provider or network is used.
function deferredCalculatorProbe() {
  const graph = sourceGraph(), factory = graph.load('i18n.ts').createLandingI18n, roi = graph.load('lib/roiCalculator.ts')
  const state = { ...roi.ROI_DEFAULTS, locale: 'es', price: 615000, rent: 4200 }
  let instance = factory('en'), cursor = 0, dirty = false, transitionDepth = 0, batch = 0, activeBatch = null
  const cells = [], pending = [], effects = [], requests = [], pdf = [], clipboard = [], listeners = new Map()
  const same = (a, b) => a && b && a.length === b.length && a.every((value, index) => Object.is(value, b[index]))
  function enqueue(apply, label) {
    if (transitionDepth) pending.push({ apply, label, batch: activeBatch })
    else apply()
  }
  const hooks = { ...React,
    useState(initial) {
      const at = cursor++
      if (!cells[at]) {
        const cell = { value: typeof initial === 'function' ? initial() : initial }
        cell.set = next => enqueue(() => {
          const value = typeof next === 'function' ? next(cell.value) : next
          if (!Object.is(value, cell.value)) { cell.value = value; dirty = true }
        }, 'state-' + at)
        cells[at] = cell
      }
      return [cells[at].value, cells[at].set]
    },
    useMemo(create, deps) { const at = cursor++; if (!cells[at] || !same(cells[at].deps, deps)) cells[at] = { value: create(), deps }; return cells[at].value },
    useRef(initial) { const at = cursor++; if (!cells[at]) cells[at] = { current: initial }; return cells[at] },
    useEffect(create, deps) {
      const at = cursor++
      if (!cells[at] || !same(cells[at].deps, deps)) {
        const old = cells[at]
        cells[at] = { deps, cleanup: old?.cleanup }
        effects.push(() => { cells[at].cleanup?.(); cells[at].cleanup = create() })
      }
    },
    startTransition(action) {
      const previousBatch = activeBatch
      if (!transitionDepth) activeBatch = ++batch
      transitionDepth++
      try { return React.startTransition(action) } finally { transitionDepth--; activeBatch = previousBatch }
    },
  }
  function changeLanguage(locale) {
    requests.push({ locale, withinCallerTransition: transitionDepth > 0 })
    // Like the real provider action, this queues selected locale synchronously
    // and returns a promise which resolves before the deferred React commit.
    hooks.startTransition(() => enqueue(() => { instance = factory(locale); dirty = true }, 'provider-locale-' + locale))
    return Promise.resolve()
  }
  const location = { hash: '#roi=' + roi.encodeRoiState(state), pathname: '/calculator/', search: '' }
  const filename = path.join(app, 'views/Calculator.tsx'), module = { exports: {} }
  const source = fs.readFileSync(filename, 'utf8') + '\nexport const __ownedStandaloneCalculator = StandaloneCalculator\n'
  const compiled = ts.transpileModule(source, { fileName: filename, reportDiagnostics: true, compilerOptions: {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
  } })
  assert.deepEqual(compiled.diagnostics, [])
  vm.runInNewContext(compiled.outputText, {
    module, exports: module.exports, atob, btoa, URL, URLSearchParams,
    window: { location, addEventListener(name, listener) { listeners.set(name, listener) }, removeEventListener(name, listener) { if (listeners.get(name) === listener) listeners.delete(name) }, history: { replaceState() { throw Error('Unexpected calculator history action') } } },
    navigator: { clipboard: { async writeText(value) { clipboard.push(value) } } },
    require(name) {
      if (name === 'react') return hooks
      if (name === 'react/jsx-runtime') return require(name)
      if (name === 'react-i18next') return { useTranslation: namespace => ({ t: instance.getFixedT(instance.language, namespace), i18n: instance }) }
      if (name === 'next/navigation') return { useSearchParams: () => new URLSearchParams() }
      if (name === '../hooks/useNav') return { useNav: () => () => { throw Error('Unexpected calculator navigation') } }
      if (name === '../components/I18nProvider') return { useLandingLanguage: () => changeLanguage }
      if (name === '../components/PropertyDealAnalysis') return { PropertyDealAnalysis: () => { throw Error('Property analyzer is outside this standalone calculator case') } }
      if (name === '../lib/roiCalculator') return roi
      if (name === '../lib/roiPdf') return { async downloadRoiPdf(snapshot, translate) { pdf.push({ state: JSON.parse(JSON.stringify(snapshot)), title: translate('report.title') }) } }
      throw Error('Unreviewed calculator dependency: ' + name)
    },
  }, { filename, timeout: 3000 })
  function nodes(node) {
    if (Array.isArray(node)) return node.flatMap(nodes)
    if (!React.isValidElement(node)) return []
    return [node, ...nodes(node.props.children)]
  }
  function text(node) {
    if (Array.isArray(node)) return node.map(text).join(' ')
    if (typeof node === 'string' || typeof node === 'number') return String(node)
    return React.isValidElement(node) ? text(node.props.children) : ''
  }
  function render() {
    cursor = 0; dirty = false
    const tree = module.exports.__ownedStandaloneCalculator()
    const translate = instance.getFixedT(instance.language, 'calculator'), all = nodes(tree)
    const button = key => {
      const result = all.filter(node => node.type === 'button' && text(node.props.children) === translate(key))
      assert.equal(result.length, 1, 'Exactly one actual calculator control: ' + key)
      return result[0]
    }
    return { tree, text: text(tree), button, wa: all.filter(node => node.type === 'a' && String(node.props.href).startsWith('https://wa.me/')),
      locale: instance.language, translate }
  }
  async function settle() {
    let result
    for (let turn = 0; turn < 12; turn++) {
      result = render()
      const callbacks = effects.splice(0); for (const effect of callbacks) effect()
      await Promise.resolve(); await Promise.resolve()
      if (!dirty && !effects.length) return result
    }
    throw Error('Calculator state did not settle within twelve owned turns')
  }
  return { roi, state, requests, pending, pdf, clipboard, settle,
    async commit() { const updates = pending.splice(0); for (const update of updates) update.apply(); return settle() },
    manualLanguage: changeLanguage,
  }
}

test('shared calculator readiness and locale commit atomically before real report and sharing handlers can run', async () => {
  const owned = deferredCalculatorProbe(), before = await owned.settle()
  assert.equal(before.locale, 'en')
  assert.equal(owned.requests.length, 1); assert.equal(owned.requests[0].locale, 'es')
  assert.equal(owned.requests[0].withinCallerTransition, true, 'Restore must schedule the locale and readiness inside one caller transition')
  assert.ok(owned.pending.length >= 3)
  assert.equal(new Set(owned.pending.map(update => update.batch)).size, 1, 'Provider locale, restored status and readiness must share one atomic batch')
  assert.equal(before.button('export.pdf').props.disabled, true)
  assert.equal(before.button('export.link').props.disabled, true)
  assert.equal(before.wa.length, 0)
  assert.ok(!before.text.includes(before.translate('export.restored')), 'An already-resolved action promise is not a committed restored language')
  await before.button('export.pdf').props.onClick(); await before.button('export.link').props.onClick()
  assert.equal(owned.pdf.length, 0); assert.equal(owned.clipboard.length, 0)
  const ready = await owned.commit()
  assert.equal(ready.locale, 'es')
  assert.equal(ready.button('export.pdf').props.disabled, false)
  assert.equal(ready.button('export.link').props.disabled, false)
  assert.equal(ready.wa.length, 1)
  assert.ok(ready.text.includes(ready.translate('export.restored')))
  const draft = new URL(ready.wa[0].props.href).searchParams.get('text')
  const draftUrl = draft.match(/https:\/\/ilovedrrealty\.com\/calculator\/#roi=[A-Za-z0-9_-]+/)?.[0]
  assert.ok(draftUrl); assert.equal(owned.roi.readRoiFragment(new URL(draftUrl).hash).state.locale, 'es')
  await ready.button('export.pdf').props.onClick(); await ready.button('export.link').props.onClick()
  assert.equal(owned.pdf.length, 1); assert.equal(owned.pdf[0].state.locale, 'es'); assert.equal(owned.pdf[0].state.price, owned.state.price)
  assert.equal(owned.pdf[0].title, ready.translate('report.title'))
  assert.equal(owned.clipboard.length, 1)
  assert.equal(owned.roi.readRoiFragment(new URL(owned.clipboard[0]).hash).state.locale, 'es')
  const manual = deferredCalculatorProbe()
  await manual.settle()
  await manual.manualLanguage('en') // An explicit later choice wins before the pending batch commits.
  const chosen = await manual.commit()
  assert.equal(chosen.locale, 'en')
  assert.equal(chosen.button('export.pdf').props.disabled, false)
  assert.equal(chosen.button('export.link').props.disabled, false)
  await chosen.button('export.pdf').props.onClick()
  assert.equal(manual.pdf.length, 1); assert.equal(manual.pdf[0].state.locale, 'en')
})
