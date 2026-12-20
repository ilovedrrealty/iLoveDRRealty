// Synthetic actual decoders/component handlers. No app, browser, network or message sends.
const { test } = require('node:test'), assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm')
const ts = require('typescript'), React = require('react'), { renderToStaticMarkup } = require('react-dom/server')
const root = path.resolve(__dirname, '..'), src = path.join(root, 'apps/dashboard/src')
const ID = '10000000-0000-4000-8000-000000000001'
const contact = { name: 'Fresh synthetic client', email: 'fresh@example.invalid', phone: '+18095550101' }
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
function load(relative, overrides = {}, globals = {}, suffix = '') {
  const module = { exports: {} }, text = fs.readFileSync(path.join(src, relative), 'utf8')
  const compiled = ts.transpileModule(text, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText
  vm.runInNewContext(compiled + suffix, { module, exports: module.exports, require: name => Object.hasOwn(overrides, name) ? overrides[name] : require(name), AbortController, URL, Set, ...globals })
  return module.exports
}
function api(get) { return load('api/contactSharing.ts', { './axios': { __esModule: true, default: { get } } }) }
const response = data => ({ status: 200, headers: { 'cache-control': 'no-store' }, data })

test('fresh share API uses one minimal scoped endpoint without fetching staff feeds or supplying actor authority', async () => {
  const calls = [], a = api(async (url, options) => { calls.push({ url, options }); return response(contact) }), controller = new AbortController()
  const actual = await a.getContactSharePreview({ kind: 'lead', id: ID }, controller.signal)
  assert.deepEqual(JSON.parse(JSON.stringify(actual)), contact)
  assert.equal(calls.length, 1); assert.equal(calls[0].url, '/contacts/share-preview/lead/' + ID)
  assert.equal(calls[0].options.timeout, 15000); assert.equal(calls[0].options.signal, controller.signal)
  assert.equal(calls[0].options.params, undefined)
  await assert.rejects(a.getContactSharePreview({ kind: 'admin', id: ID }, controller.signal)); assert.equal(calls.length, 1)
})
test('private preview decoder rejects extra private keys, malformed shape and cacheable responses', async () => {
  const a = api(async () => response(contact))
  for (const value of [{ ...contact, notes: 'PRIVATE' }, { ...contact, email: [] }, { ...contact, name: 'x'.repeat(241) }, []]) assert.throws(() => a.decodeContact(value))
  const cached = api(async () => ({ status: 200, headers: {}, data: contact }))
  await assert.rejects(cached.getContactSharePreview({ kind: 'user', id: ID }, new AbortController().signal))
})
test('assigned-client decoder rejects duplicate IDs, oversized pages and page mismatches', async () => {
  const row = { id: ID, ...contact }, page = { items: [row], total: 1, page: 1, page_size: 50 }, a = api(async () => response(page))
  assert.equal(a.decodeClients(page, 1).items.length, 1)
  for (const value of [{ ...page, items: [row, row], total: 2 }, { ...page, items: Array(51).fill(row), total: 51 }, { ...page, page: 2 }, { ...page, private: 'PRIVATE' }]) assert.throws(() => a.decodeClients(value, 1))
  const calls = [], b = api(async (url, options) => { calls.push({ url, options }); return response(page) })
  await b.getAssignedClients(1, 'Synthetic', new AbortController().signal)
  assert.equal(calls[0].url, '/realtor/clients'); assert.deepEqual(JSON.parse(JSON.stringify(calls[0].options.params)), { page: 1, q: 'Synthetic' })
})

function dialog(fetcher) {
  const slots = [], effects = [], copied = [], windows = [], native = [], locations = []
  let cursor, tree, html, closed = false
  const next = kind => { const index = cursor++; if (!slots[index]) slots[index] = { kind }; assert.equal(slots[index].kind, kind); return slots[index] }
  const hooks = { ...React,
    useState(initial) { const slot = next('state'); if (!Object.hasOwn(slot, 'value')) slot.value = typeof initial === 'function' ? initial() : initial; return [slot.value, value => { slot.value = typeof value === 'function' ? value(slot.value) : value }] },
    useRef(initial) { return next('ref').value ??= { current: initial } },
    useId() { return next('id').value ??= 'synthetic-' + cursor },
    useEffect(callback, deps) { const slot = next('effect'); if (!slot.deps || deps.some((value, index) => value !== slot.deps[index])) { slot.deps = [...deps]; effects.push({ slot, callback }) } },
  }
  const document = { activeElement: null, body: { style: { overflow: '' } }, addEventListener() {}, removeEventListener() {} }
  const window = { location: { assign: value => locations.push(value) }, open: () => { const popup = { opener: null, closed: false, location: { replace: value => { popup.url = value } }, close() { popup.closed = true } }; windows.push(popup); return popup } }
  const navigator = { clipboard: { writeText: async value => copied.push(value) }, share: async value => native.push(value) }
  const model = load('lib/contactShare.ts')
  const component = load('components/shared/ShareContactDialog.tsx', {
    react: hooks, 'react-dom': { createPortal: value => value }, 'react-i18next': { useTranslation: () => ({ t: key => key }) },
    '../../lib/contactShare': model, '../../api/contactSharing': { getContactSharePreview: fetcher },
  }, { document, window, navigator, HTMLElement: class {} }, '\nmodule.exports.__Dialog = ShareContactDialog;').__Dialog
  function render() { cursor = 0; tree = component({ contact: { name: 'CACHED-PRIVATE', email: 'cached@example.invalid' }, source: { kind: 'lead', id: ID }, onClose() { closed = true } }); html = renderToStaticMarkup(tree); return html }
  async function flush() { for (let i = 0; i < 8; i++) { render(); for (const effect of effects.splice(0)) { effect.slot.cleanup?.(); effect.slot.cleanup = effect.callback() } for (let j = 0; j < 12; j++) await Promise.resolve() } return render() }
  function nodes() { const found = []; const visit = value => { if (Array.isArray(value)) return value.forEach(visit); if (!React.isValidElement(value)) return; found.push(value); visit(value.props.children) }; visit(tree); return found }
  const find = predicate => { const values = nodes().filter(predicate); assert.equal(values.length, 1); return values[0] }
  const button = label => find(node => node.type === 'button' && node.props.children === label)
  const permit = async () => { const inputs = nodes().filter(node => node.type === 'input' && node.props.type === 'checkbox'); inputs.at(-1).props.onChange({ target: { checked: true } }); await flush() }
  return { render, flush, find, button, permit, copied, windows, native, locations, checkboxes: () => nodes().filter(node => node.type === 'input' && node.props.type === 'checkbox'), get html() { return html }, unmount() { for (const slot of slots) slot.cleanup?.() }, closed: () => closed }
}
test('scoped dialog displays no cached private fields and remains unavailable after current access refusal', async () => {
  const held = deferred(), u = dialog(() => held.promise)
  await u.flush(); assert.equal(u.html.includes('CACHED-PRIVATE'), false); assert.equal(u.html.includes('cached@example.invalid'), false)
  held.reject(new Error('Forbidden')); await u.flush()
  assert.ok(u.html.includes('review_unavailable')); assert.equal(u.html.includes('Exact message'), false)
  assert.equal(u.copied.length + u.windows.length + u.native.length, 0)
})
test('revocation after preview clears contact and refuses clipboard sharing', async () => {
  let reads = 0; const u = dialog(async () => { if (++reads === 1) return contact; throw new Error('Reassigned') })
  await u.flush(); await u.permit(); u.button('copy').props.onClick(); await u.flush()
  assert.equal(reads, 2); assert.equal(u.copied.length, 0); assert.ok(u.html.includes('review_unavailable')); assert.equal(u.html.includes(contact.name), false)
})
test('changed contact resets permission before sharing and never silently sends the new details', async () => {
  let reads = 0; const u = dialog(async () => ++reads === 1 ? contact : { ...contact, name: 'Updated synthetic client' })
  await u.flush(); await u.permit(); u.button('copy').props.onClick(); await u.flush()
  assert.equal(u.copied.length, 0); assert.ok(u.html.includes('review_changed')); assert.ok(u.html.includes('Updated synthetic client'))
  assert.equal(u.button('copy').props.disabled, true)
  await u.permit(); u.button('copy').props.onClick(); await u.flush()
  assert.deepEqual(u.copied, ['name: Updated synthetic client'])
})
test('concurrent copy clicks share no duplicate action and closed stale refresh never copies', async () => {
  let reads = 0; const held = deferred(), u = dialog(() => ++reads === 1 ? Promise.resolve(contact) : held.promise)
  await u.flush(); await u.permit(); const click = u.button('copy').props.onClick
  click(); click(); await u.flush(); assert.equal(reads, 2); assert.equal(u.copied.length, 0)
  u.unmount(); held.resolve(contact); await Promise.resolve(); await Promise.resolve(); assert.equal(u.copied.length, 0)
})
test('WhatsApp reserves a blank composer but closes it on revoked access without putting contact in its URL', async () => {
  let reads = 0; const u = dialog(async () => { if (++reads === 1) return contact; throw new Error('Revoked') })
  await u.flush(); await u.permit()
  const compose = u.button('compose_whatsapp')
  assert.equal(compose.props.href, undefined); compose.props.onClick(); await u.flush()
  assert.equal(u.windows.length, 1); assert.equal(u.windows[0].closed, true); assert.equal(u.windows[0].url, undefined)
})

test('withdrawing a selected field or permission during fresh verification retires every pending external action', async () => {
  for (const action of ['copy', 'native_share', 'compose_email', 'compose_whatsapp']) for (const withdrawal of ['field', 'permission']) {
    let reads = 0; const held = deferred(), u = dialog(() => ++reads === 1 ? Promise.resolve(contact) : held.promise)
    await u.flush()
    u.checkboxes()[1].props.onChange({ target: { checked: true } }); await u.flush(); await u.permit()
    u.button(action).props.onClick(); await u.flush(); assert.equal(reads, 2)
    const inputs = u.checkboxes()
    ;(withdrawal === 'field' ? inputs[1] : inputs.at(-1)).props.onChange({ target: { checked: false } })
    held.resolve(contact); await u.flush()
    assert.equal(u.copied.length + u.native.length + u.locations.length, 0)
    assert.ok(u.windows.every(popup => popup.closed && popup.url === undefined))
  }
})

test('scoped composers expose buttons without private payload hrefs or alternate anchor actions', async () => {
  const u = dialog(async () => contact); await u.flush(); await u.permit()
  for (const kind of ['compose_email', 'compose_whatsapp']) {
    const control = u.button(kind); assert.equal(control.props.href, undefined); assert.equal(control.props.onAuxClick, undefined)
  }
  assert.equal(u.html.includes('href="mailto:'), false); assert.equal(u.html.includes('href="https://wa.me/'), false)
})

test('scoped copy, native share and manual composers retain the selected office extension after fresh review', async () => {
  const fresh = { ...contact, phone: '+1 (809) 555-0101 ext. 548' }
  const expected = `name: ${fresh.name}\nphone: +18095550101 ext. 548`
  for (const action of ['copy', 'native_share', 'compose_email', 'compose_whatsapp']) {
    let reads = 0
    const u = dialog(async () => { reads += 1; return fresh })
    await u.flush()
    u.checkboxes()[2].props.onChange({ target: { checked: true } }); await u.flush(); await u.permit()
    u.button(action).props.onClick(); await u.flush()
    assert.equal(reads, 2, 'Every sharing action rechecks the current scoped contact')
    if (action === 'copy') assert.deepEqual(u.copied, [expected])
    else if (action === 'native_share') assert.deepEqual(JSON.parse(JSON.stringify(u.native)), [{ text: expected }])
    else if (action === 'compose_email') {
      assert.equal(u.locations.length, 1)
      const url = new URL(u.locations[0]); assert.equal(url.pathname, ''); assert.equal(url.searchParams.get('body'), expected)
    } else {
      assert.equal(u.windows.length, 1); assert.equal(u.windows[0].closed, false)
      const url = new URL(u.windows[0].url)
      assert.equal(url.origin, 'https://wa.me'); assert.equal(url.pathname, '/'); assert.equal(url.searchParams.get('text'), expected)
    }
    u.unmount()
  }
})
