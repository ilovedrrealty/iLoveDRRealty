// Actual transport decoder and React handlers with owned synthetic seams only.
// No browser, application server, network, database or provider writes.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm')
const ts = require('typescript'), React = require('react'), { renderToStaticMarkup } = require('react-dom/server')
const root = path.resolve(__dirname, '..'), src = path.join(root, 'apps/dashboard/src')
const ID = n => '10000000-0000-4000-8000-' + String(n).padStart(12, '0'), CONTACT = ID(1), OTHER = ID(2)
const clone = value => JSON.parse(JSON.stringify(value))
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
function load(relative, overrides = {}) {
  const module = { exports: {} }, source = fs.readFileSync(path.join(src, relative), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText
  vm.runInNewContext(compiled, { module, exports: module.exports, URL, AbortController, Intl, Date,
    require: name => Object.hasOwn(overrides, name) ? overrides[name] : require(name) })
  return module.exports
}
function transport(read = async () => page()) {
  const calls = []
  const model = load('api/tradeContacts.ts', { './axios': { __esModule: true, default: {
    get: async (url, options) => { calls.push({ url, options }); const data = await read(url, options); return data && Object.hasOwn(data, 'status') ? data : { status: 200, headers: { 'cache-control': 'private, no-store' }, data } },
    post: () => assert.fail('No mutation is permitted')
  } } })
  return { ...model, calls }
}
function observation(n = 1, changes = {}) {
  return { id: ID(100 + n), name: 'Synthetic cooperative', category: 'Cooperativas', source_authority: n === 1 ? 'Current business website' : 'Original registry',
    source_url: n === 1 ? 'https://example.invalid/current' : 'http://example.invalid/original', verified_on: n === 1 ? '2026-12-13' : '2026-11-17',
    verification_status: n === 1 ? 'public_source' : 'official_registry', phone: n === 1 ? '+18095550101 ext. 548' : null,
    email: 'office@example.invalid', website: 'https://example.invalid/', province: 'Puerto Plata', locality: 'Cabarete',
    created_at: '2026-12-13T03:00:00+00:00', updated_at: '2026-12-13T03:00:00+00:00',
    source_details: { observation: n === 1 ? 'New office details' : 'Original dated note' }, ...changes }
}
function page(contactId = CONTACT, offset = 0, total = 2) {
  return { contact_id: contactId, limit: 20, offset, total, items: Array.from({ length: Math.min(20, Math.max(0, total - offset)) }, (_, i) => observation(offset + i + 1)) }
}

test('source transport issues one bounded cancelable Admin GET and requires a no-store response', async () => {
  const a = transport(), signal = new AbortController().signal
  const result = await a.getTradeContactSources(CONTACT.toUpperCase(), 0, signal)
  assert.equal(result.items.length, 2)
  assert.equal(a.calls.length, 1)
  assert.equal(a.calls[0].url, '/admin/trade-contacts/' + CONTACT + '/sources')
  assert.deepEqual(clone(a.calls[0].options.params), { limit: 20, offset: 0 })
  assert.equal(a.calls[0].options.signal, signal); assert.equal(a.calls[0].options.timeout, 15000)
  for (const [contactId, offset] of [['invalid', 0], [CONTACT, -1], [CONTACT, 1000001], [CONTACT, 0.5]]) await assert.rejects(a.getTradeContactSources(contactId, offset, signal))
  assert.equal(a.calls.length, 1, 'Invalid local inputs make no request')
  for (const response of [{ status: 200, headers: {}, data: page() }, { status: 200, headers: { 'cache-control': 'public, max-age=60' }, data: page() }, { status: 206, headers: { 'cache-control': 'no-store' }, data: page() }]) {
    await assert.rejects(transport(async () => response).getTradeContactSources(CONTACT, 0, signal))
  }
})

test('decoder preserves independent source details, HTTP evidence, nullable fields and empty pages', () => {
  const a = transport(), value = page()
  const result = a.decodeTradeContactSources(value, CONTACT, 0)
  assert.deepEqual(clone(result), value)
  assert.equal(result.items[0].phone, '+18095550101 ext. 548')
  assert.equal(result.items[1].source_url, 'http://example.invalid/original')
  assert.equal(result.items[1].phone, null)
  assert.deepEqual(clone(a.decodeTradeContactSources(page(CONTACT, 0, 0), CONTACT, 0)).items, [])
  assert.deepEqual(clone(a.decodeTradeContactSources(page(CONTACT, 40, 2), CONTACT, 40)).items, [])
  assert.equal(a.readTradeContact({ name: 'Legacy', category: 'Trade', source_authority: 'Reference', source_url: 'http://example.invalid/', verified_on: '2026-12-13', verification_status: 'public_source' }), null, 'Existing import semantics remain unchanged')
})

test('decoder rejects identity, shape, pagination, timestamp, unsafe URL and extra private-field mismatches', () => {
  const a = transport()
  const invalid = [
    { ...page(), contact_id: OTHER }, { ...page(), limit: 100 }, { ...page(), offset: 20 }, { ...page(), total: -1 },
    { ...page(), total: 9007199254740992 }, { ...page(), total: 1 }, { ...page(), notes: 'PRIVATE' },
    { ...page(), items: [observation(), observation()] }, { ...page(), items: [] },
  ]
  for (const changes of [
    { id: 'bad' }, { contact_id: OTHER }, { source_key: 'PRIVATE' }, { verified_on: '2026-02-30' },
    { created_at: '2026-12-13' }, { created_at: '2026-02-30T03:00:00Z' }, { updated_at: '2026-12-13T24:00:00Z' },
    { updated_at: null }, { verification_status: 'verified' }, { name: '' },
    { source_url: 'javascript:alert(1)' }, { source_url: 'https://user:pass@example.invalid/' }, { source_url: 'https://example.invalid/\nprivate' },
    { website: 'data:text/html,PRIVATE' }, { source_details: { key: 42 } }, { source_details: Object.fromEntries(Array.from({ length: 21 }, (_, i) => ['key' + i, 'value'])) },
    { phone: ['PRIVATE'] }, { source_authority: 'x'.repeat(161) },
  ]) invalid.push({ ...page(), items: [observation(1, changes), observation(2)] })
  for (const value of invalid) assert.throws(() => a.decodeTradeContactSources(value, CONTACT, 0))
})

function ui(read = async (id, offset) => page(id, offset), language = 'en') {
  const slots = [], effects = [], calls = [], accessLosses = []
  const copy = JSON.parse(fs.readFileSync(path.join(src, 'locale', language, 'admin.json'), 'utf8')).trade_contacts_page
  const t = (key, vars = {}) => {
    let text = key.split('.').reduce((current, part) => current?.[part], copy)
    assert.equal(typeof text, 'string', 'Actual locale value required: ' + key)
    for (const [name, value] of Object.entries(vars)) text = text.replaceAll('{{' + name + '}}', String(value))
    return text
  }
  let cursor = 0, tree, html, props = { contactId: CONTACT, sourceCount: 2, onAccessLost: () => accessLosses.push(true) }
  const next = kind => { const index = cursor++; if (!slots[index]) slots[index] = { kind }; assert.equal(slots[index].kind, kind); return slots[index] }
  const hooks = { ...React,
    useState(initial) { const slot = next('state'); if (!Object.hasOwn(slot, 'value')) slot.value = typeof initial === 'function' ? initial() : initial; return [slot.value, value => { slot.value = typeof value === 'function' ? value(slot.value) : value }] },
    useRef(initial) { const slot = next('ref'); return slot.value ??= { current: initial } },
    useEffect(callback, deps) { const slot = next('effect'); if (!slot.deps || deps.some((value, index) => value !== slot.deps[index])) { slot.deps = [...deps]; effects.push({ slot, callback }) } }
  }
  const api = transport()
  const Component = load('components/admin/TradeContactSourceHistory.tsx', {
    react: hooks, 'react-i18next': { useTranslation: () => ({ t, i18n: { language } }) },
    '../../api/tradeContacts': { ...api, getTradeContactSources: async (id, offset, signal) => { calls.push({ id, offset, signal }); return read(id, offset, signal) } },
    '../shared/ProfessionalFields': { professionalButton: 'synthetic-button' },
  }).TradeContactSourceHistory
  function render() { cursor = 0; tree = Component(props); html = renderToStaticMarkup(tree); return html }
  async function flush() { for (let i = 0; i < 5; i++) { render(); for (const effect of effects.splice(0)) { effect.slot.cleanup?.(); effect.slot.cleanup = effect.callback() } for (let j = 0; j < 10; j++) await Promise.resolve() } return render() }
  function nodes() {
    const found = []
    function visit(value) { if (Array.isArray(value)) return value.forEach(visit); if (!React.isValidElement(value)) return; found.push(value); visit(value.props.children) }
    visit(tree); return found
  }
  function button(key) { const found = nodes().filter(node => node.type === 'button' && node.props.children === t(key)); assert.equal(found.length, 1, key); return found[0] }
  return { calls, accessLosses, t, render, flush, button, html: () => html,
    toggle(open) { tree.props.onToggle({ currentTarget: { open } }); return render() },
    setContact(id) { props = { ...props, contactId: id }; return render() },
    unmount() { for (const slot of slots) slot.cleanup?.() }
  }
}

test('actual EN/ES component stays lazy, separates checked/saved dates, and escapes source notes and HTTP URLs', async () => {
  for (const language of ['en', 'es']) {
    const value = page()
    value.items[0].source_details = { '<img src=x>': '<script>alert(1)</script>\nLine2' }
    value.items[1].website = 'http://example.invalid/legacy'
    const u = ui(async () => value, language)
    await u.flush(); assert.equal(u.calls.length, 0); assert.ok(!u.html().includes('Current business website'))
    u.toggle(true); assert.ok(u.html().includes(u.t('source_history.loading')))
    await u.flush(); assert.equal(u.calls.length, 1)
    const html = u.html()
    assert.ok(html.includes('ext. 548')); assert.ok(html.includes('2026-12-13'))
    assert.ok(html.indexOf('Current business website') < html.indexOf('Original registry'))
    assert.ok(html.includes(u.t('fields.verified_on')) && html.includes(u.t('source_history.saved_on')))
    assert.ok(html.includes('dateTime="2026-12-13"') && html.includes('dateTime="2026-12-13T03:00:00+00:00"'))
    const checked = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeZone: 'UTC' }).format(new Date('2026-12-13T00:00:00Z'))
    assert.ok(html.includes(checked), 'Date-only source review must not shift to the previous DR calendar day')
    assert.ok(html.includes('&lt;script&gt;') && html.includes('&lt;img'))
    assert.ok(!html.includes('<script>') && !html.includes('<img'))
    assert.ok(html.includes('href="https://example.invalid/current"'))
    assert.ok(html.includes('http://example.invalid/original') && !html.includes('href="http:'))
    u.toggle(false); assert.equal(u.calls[0].signal.aborted, true); assert.ok(!u.html().includes('ext. 548'))
    u.unmount()
  }
})

test('actual component loads only explicit pages, clears old rows while loading, and handles an emptied final page', async () => {
  const second = deferred(), u = ui((id, offset) => offset === 0 ? Promise.resolve(page(id, 0, 21)) : second.promise)
  await u.flush(); u.toggle(true); await u.flush()
  assert.deepEqual(u.calls.map(call => call.offset), [0])
  assert.equal(u.button('previous').props.disabled, true); assert.equal(u.button('next').props.disabled, false)
  u.button('next').props.onClick(); u.render(); assert.ok(!u.html().includes('Current business website'))
  await u.flush(); assert.deepEqual(u.calls.map(call => call.offset), [0, 20]); assert.equal(u.calls[0].signal.aborted, true)
  second.resolve(page(CONTACT, 20, 2)); await u.flush()
  assert.ok(u.html().includes(u.t('source_history.empty_page')))
  assert.equal(u.button('previous').props.disabled, false); assert.equal(u.button('next').props.disabled, true)
  u.button('previous').props.onClick(); await u.flush()
  assert.deepEqual(u.calls.map(call => call.offset), [0, 20, 0]); assert.ok(u.html().includes('Current business website'))
  u.unmount()
})

test('actual component empty/error/retry states stay local and reopen rereads rather than showing cached observations', async () => {
  let reads = 0
  const u = ui(async () => { if (++reads === 1) throw new Error('Malformed source response'); return page(CONTACT, 0, 0) })
  await u.flush(); u.toggle(true); await u.flush()
  assert.ok(u.html().includes(u.t('source_history.error'))); assert.equal(u.accessLosses.length, 0)
  u.button('retry').props.onClick(); await u.flush()
  assert.ok(u.html().includes(u.t('source_history.empty'))); assert.equal(u.calls.length, 2)
  u.toggle(false); await u.flush(); u.toggle(true); await u.flush(); assert.equal(u.calls.length, 3)
  u.unmount()
})

test('closing, changing contact or unmounting aborts pending requests and rejects late source data and auth failures', async () => {
  for (const action of ['close', 'contact', 'unmount']) for (const settlement of ['data', 'auth_failure']) {
    const held = deferred(), u = ui(() => held.promise)
    await u.flush(); u.toggle(true); await u.flush()
    assert.equal(u.calls.length, 1)
    if (action === 'close') u.toggle(false)
    else if (action === 'contact') u.setContact(OTHER)
    else u.unmount()
    await u.flush()
    assert.equal(u.calls[0].signal.aborted, true); assert.ok(!u.html().includes('Current business website'))
    if (settlement === 'data') held.resolve(page())
    else held.reject({ isAxiosError: true, response: { status: 403 } })
    await u.flush()
    assert.ok(!u.html().includes('Current business website')); assert.equal(u.accessLosses.length, 0)
    assert.equal(u.calls.length, 1, 'Changing contacts must require a new explicit expansion')
    u.unmount()
  }
})

test('current 401/403 clears source rows and signals existing Admin access-loss handling exactly once', async () => {
  for (const status of [401, 403]) {
    const u = ui(async (id, offset) => { if (offset) throw { isAxiosError: true, response: { status } }; return page(id, 0, 21) })
    await u.flush(); u.toggle(true); await u.flush(); assert.ok(u.html().includes('Current business website'))
    u.button('next').props.onClick(); await u.flush()
    assert.equal(u.accessLosses.length, 1); assert.ok(u.html().includes(u.t('source_history.access_lost')))
    assert.ok(!u.html().includes('Current business website')); assert.equal(u.calls[1].signal.aborted, true)
    assert.throws(() => u.button('retry'), 'Access loss does not offer an unscoped panel retry')
    u.unmount()
  }
})

test('Admin integration preserves original evidence separately and both language trees have matching source-specific copy', () => {
  const source = fs.readFileSync(path.join(src, 'pages/admin/TradeContacts.tsx'), 'utf8')
  assert.match(source, /source_history\.original_title/)
  assert.match(source, /entry\.source_details/)
  assert.match(source, /<TradeContactSourceHistory key=\{entry\.id\} contactId=\{entry\.id\} sourceCount=\{entry\.source_count\} onAccessLost=\{onAccessLost\}/)
  assert.equal([...source.matchAll(/<ContactRecord[^>]+onAccessLost=\{clearAccess\}/g)].length, 2)
  assert.match(source, /function clearAccess\(\)[\s\S]*accessEpoch\.current\+\+; setAuthError\(true\); setPage\(emptyPage\); setMap\(null\); setLinkedContact\(null\)/)
  const locales = ['en', 'es'].map(language => JSON.parse(fs.readFileSync(path.join(src, 'locale', language, 'admin.json'), 'utf8')).trade_contacts_page.source_history)
  assert.deepEqual(Object.keys(locales[0]).sort(), Object.keys(locales[1]).sort())
  assert.ok(Object.values(locales[0]).every(Boolean) && Object.values(locales[1]).every(Boolean))
})
