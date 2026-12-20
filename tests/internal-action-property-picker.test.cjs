// Source definitions only, UNRUN. Synthetic session/transport/clock; no live requests or provider.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), ts = require('typescript')
const root = path.resolve(__dirname, '..'), src = path.join(root, 'apps/dashboard/src')
const USER = '10000000-0000-4000-8000-000000000001', OTHER = '20000000-0000-4000-8000-000000000002'
const FIRST = '30000000-0000-4000-8000-000000000003', SECOND = '40000000-0000-4000-8000-000000000004'
const clone = x => JSON.parse(JSON.stringify(x))
const session = extra => ({ user_id: USER, role: 'admin', csrf_token: 'a'.repeat(64), model_enabled: false, ...extra })
const item = (id = FIRST) => ({ id, title: 'Villa Cabarete', location: 'Cabarete, Puerto Plata', status: 'active' })
const page = (items = [item()], extra = {}) => ({ items, total: items.length, page: 1, page_size: 10, ...extra })
const deferred = () => { let resolve; const promise = new Promise(r => { resolve = r }); return { promise, resolve } }
async function until(fn) { for (let i = 0; i < 100 && !fn(); i++) await Promise.resolve(); assert.ok(fn()) }
function loader(options = {}) {
  const cache = new Map()
  function load(relative) {
    const filename = path.resolve(src, relative)
    if (cache.has(filename)) return cache.get(filename).exports
    const module = { exports: {} }; cache.set(filename, module)
    const source = fs.readFileSync(filename, 'utf8').replaceAll('import.meta.env.VITE_API_URL', JSON.stringify('https://api.owned.example'))
    const output = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText
    const local = name => name.startsWith('.') ? load(path.relative(src, path.resolve(path.dirname(filename), name + '.ts'))) : require(name)
    vm.runInNewContext(output, { module, exports: module.exports, require: local, URL, URLSearchParams, Response,
      AbortController, TextEncoder, TextDecoder, setTimeout, clearTimeout, queueMicrotask,
      fetch: options.fetch ?? (() => { throw Error('Unexpected synthetic fetch') }) }, { filename })
    return module.exports
  }
  return { load }
}
class Clock {
  tasks = new Map(); n = 0
  later(fn) { const n = ++this.n; this.tasks.set(n, fn); return n }
  cancel(n) { this.tasks.delete(n) }
  flush() { const list = [...this.tasks.values()]; this.tasks.clear(); list.forEach(fn => fn()) }
}
class Events {
  listeners = new Map()
  addEventListener(name, fn) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(fn) }
  removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn) }
  emit(name) { for (const fn of this.listeners.get(name) ?? []) fn() }
}
function fixture(options = {}) {
  const load = loader().load, lib = load('lib/internalActionPropertyPicker.ts'), api = load('api/internalActionListings.ts')
  const clock = new Clock(), calls = [], targets = []
  const wire = {
    session: async signal => { const n = calls.filter(c => c.kind === 'session').length + 1; calls.push({ kind: 'session', signal })
      return options.session ? options.session(n, signal) : session() },
    search: async (s, query, signal) => { calls.push({ kind: 'search', query, signal });
      return options.search ? options.search(s, query, signal) : page() },
  }
  const scope = options.scope ?? { userId: USER, role: 'admin', workspace: 'Admin' }
  const controller = new lib.InternalActionPropertyPicker(wire, scope, id => targets.push(id), clock, options.accessChanged)
  return { ...lib, api, controller, clock, calls, targets, InternalAssistantError: load('api/internalAssistant.ts').InternalAssistantError }
}
async function ready(e) { e.controller.change('Cabarete'); e.clock.flush(); await until(() => e.controller.getSnapshot().stage === 'ready') }

test('fixed existing Admin GET uses cookies and client no-store and projects away every private full-row field', async () => {
  const calls = [], api = loader({ fetch: async (url, options) => { calls.push({ url, options }); return new Response(JSON.stringify(page([
    { ...item(), user_email: 'private@example.test', owner_phone: 'private', description: 'private', paypal: 'private', photos: ['private'] },
  ])), { headers: { 'Content-Type': 'application/json' } }) } }).load('api/internalActionListings.ts')
  const result = await api.internalActionListingsAPI.search(session(), { q: ' Cabarete & villa ', status: 'active', page: 1 }, new AbortController().signal)
  const req = calls[0], url = new URL(req.url)
  assert.equal(url.origin, 'https://api.owned.example'); assert.equal(url.pathname, '/admin/listings')
  assert.equal(url.searchParams.get('q'), 'Cabarete & villa'); assert.equal(url.searchParams.get('page_size'), '10')
  assert.equal(url.searchParams.get('status'), 'active'); assert.equal(url.searchParams.get('page'), '1')
  assert.equal(req.options.method, 'GET'); assert.equal(req.options.credentials, 'include'); assert.equal(req.options.cache, 'no-store')
  assert.equal(req.options.redirect, 'error'); assert.equal(req.options.referrerPolicy, 'no-referrer')
  assert.deepEqual(clone(result.items), [item()]); assert.deepEqual(Object.keys(result.items[0]).sort(), ['id', 'location', 'status', 'title'])
})

test('raw JSON replies are bounded and malformed full rows, duplicates and response pagination cannot escape', async () => {
  const api = loader().load('api/internalActionListings.ts'), q = { q: '', status: 'all', page: 1 }
  for (const reply of [page([item(), item()]), page([{ ...item(), id: 'not-id' }]), page([{ ...item(), status: 'unknown' }]),
    page([{ ...item(), title: '\ud800' }]), page([{ ...item(), location: 'x'.repeat(201) }]), page([], { page: 2 }),
    page([], { page_size: 500 }), page([], { total: -1 }), { ...page(), extra: 'private' }, page(Array(11).fill(item()))]) {
    assert.throws(() => api.decodePropertyChoices(reply, q))
  }
  const bounded = loader({ fetch: async () => new Response(JSON.stringify(page([{ ...item(), description: 'x'.repeat(1048576) }])),
    { headers: { 'Content-Type': 'application/json' } }) }).load('api/internalActionListings.ts')
  await assert.rejects(() => bounded.internalActionListingsAPI.search(session(), q, new AbortController().signal), e => e.code === 'protocol')
})

test('invalid query, page or role is rejected before any fetch and query text cannot replace the fixed route', async () => {
  let calls = 0
  const api = loader({ fetch: () => { calls++; throw Error('Unexpected') } }).load('api/internalActionListings.ts')
  for (const q of [{ q: 'a', status: 'all', page: 1 }, { q: 'x'.repeat(121), status: 'all', page: 1 },
    { q: 'ok', status: 'foreign', page: 1 }, { q: 'ok', status: 'all', page: 1001 }, { q: 'ok', status: 'all', page: 0 }]) {
    await assert.rejects(() => api.internalActionListingsAPI.search(session(), q, new AbortController().signal))
  }
  await assert.rejects(() => api.internalActionListingsAPI.search(session({ role: 'buyer' }), { q: '', status: 'all', page: 1 }, new AbortController().signal), e => e.code === 'access-changed')
  assert.equal(calls, 0)
})

test('one latest debounced search performs fresh before and after sessions and supports explicit browsing', async () => {
  const e = fixture(); assert.equal(e.calls.length, 0)
  e.controller.change('Ca'); e.controller.change('Caba'); e.controller.change('Cabarete')
  assert.equal(e.clock.tasks.size, 1); assert.equal(e.calls.length, 0)
  e.clock.flush(); await until(() => e.controller.getSnapshot().stage === 'ready')
  assert.deepEqual(e.calls.map(x => x.kind), ['session', 'search', 'session'])
  assert.equal(e.calls[1].query.q, 'Cabarete')
  e.controller.browse(); await until(() => e.calls.filter(x => x.kind === 'search').length === 2 && e.controller.getSnapshot().stage === 'ready')
  assert.equal(e.calls.filter(x => x.kind === 'search')[1].query.q, '')
})

test('older ignored-abort results cannot replace a newer query or its selected exact UUID', async () => {
  const old = deferred(), e = fixture({ search: (_s, query) => query.q === 'older' ? old.promise : page([item(SECOND)]) })
  e.controller.change('older'); e.clock.flush(); await until(() => e.calls.some(x => x.kind === 'search'))
  const oldSignal = e.calls.find(x => x.kind === 'search').signal
  e.controller.change('newer'); assert.equal(oldSignal.aborted, true); e.clock.flush()
  await until(() => e.controller.getSnapshot().stage === 'ready'); e.controller.choose(SECOND)
  old.resolve(page()); await until(() => e.controller.getSnapshot().selected?.id === SECOND)
  await Promise.resolve(); assert.equal(e.controller.getSnapshot().items[0].id, SECOND); assert.equal(e.targets.at(-1), SECOND)
})

test('editing query or status synchronously clears selected labels and the action target before debounce', async () => {
  const e = fixture(); await ready(e); e.controller.choose(FIRST)
  assert.equal(e.targets.at(-1), FIRST)
  e.controller.change('Sosua', 'draft')
  assert.equal(e.targets.at(-1), ''); assert.equal(e.controller.getSnapshot().selected, null); assert.equal(e.controller.getSnapshot().items.length, 0)
  assert.equal(e.controller.getSnapshot().status, 'draft'); assert.equal(e.calls.filter(x => x.kind === 'search').length, 1)
})

test('only a current result can populate a target and selection never calls preview or execute', async () => {
  const e = fixture(); e.controller.choose(FIRST); assert.equal(e.targets.length, 0)
  await ready(e); const before = e.calls.length
  e.controller.choose(SECOND); assert.equal(e.controller.getSnapshot().selected, null)
  e.controller.choose(FIRST); assert.equal(e.controller.getSnapshot().selected.title, 'Villa Cabarete')
  assert.equal(e.targets.at(-1), FIRST); assert.equal(e.calls.length, before)
  e.controller.manual(); assert.equal(e.controller.getSnapshot().selected, null); assert.equal(e.controller.getSnapshot().items.length, 0)
  e.controller.choose(FIRST); assert.equal(e.targets.at(-1), FIRST) // No new choice from the retired result set.
})

test('bounded pagination clears selection and cannot jump outside current result range or page 1000', async () => {
  const e = fixture({ search: (_s, q) => page([item(q.page === 1 ? FIRST : SECOND)], { total: 20000, page: q.page }) })
  await ready(e); e.controller.choose(FIRST); e.controller.page(1001)
  assert.equal(e.controller.getSnapshot().selected.id, FIRST)
  e.controller.page(2); assert.equal(e.targets.at(-1), ''); assert.equal(e.controller.getSnapshot().items.length, 0)
  await until(() => e.controller.getSnapshot().stage === 'ready'); assert.equal(e.calls.filter(x => x.kind === 'search').at(-1).query.page, 2)
  assert.equal(e.controller.getSnapshot().items[0].id, SECOND)
})

test('same-role actor change at final session withholds all fetched names and clears target', async () => {
  let accessChanges = 0
  const e = fixture({ session: n => session(n === 2 ? { user_id: OTHER } : {}), accessChanged: () => { accessChanges++ } }); e.controller.browse()
  await until(() => e.controller.getSnapshot().stage === 'access-changed')
  assert.equal(e.controller.getSnapshot().items.length, 0); assert.equal(e.controller.getSnapshot().query, ''); assert.equal(e.targets.at(-1), '')
  e.controller.browse(); assert.equal(e.calls.length, 3); assert.equal(accessChanges, 1)
})

test('renewed same-actor token and downgraded role cannot release prior-session labels', async () => {
  for (const change of [{ csrf_token: 'b'.repeat(64) }, { role: 'realtor' }]) {
    const e = fixture({ session: n => session(n === 2 ? change : {}) }); e.controller.browse()
    await until(() => e.controller.getSnapshot().stage === 'access-changed'); assert.equal(e.controller.getSnapshot().items.length, 0)
  }
})

test('ordinary role and wrong current actor dispatch no Admin listing read', async () => {
  for (const role of ['buyer', 'owner', 'realtor']) {
    const e = fixture({ scope: { userId: USER, role, workspace: 'Admin' } })
    e.controller.browse(); e.controller.change('Cabarete'); e.clock.flush(); assert.equal(e.calls.length, 0)
  }
  const e = fixture({ session: () => session({ user_id: OTHER }) }); e.controller.browse()
  await until(() => e.controller.getSnapshot().stage === 'access-changed'); assert.deepEqual(e.calls.map(x => x.kind), ['session'])
})

test('hide cancels both waiting and active callbacks without automatic restoration on focus return', async () => {
  const held = deferred(), e = fixture({ search: () => held.promise })
  e.controller.change('private query'); e.controller.hide(); e.clock.flush(); assert.equal(e.calls.length, 0)
  e.controller.change('private query'); e.clock.flush(); await until(() => e.calls.some(x => x.kind === 'search'))
  e.controller.hide(); held.resolve(page()); await Promise.resolve(); await Promise.resolve()
  assert.equal(e.controller.getSnapshot().stage, 'idle'); assert.equal(e.controller.getSnapshot().query, '')
  assert.equal(e.controller.getSnapshot().items.length, 0); assert.equal(e.calls.filter(x => x.kind === 'search').length, 1)
})

test('every browser privacy event clears labels and navigation permanently retires until explicit activation', async () => {
  for (const event of ['blur', 'pagehide', 'focus', 'pageshow', 'storage', 'visibilitychange', 'popstate', 'ildr:before-dashboard-navigation']) {
    const e = fixture(), browser = new Events(), pageEvents = new Events()
    const clean = e.bindPropertyPickerLifecycle(e.controller, browser, pageEvents)
    await ready(e); e.controller.choose(FIRST)
    ;(event === 'visibilitychange' ? pageEvents : browser).emit(event)
    assert.equal(e.controller.getSnapshot().query, ''); assert.equal(e.controller.getSnapshot().items.length, 0); assert.equal(e.targets.at(-1), '')
    if (['popstate', 'ildr:before-dashboard-navigation'].includes(event)) {
      const n = e.calls.length; e.controller.browse(); e.clock.flush(); assert.equal(e.calls.length, n)
    }
    clean(); assert.equal(e.controller.getSnapshot().stage, 'retired')
    assert.ok([...browser.listeners.values(), ...pageEvents.listeners.values()].every(x => x.size === 0))
  }
})

test('actor/workspace activation and disposal invalidate late callbacks and erase private search state', async () => {
  const held = deferred(), e = fixture({ search: () => held.promise })
  e.controller.change('private location'); e.clock.flush(); await until(() => e.calls.some(x => x.kind === 'search'))
  e.controller.activate({ userId: OTHER, role: 'admin', workspace: 'Admin' }); held.resolve(page()); await Promise.resolve(); await Promise.resolve()
  assert.equal(e.controller.getSnapshot().items.length, 0); assert.equal(e.controller.getSnapshot().query, '')
  assert.match(e.controller.getSnapshot().scope, new RegExp(OTHER))
  e.controller.dispose(); assert.equal(e.controller.getSnapshot().stage, 'retired'); assert.equal(e.targets.at(-1), '')
})

test('access errors discard response bodies and unavailable requests never display server error text', async () => {
  for (const code of [401, 403, 500]) {
    const api = loader({ fetch: async () => new Response('private server diagnostics', { status: code }) }).load('api/internalActionListings.ts')
    await assert.rejects(() => api.internalActionListingsAPI.search(session(), { q: '', status: 'all', page: 1 }, new AbortController().signal),
      e => e.code === (code === 500 ? 'unavailable' : 'access-changed') && !e.message.includes('private'))
  }
})

test('actual session adapter access failure closes the containing assistant without dispatching a listing read', async () => {
  let changes = 0
  const e = fixture({ session: () => { throw new e.InternalAssistantError('access-changed') }, accessChanged: () => { changes++ } })
  e.controller.browse(); await until(() => e.controller.getSnapshot().stage === 'access-changed')
  assert.equal(changes, 1); assert.deepEqual(e.calls.map(x => x.kind), ['session']); assert.equal(e.targets.at(-1), '')
})

test('aborted API reads do not release a late body even when a synthetic fetch ignores abort', async () => {
  const held = deferred(), signal = new AbortController()
  const api = loader({ fetch: () => held.promise }).load('api/internalActionListings.ts')
  const pending = api.internalActionListingsAPI.search(session(), { q: '', status: 'all', page: 1 }, signal.signal)
  signal.abort(); held.resolve(new Response(JSON.stringify(page()), { headers: { 'Content-Type': 'application/json' } }))
  await assert.rejects(() => pending, e => e.code === 'canceled')
})
