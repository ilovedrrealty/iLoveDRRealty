// Synthetic source handlers and owned transport seams, not browser/DB evidence.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm')
const { createHash } = require('node:crypto')
const ts = require('typescript'), React = require('react'), runtime = require('react/jsx-runtime')
const { renderToStaticMarkup } = require('react-dom/server')
const axios = require('axios')
const root = path.resolve(__dirname, '..'), src = path.join(root, 'apps/dashboard/src')
const clone = value => JSON.parse(JSON.stringify(value))
const ID = '10000000-0000-4000-8000-000000000001'
const fixture = () => JSON.parse(fs.readFileSync(path.join(root, 'tests/fixtures/professional-contact-channels.json'), 'utf8'))
function loader(overrides = {}, globals = {}) {
  const cache = new Map()
  function load(relative) {
    const file = path.resolve(root, relative)
    if (cache.has(file)) return cache.get(file).exports
    const module = { exports: {} }; cache.set(file, module)
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8').replace(/import\.meta\.env/g, '({})'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText
    vm.runInNewContext(code, { module, exports: module.exports, URL, URLSearchParams, AbortController, DOMException, TextEncoder, setTimeout, clearTimeout, ...globals, require(name) {
      if (Object.hasOwn(overrides, name)) return overrides[name]
      if (name.startsWith('.')) {
        const base = path.resolve(path.dirname(file), name)
        if (Object.hasOwn(overrides, base)) return overrides[base]
        if (base.endsWith('.json')) return JSON.parse(fs.readFileSync(base, 'utf8'))
        const next = [base + '.ts', base + '.tsx', path.join(base, 'index.ts')].find(value => fs.existsSync(value))
        if (next && next.startsWith(root + path.sep)) return load(path.relative(root, next))
      }
      if (['react', 'react/jsx-runtime', 'axios'].includes(name)) return require(name)
      throw new Error('Unowned contact test import: ' + name)
    } }, { filename: file })
    return module.exports
  }
  return load
}
const model = loader()('packages/professionals/src/index.ts')
const filters = loader()('apps/dashboard/src/api/professionalContactFilters.ts')
const publicProfile = () => ({ ...model.emptyProfessionalDraft(), id: ID, approved_at: '2026-12-15T00:00:00Z', business_name: 'Synthetic business', category_ids: [], service_area_ids: [], public_phone: '+18095550101', public_email: 'public@example.com' })
const summary = () => ({ total: 1, mapped_total: 0, unmapped_total: 1, complete: true, areas: [], catalog: { id: 'existing-dr-area-references-v1', reference_country_code: 'DO', source_reference: 'existing_area_catalog', purpose: 'approximate_area_references' } })

test('supported channel values and raw URL selection are strict; omitted any never invents a query value', () => {
  assert.deepEqual(clone(filters.professionalContactChannels), fixture().options.slice(1))
  for (const value of [undefined, '']) assert.deepEqual(clone(filters.professionalContactParams(value)), {})
  for (const value of fixture().options.slice(1)) assert.deepEqual(clone(filters.professionalContactParams(value)), { contact_channel: value })
  for (const value of ['any', 'Phone', ' email ', 'unknown', null, 1, ['email'], {}]) assert.throws(() => filters.professionalContactParams(value))
  for (const values of [['email', 'phone'], ['email', 'email'], ['unknown']]) assert.deepEqual(clone(filters.professionalContactQuery(values)), { value: '', invalid: true })
  assert.deepEqual(clone(filters.professionalContactQuery([])), { value: '', invalid: false })
  assert.deepEqual(clone(filters.professionalContactQuery(['email'])), { value: 'email', invalid: false })
})

test('shared vectors match unchanged displayed phone/email/explicit WhatsApp rules and distinguish website metadata', () => {
  const raw = fs.readFileSync(path.join(root, 'tests/fixtures/professional-contact-channels.json'))
  assert.equal(createHash('sha256').update(raw).digest('hex'), 'cfa4ad78cb81c945ac78752f2f46bc961fe952ca2c0649a57533a3a7c0d24d66')
  for (const row of fixture().cases) {
    for (const [channel, field] of [['phone', 'public_phone'], ['email', 'public_email'], ['whatsapp', 'public_whatsapp']]) {
      const value = typeof row.snapshot[field] === 'string' ? row.snapshot[field] : ''
      assert.equal(Boolean(model.professionalContactHref(channel, value)), row.expected[channel], row.id + ':' + channel)
    }
  }
  for (const name of ['website_bare_prefix_is_listed', 'website_listed_not_a_usable_link_claim']) {
    const row = fixture().cases.find(value => value.id === name)
    assert.equal(row.expected.website, true)
    assert.equal(model.professionalContactHref('website', row.snapshot.website_url), undefined)
  }
})

test('actual member list and map serialize the same channel and repeated facets; invalid channels do not dispatch', async () => {
  const calls = [], client = { get: async (url, config) => { calls.push({ url, ...config }); return { data: url.endsWith('/map') ? summary() : { items: [], total: 0 } } } }
  const load = loader({ './axios': { __esModule: true, default: client } }), api = load('apps/dashboard/src/api/professionals.ts'), map = load('apps/dashboard/src/api/directoryMaps.ts')
  for (const contact_channel of fixture().options) {
    const params = { q: 'Synthetic', category: ['property_law', 'accounting'], area: ['north_coast'], provider_kind: ['professional_practice'], property_class: ['house_villa'], work_scope: ['advisory'], language: 'es', contact_channel, map_area: 'DO:sosua', location_status: 'mapped', limit: 24, offset: 48 }
    await api.getProfessionals(params); await map.getProfessionalMap(params)
    for (const call of calls.slice(-2)) {
      const url = new URL(axios.getUri(call), 'https://owned.example')
      assert.equal(url.searchParams.get('contact_channel'), contact_channel || null)
      assert.deepEqual(url.searchParams.getAll('category'), params.category)
      assert.deepEqual(url.searchParams.getAll('area'), params.area)
      assert.equal(call.params.invalid_contact_channel, undefined)
    }
  }
  const before = calls.length
  for (const contact_channel of ['Phone', 'any', ['phone'], null]) {
    await assert.rejects(api.getProfessionals({ category: [], area: [], q: '', limit: 24, offset: 0, contact_channel }))
    await assert.rejects(map.getProfessionalMap({ category: [], area: [], q: '', contact_channel }))
  }
  assert.equal(calls.length, before)
})

test('filtered professional CSV retains channel; selected export reads only explicit fresh IDs', async () => {
  const calls = [], profile = { ...publicProfile(), owner: { email: 'PRIVATE owner' }, draft: { public_email: 'PRIVATE draft' } }
  const load = loader({ '../api/professionals': { getProfessionals: async params => { calls.push({ kind: 'page', params }); return { items: [profile], total: 1 } }, getProfessional: async id => { calls.push({ kind: 'detail', id }); return profile } }, '../api/tradeContacts': {} })
  const exp = load('apps/dashboard/src/lib/directoryContactExport.ts'), request = scope => ({ scope, ids: [ID], signal: new AbortController().signal, progress() {} })
  const applied = { category: [], area: [], q: '', contact_channel: 'email', offset: 48, limit: 24 }
  const rows = await exp.exportProfessionals(request('filtered'), applied, model.emptyProfessionalOptions, 'en')
  assert.equal(calls[0].params.contact_channel, 'email'); assert.equal(calls[0].params.offset, 0)
  calls.length = 0; const selected = await exp.exportProfessionals(request('selected'), { ...applied, contact_channel: 'website' }, model.emptyProfessionalOptions, 'en')
  assert.deepEqual(calls, [{ kind: 'detail', id: ID }]); assert.equal(selected.length, 1)
  assert.doesNotMatch(JSON.stringify(rows), /PRIVATE|owner|draft/)
})

function directoryUI(locale, initial = '') {
  let params = new URLSearchParams(initial), active, seen, tree, dirty = false, exportProps
  const calls = [], frames = new Map(), wrappers = new Map(), effects = [], copy = require(`../apps/dashboard/src/locale/${locale}/professionals.json`)
  const text = value => Array.isArray(value) ? value.map(text).join('') : React.isValidElement(value) ? value.type.frame ? text(value.type.frame.tree) : text(value.props.children) : value == null ? '' : String(value)
  function slot(kind) { const at = active.cursor++; if (!active.slots[at]) active.slots[at] = { kind }; assert.equal(active.slots[at].kind, kind); return active.slots[at] }
  const hooks = { ...React,
    useState(initial) { const s = slot('state'); if (!Object.hasOwn(s, 'value')) s.value = typeof initial === 'function' ? initial() : initial; return [s.value, value => { s.value = typeof value === 'function' ? value(s.value) : value; dirty = true }] },
    useRef(initial) { return slot('ref').value ??= { current: initial } },
    useMemo(fn, deps) { const s = slot('memo'); if (!s.deps || deps.some((v, i) => v !== s.deps[i])) { s.deps = [...deps]; s.value = fn() } return s.value },
    useEffect(fn, deps) { const s = slot('effect'); if (!s.deps || deps.some((v, i) => v !== s.deps[i])) { s.deps = [...deps]; effects.push({ s, fn }) } },
  }
  function wrap(type, key) { if (!wrappers.has(type)) wrappers.set(type, new Map()); const map = wrappers.get(type), id = key ?? 'root'; if (!map.has(id)) { const f = { cursor: 0, slots: [], mounted: false }; frames.set(f, f); const W = props => { if (!f.mounted) f.slots = []; f.mounted = true; seen.add(f); const prior = active; active = f; f.cursor = 0; try { f.tree = type(props); return f.tree } finally { active = prior } }; W.frame = f; map.set(id, W) } return map.get(id) }
  const jsx = (type, props, key) => runtime.jsx(typeof type === 'function' ? wrap(type, key) : type, props, key)
  const jsxs = (type, props, key) => runtime.jsxs(typeof type === 'function' ? wrap(type, key) : type, props, key)
  const t = (key, values = {}) => String(key.split('.').reduce((v, k) => v?.[k], copy) ?? key).replace(/\{\{(\w+)\}\}/g, (_, key) => String(values[key] ?? ''))
  const shared = path.join(src, 'components/shared'), api = path.join(src, 'api')
  const overrides = {
    react: hooks, 'react/jsx-runtime': { ...runtime, jsx, jsxs },
    'react-router-dom': { useSearchParams: () => [params, next => { params = new URLSearchParams(next); dirty = true }] },
    'react-i18next': { useTranslation: (_namespace, options = {}) => ({ t: (key, values) => t(options.keyPrefix ? options.keyPrefix + '.' + key : key, values), i18n: { language: locale } }) },
    [path.join(api, 'professionals')]: { getProfessionalOptions: async () => clone(model.emptyProfessionalOptions), getProfessionals: async (params, signal) => { calls.push({ kind: 'list', params: clone(params), signal }); return { items: [publicProfile()], total: 1, limit: 24, offset: params.offset } }, getProfessional: async () => publicProfile() },
    [path.join(api, 'directoryMaps')]: { getProfessionalMap: async (params, signal) => { calls.push({ kind: 'map', params: clone(params), signal }); return summary() } },
    [path.join(api, 'auth')]: { getMe: async () => ({ id: 'synthetic-member', role: 'buyer' }) },
    [path.join(src, 'lib/siteUrls')]: { landingBaseUrl: () => 'https://owned.example' },
    [path.join(shared, 'DirectoryAreaMap')]: { DirectoryAreaMap: () => null },
    [path.join(shared, 'ProfessionalDialog')]: { ProfessionalDialog: props => props.children },
    [path.join(shared, 'ProfessionalPreview')]: { ProfessionalPreview: () => null },
    [path.join(shared, 'ProfessionalIdentity')]: { ProfessionalIdentity: () => null },
    [path.join(shared, 'ProfileShareActions')]: { ProfileShareActions: () => null },
    [path.join(shared, 'ShareContactDialog')]: { ShareContactButton: () => null },
    [path.join(shared, 'ContactExportDialog')]: { ContactExportActions: props => { exportProps = props; return jsx('span', { 'data-owned-export': true }) } },
    [path.join(shared, 'ProfessionalFields')]: { professionalButton: '', professionalInput: '', professionalPrimary: '', ProfessionalFilterChoices: () => null },
    [path.join(shared, 'ProfessionalFacets')]: { ProfessionalFacetSummary: () => null },
  }
  const load = loader(overrides, { window: { addEventListener() {}, removeEventListener() {} }, document: { visibilityState: 'visible', addEventListener() {}, removeEventListener() {} } })
  const Component = load('apps/dashboard/src/pages/shared/ProfessionalDirectory.tsx').default
  function render() { dirty = false; seen = new Set(); tree = jsx(Component, {}); renderToStaticMarkup(tree); for (const f of frames.values()) if (!seen.has(f)) { for (const s of f.slots) { s.cleanup?.(); s.cleanup = undefined } f.mounted = false } }
  async function settle() { for (let i = 0; i < 30; i++) { render(); for (const e of effects.splice(0)) { e.s.cleanup?.(); e.s.cleanup = e.fn() } for (let n = 0; n < 20; n++) await Promise.resolve(); if (!dirty && !effects.length) return } assert.fail('Directory did not settle') }
  function nodes() { const all = []; function visit(v) { if (Array.isArray(v)) return v.forEach(visit); if (!React.isValidElement(v)) return; if (v.type.frame) return visit(v.type.frame.tree); all.push(v); visit(v.props.children) } visit(tree); return all }
  function find(fn) { const found = nodes().filter(fn); assert.equal(found.length, 1); return found[0] }
  return { settle, calls, nodes, find, t, export: () => exportProps, params: () => new URLSearchParams(params),
    channel: () => find(n => n.type === 'label' && text(n.props.children[0]) === t('contact_channel.label')).props.children[1],
    apply: () => find(n => n.type === 'form').props.onSubmit({ preventDefault() {} }),
    clear: () => find(n => n.type === 'button' && text(n) === t('directory_search.clear')).props.onClick(),
    navigate(value) { params = new URLSearchParams(value); dirty = true },
  }
}

test('actual EN/ES directory applies one channel with existing filters, resets page/detail, and retires selection', async () => {
  for (const locale of ['en', 'es']) {
    const u = directoryUI(locale, 'workspace=realtor&category=property_law&area=north_coast&contact_channel=email&offset=48&profile=' + ID)
    await u.settle(); assert.equal(u.channel().props.value, 'email')
    u.find(n => n.type === 'input' && n.props.type === 'checkbox').props.onChange({ target: { checked: true } }); await u.settle()
    assert.deepEqual(clone(u.export().selectedIds), [ID]); const before = u.calls.length, previous = u.calls.slice(-2)
    u.channel().props.onChange({ target: { value: 'website' } }); await u.settle()
    assert.equal(u.calls.length, before); assert.deepEqual(clone(u.export().selectedIds), [ID])
    u.apply(); await u.settle()
    assert.equal(u.params().get('contact_channel'), 'website'); assert.equal(u.params().has('offset'), false)
    assert.equal(u.params().has('profile'), false); assert.ok(previous.every(call => call.signal.aborted))
    assert.equal(u.params().get('workspace'), 'realtor'); assert.deepEqual(u.params().getAll('category'), ['property_law'])
    assert.deepEqual(clone(u.export().selectedIds), [])
    for (const call of u.calls.slice(-2)) { assert.equal(call.params.contact_channel, 'website'); assert.equal(Object.hasOwn(call.params, 'invalid_contact_channel'), false) }
    u.clear(); await u.settle(); assert.equal(u.params().has('contact_channel'), false); assert.equal(u.channel().props.value, '')
    assert.equal(u.params().get('workspace'), 'realtor')
  }
})

test('actual URL restoration preserves supported channels and refuses invalid or repeated channel broadening', async () => {
  const u = directoryUI('en', 'contact_channel=phone'); await u.settle()
  u.navigate('contact_channel=whatsapp'); await u.settle(); assert.equal(u.channel().props.value, 'whatsapp')
  const before = u.calls.length
  for (const query of ['contact_channel=unknown', 'contact_channel=email&contact_channel=email']) {
    u.navigate(query); await u.settle(); assert.equal(u.calls.length, before)
    assert.equal(u.nodes().some(n => n.props['data-owned-export']), false)
    assert.equal(u.nodes().some(n => n.props.role === 'alert'), true)
  }
  u.clear(); await u.settle(); assert.ok(u.calls.length > before)
})

test('EN/ES channel labels distinguish listed website metadata and explicit WhatsApp without a verification claim', () => {
  for (const locale of ['en', 'es']) {
    const copy = require(`../apps/dashboard/src/locale/${locale}/professionals.json`).contact_channel
    assert.deepEqual(Object.keys(copy).sort(), ['label', 'any', ...fixture().options.slice(1)].sort())
    assert.equal(copy.website, locale === 'en' ? 'Website listed' : 'Sitio web publicado')
    assert.equal(copy.no_contact, locale === 'en' ? 'No listed contact method' : 'Sin método de contacto publicado')
    assert.match(copy.whatsapp, /WhatsApp/)
  }
})
