const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { createRequire } = require('node:module')

const app = path.resolve(__dirname, '../apps/landing/src')
const fromApp = createRequire(path.join(app, '../package.json'))
const ts = fromApp('typescript')
const React = fromApp('react')
const { renderToStaticMarkup } = fromApp('react-dom/server')
const compiled = new Map()
const locales = Object.fromEntries(['en', 'es'].map(lang => [lang,
  JSON.parse(fs.readFileSync(path.join(app, 'locales', lang, 'contact.json'), 'utf8')),
]))

function load(relative, imports = {}) {
  const file = path.join(app, relative)
  if (!compiled.has(file)) compiled.set(file, ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX },
  }).outputText)
  const module = { exports: {} }
  vm.runInNewContext(compiled.get(file), {
    module, exports: module.exports,
    require(name) {
      if (Object.hasOwn(imports, name)) return imports[name]
      if (name === 'react/jsx-runtime') return fromApp(name)
      throw new Error(`Unexpected Contact import: ${name}`)
    },
    fetch() { throw new Error('No network allowed in Contact action checks') },
    URL, URLSearchParams,
  }, { filename: file, timeout: 3000 })
  return module.exports
}

const data = load('data/contactData.ts', { '../design': load('design.ts') })
const clone = value => JSON.parse(JSON.stringify(value))
const get = (object, key) => key.split('.').reduce((node, part) => node?.[part], object)

function fixture(lang, { legacy = false, draft, received = false } = {}) {
  const copy = clone(locales[lang])
  if (legacy) {
    copy.channels.heading = 'Approved custom contact heading'
    copy.channels.items = [
      { title: 'STALE_PRIVATE_PHONE', desc: 'STALE_FASTEST_REPLY', value: '+19995550001' },
      { title: 'STALE_CONFIRMED_CALENDAR', desc: 'STALE_15_MINUTES', value: 'STALE_SCHEDULE_NOW' },
      { title: 'STALE_OFFICE', desc: 'STALE_SANTO_DOMINGO', value: 'STALE_OFFICE_HOURS' },
    ]
    copy.map = { placeholder: 'STALE_MAP', north_val: 'STALE_EXTRA_OFFICE', capital_val: 'STALE_CAPITAL' }
    copy.success.heading = 'STALE_EMAIL_DELIVERED'
    copy.success.sub = 'STALE_FEW_HOURS'
  }
  const state = [], writes = [], requests = [], navigation = []
  let cursor = 0
  const hooks = {
    ...React,
    useState(initial) {
      const index = cursor++
      const value = index === 1 && draft ? clone(draft) : index === 4 ? received
        : typeof initial === 'function' ? initial() : initial
      state[index] = value
      return [value, next => { writes.push(index); state[index] = typeof next === 'function' ? next(state[index]) : next }]
    },
    useRef: value => ({ current: value }),
    // These are render/action checks. The seller-query lifecycle is exercised
    // independently by the reconciliation regression's actual effect/handler.
    useEffect: () => {},
  }
  const Contact = load('views/Contact.tsx', {
    react: hooks,
    '../components/WebsiteSettingsProvider': { useWebsiteImage: (_key, fallback) => fallback },
    'react-i18next': { useTranslation: () => ({ i18n: { language: lang }, t(key, options) {
      const value = get(copy, key)
      assert.ok(options?.returnObjects ? value && typeof value === 'object' : typeof value === 'string', `Missing ${lang} contact key ${key}`)
      return value
    } }) },
    '../hooks/useNav': { useNav: () => (...args) => navigation.push(args) },
    'next/navigation': { useSearchParams: () => new URLSearchParams() },
    'lucide-react': { Home: () => null, TrendingUp: () => null },
    '../data/contactData': data,
    'react-international-phone': { PhoneInput: ({ value }) => React.createElement('input', { type: 'tel', value, readOnly: true }) },
    'react-international-phone/style.css': {},
    'libphonenumber-js': { isValidPhoneNumber: () => false },
    '../api/inquiries': { submitContactLead: async (...args) => { requests.push(args); throw new Error('Actions must not submit an inquiry') } },
  }).default
  const tree = Contact()
  function nodes(node) {
    if (Array.isArray(node)) return node.flatMap(nodes)
    if (!React.isValidElement(node)) return []
    return [node, ...nodes(node.props.children)]
  }
  const allLinks = nodes(tree).filter(node => node.type === 'a')
  const links = allLinks.filter(node => typeof node.props['aria-label'] === 'string')
  return { tree, links, allLinks, html: renderToStaticMarkup(tree), state, writes, requests, navigation, copy }
}

for (const lang of ['en', 'es']) test(`${lang}: rendered quick actions are named keyboard links to the public business destinations`, () => {
  const f = fixture(lang)
  assert.equal(f.links.length, 3)
  const [whatsapp, call, directions] = f.links
  const wa = new URL(whatsapp.props.href)
  assert.equal(wa.origin, 'https://wa.me')
  assert.equal(wa.pathname, '/18096108094')
  assert.equal(wa.searchParams.get('text'), locales[lang].actions.whatsapp.draft)
  assert.equal(call.props.href, 'tel:+18096108094')
  assert.equal(call.props.target, undefined)
  const map = new URL(directions.props.href)
  assert.equal(map.origin, 'https://www.google.com')
  assert.equal(map.pathname, '/maps/search/')
  assert.equal(map.searchParams.get('query'), 'Hotel Kaoba, Cabarete, Dominican Republic')
  assert.equal(map.searchParams.has('key'), false)
  for (const [index, link] of f.links.entries()) {
    const id = ['whatsapp', 'call', 'directions'][index]
    assert.equal(link.props['aria-label'], `${locales[lang].actions[id].action} · ${index < 2 ? '+1 (809) 610-8094' : 'Hotel Kaoba, Cabarete'}`)
    assert.notEqual(link.props.tabIndex, -1)
    assert.equal(link.props.onClick, undefined)
    assert.equal(link.props.onKeyDown, undefined)
    assert.match(link.props.className, /focus-visible:/)
  }
  for (const link of [whatsapp, directions]) {
    assert.equal(link.props.target, '_blank')
    assert.equal(link.props.rel, 'noopener noreferrer')
    assert.equal(link.props.referrerPolicy, 'no-referrer')
  }
  assert.equal(f.requests.length, 0)
})

test('legacy translation overrides cannot publish a different phone, template office, schedule or hours', () => {
  for (const lang of ['en', 'es']) {
    const f = fixture(lang, { legacy: true })
    assert.ok(f.html.includes('Approved custom contact heading'), 'Generic CMS copy must still work')
    assert.ok(f.html.includes('Hotel Kaoba, Cabarete'))
    assert.ok(f.html.includes('+1 (809) 610-8094'))
    assert.ok(!f.html.includes('STALE_'))
    assert.ok(!f.html.includes('+19995550001'))
    assert.ok(!f.html.includes('Winston Churchill') && !f.html.includes('Santo Domingo'))
    assert.equal(f.links[1].props.href, 'tel:+18096108094')
  }
})

test('populated private form drafts stay out of every quick-action URL and retain the same state', () => {
  const draft = { name: 'PRIVATE_NAME_CANARY', email: 'private-canary@example.invalid', phone: '+19995550002', interest: 'Renting a property', message: 'PRIVATE_MESSAGE_CANARY' }
  for (const lang of ['en', 'es']) {
    const f = fixture(lang, { draft })
    assert.deepEqual(f.state[1], draft)
    assert.deepEqual(f.writes, [])
    assert.deepEqual(f.requests, [])
    assert.deepEqual(f.navigation, [])
    for (const link of f.allLinks) for (const value of Object.values(draft)) {
      assert.ok(!decodeURIComponent(link.props.href).includes(value), 'Form content leaked into a destination')
    }
    assert.equal(f.allLinks.length, 6, 'SEO hero contact links and quick actions must both remain public')
    for (const link of f.allLinks) {
      const url = new URL(link.props.href)
      assert.ok(['https:', 'tel:', 'mailto:'].includes(url.protocol))
      assert.equal(url.username, '')
      assert.equal(url.password, '')
      if (url.protocol === 'https:') assert.ok(['wa.me', 'www.google.com'].includes(url.hostname))
      if (url.protocol === 'tel:') assert.ok(['+18096108094', '+1 (809) 610-8094'].includes(url.pathname))
      if (url.protocol === 'mailto:') assert.equal(url.pathname, 'ilovedrrealty@gmail.com')
    }
    assert.equal(f.links[0].props.href, fixture(lang).links[0].props.href)
  }
})

test('received state uses fresh EN/ES receipt copy and keeps real contact alternatives without a booking or delivery promise', () => {
  for (const lang of ['en', 'es']) {
    const f = fixture(lang, { legacy: true, received: true })
    assert.ok(f.html.includes(locales[lang].success.received_heading))
    assert.ok(f.html.includes(locales[lang].success.received_sub))
    assert.ok(!f.html.includes('STALE_'))
    assert.equal(f.links.length, 3)
    assert.equal(f.links[1].props.href, 'tel:+18096108094')
    assert.deepEqual(f.requests, [])
  }
})
