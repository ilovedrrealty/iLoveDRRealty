// Source definitions only, UNRUN. Synthetic transport/controller, no server or provider.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm')
const ts = require('typescript')
const root = path.resolve(__dirname, '..'), src = path.join(root, 'apps/dashboard/src')
const USER = '10000000-0000-4000-8000-000000000001', OTHER = '20000000-0000-4000-8000-000000000002'
const TARGET = '30000000-0000-4000-8000-000000000003', REQUEST = '40000000-0000-4000-8000-000000000004'
const PREVIEW = '50000000-0000-4000-8000-000000000005', EVENT = '60000000-0000-4000-8000-000000000006'
const clone = v => JSON.parse(JSON.stringify(v))
const session = extra => ({ user_id: USER, role: 'admin', csrf_token: 'a'.repeat(64), model_enabled: false, ...extra })
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
async function until(fn) { for (let i = 0; i < 60 && !fn(); i++) await Promise.resolve(); assert.ok(fn()) }
function loader(options = {}) {
  const cache = new Map()
  function load(relative) {
    const filename = path.resolve(src, relative)
    if (cache.has(filename)) return cache.get(filename).exports
    const module = { exports: {} }; cache.set(filename, module)
    const source = fs.readFileSync(filename, 'utf8').replaceAll('import.meta.env.VITE_API_URL', JSON.stringify('https://api.owned.example'))
    const output = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
    const local = name => name.startsWith('.') ? load(path.relative(src, path.resolve(path.dirname(filename), name + '.ts'))) : require(name)
    vm.runInNewContext(output, { module, exports: module.exports, require: local, URL, Response, AbortController,
      TextEncoder, TextDecoder, Set, Date, queueMicrotask, setTimeout, clearTimeout, crypto: { randomUUID: () => REQUEST },
      fetch: options.fetch ?? (() => { throw new Error('Unexpected synthetic fetch') }) }, { filename })
    return module.exports
  }
  return { load }
}
function receipt(extra = {}) {
  const action = extra.action ?? 'listing.edit', payload = extra.payload ?? { title: 'Owned changed' }
  const before = action === 'listing.create_draft' ? {} : action === 'listing.archive' ? { status: 'active' }
    : { status: 'active', ...Object.fromEntries(Object.keys(payload).map(k => [k, k === 'title' ? 'Owned original' : '100.00'])) }
  const after = action === 'listing.archive' ? { status: 'archived' } : { ...payload, status: action === 'listing.create_draft' ? 'draft' : 'active' }
  const prefix = { 'listing.create_draft': 'CREATE DRAFT ', 'listing.edit': 'EDIT LISTING ', 'listing.archive': 'ARCHIVE LISTING ' }[action]
  const effects = action === 'listing.create_draft' ? ['private_draft_not_published'] : action === 'listing.archive'
    ? ['soft_archive_not_physical_delete', 'room_tour_and_staged_tour_bindings_invalidated'] : ['share_image_cleared_no_external_generation']
  const state = extra.state ?? 'pending'
  return { request_id: extra.request_id ?? REQUEST, preview_id: PREVIEW, preview_sha256: 'b'.repeat(64), state,
    expires_at: '2026-12-07T01:10:00+00:00', preview: { action, target_id: TARGET, before, after, effects, confirmation: prefix + TARGET },
    executed_at: state === 'executed' ? '2026-12-07T01:01:00+00:00' : null, model_executed: false,
    result: state === 'executed' ? { code: 'executed', listing_id: TARGET, status: after.status, event_id: EVENT, external_actions: 0 }
      : state === 'expired' ? { code: 'preview_expired' } : state === 'refused' ? { code: 'target_changed' } : null }
}
function fixture(options = {}) {
  const load = loader().load, api = load('api/internalAssistantActions.ts')
  const { InternalPropertyActionsController, bindPropertyActionLifecycle } = load('lib/internalAssistantActions.ts')
  const { browserActionContinuity } = load('lib/internalActionContinuity.ts')
  const storage = options.storage ?? new MemoryStorage(), continuity = browserActionContinuity(() => storage)
  const calls = [], wire = {
    session: async signal => { calls.push({ kind: 'session', signal }); return options.session
      ? options.session(calls.filter(c => c.kind === 'session').length, signal) : session() },
    preview: async (s, id, intent, signal) => { calls.push({ kind: 'preview', session: s, id, intent, signal });
      return options.preview ? options.preview(s, id, intent, signal) : receipt({ action: intent.action, payload: clone(intent.payload), request_id: id }) },
    execute: async (s, r, text, signal) => { calls.push({ kind: 'execute', session: s, receipt: r, text, signal });
      return options.execute ? options.execute(s, r, text, signal) : receipt({ state: 'executed' }) },
    status: async (s, id, signal) => { calls.push({ kind: 'status', session: s, id, signal }); return options.status ? options.status(s, id, signal) : receipt({ request_id: id }) },
  }
  let ids = 0
  const controller = new InternalPropertyActionsController(wire, options.scope ?? { userId: USER, role: 'admin', workspace: 'Admin' }, continuity, () => { ids++; return ids === 1 ? REQUEST : '70000000-0000-4000-8000-000000000007' })
  return { api, controller, calls, storage, continuity, bindPropertyActionLifecycle, ids: () => ids }
}
function editPlan(e) { e.controller.choose('listing.edit'); e.controller.edit('target', TARGET); e.controller.edit('title', 'Owned changed') }
async function ready(e) { editPlan(e); await e.controller.preview(); assert.equal(e.controller.getSnapshot().stage, 'ready') }
function confirm(e) { e.controller.confirmText(e.controller.getSnapshot().receipt.preview.confirmation) }
class Events {
  listeners = new Map()
  addEventListener(name, fn) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(fn) }
  removeEventListener(name, fn) { this.listeners.get(name)?.delete(fn) }
  emit(name) { for (const fn of this.listeners.get(name) ?? []) fn() }
}
class MemoryStorage {
  values = new Map()
  getItem(key) { return this.values.get(key) ?? null }
  setItem(key, value) { this.values.set(key, value) }
  removeItem(key) { this.values.delete(key) }
}

test('finite core intent normalizes money and refuses authority, media, unbounded or malformed facts', () => {
  const a = loader().load('api/internalAssistantActions.ts')
  assert.deepEqual(clone(a.normalizePropertyIntent({ action: 'listing.edit', target_id: TARGET, payload: { title: '  Owned  ', price: '12.5', bathrooms: 2.5 } })),
    { action: 'listing.edit', target_id: TARGET, payload: { title: 'Owned', price: '12.50', bathrooms: 2.5 } })
  for (const payload of [{ status: 'active' }, { role: 'admin' }, { images: ['https://outside.example'] }, { title: '' },
    { price: '01' }, { price: 'NaN' }, { price: '-1' }, { bedrooms: 1.5 }, { bathrooms: 1.25 },
    { description: '😀'.repeat(2000) }, { title: '\ud800' }, {}]) assert.throws(() => a.normalizePropertyIntent({ action: 'listing.edit', target_id: TARGET, payload }))
  assert.throws(() => a.normalizePropertyIntent({ action: 'listing.create_draft', payload: { title: 'Missing required' } }))
  assert.throws(() => a.normalizePropertyIntent({ action: 'listing.archive', target_id: TARGET, payload: { title: 'No' } }))
})

test('receipt decoder accepts finite saved outcomes and rejects success claims, foreign data and missing effects', () => {
  const a = loader().load('api/internalAssistantActions.ts')
  for (const state of ['pending', 'executed', 'expired', 'refused']) assert.equal(a.decodePropertyActionReceipt(receipt({ state })).state, state)
  for (const changed of [{ ...receipt(), model_executed: true }, { ...receipt(), extra_private: 'PRIVATE' },
    { ...receipt(), executed_at: 'https://outside.example' }, { ...receipt({ state: 'executed' }), result: { code: 'executed' } },
    { ...receipt(), preview: { ...receipt().preview, effects: [] } },
    { ...receipt(), preview: { ...receipt().preview, before: { status: 'active', title: { html: 'PRIVATE' } } } },
    { ...receipt(), preview: { ...receipt().preview, confirmation: 'YES' } },
    { ...receipt(), preview: { ...receipt().preview, after: { title: 'Owned changed', status: 'archived' } } }]) assert.throws(() => a.decodePropertyActionReceipt(changed))
})

test('preview intent and issued binding comparisons include target, every fact, effect and expiry', () => {
  const a = loader().load('api/internalAssistantActions.ts'), r = a.decodePropertyActionReceipt(receipt())
  assert.ok(a.receiptMatchesIntent(r, { action: 'listing.edit', target_id: TARGET, payload: { title: 'Owned changed' } }))
  assert.equal(a.receiptMatchesIntent(r, { action: 'listing.edit', target_id: OTHER, payload: { title: 'Owned changed' } }), false)
  assert.equal(a.receiptMatchesIntent(r, { action: 'listing.edit', target_id: TARGET, payload: { title: 'Other' } }), false)
  assert.ok(a.samePropertyPreview(r, a.decodePropertyActionReceipt(receipt({ state: 'executed' }))))
  assert.equal(a.samePropertyPreview(r, { ...r, expires_at: '2026-12-07T01:11:00Z' }), false)
  assert.equal(a.samePropertyPreview(r, { ...r, preview: { ...r.preview, after: { title: 'Other', status: 'active' } } }), false)
})

test('typed transport sends only fixed paths, actual-session CSRF and issued confirmation without replay', async () => {
  const calls = [], replies = [receipt(), receipt({ state: 'executed' }), receipt({ state: 'executed' })]
  const a = loader({ fetch: async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify(replies.shift()),
    { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }) } }).load('api/internalAssistantActions.ts')
  const signal = new AbortController().signal, r = await a.internalPropertyActionsAPI.preview(session(), REQUEST,
    { action: 'listing.edit', target_id: TARGET, payload: { title: 'Owned changed' } }, signal)
  await a.internalPropertyActionsAPI.execute(session(), r, r.preview.confirmation, signal)
  await a.internalPropertyActionsAPI.status(session(), REQUEST, signal)
  assert.deepEqual(calls.map(c => c.url), ['preview', 'execute', 'status'].map(p => 'https://api.owned.example/internal/assistant/actions/' + p))
  assert.deepEqual(Object.keys(JSON.parse(calls[1].init.body)).sort(), ['confirmation', 'confirmed', 'preview_id', 'preview_sha256', 'request_id'])
  assert.equal(JSON.parse(calls[1].init.body).confirmed, true)
  assert.deepEqual(JSON.parse(calls[2].init.body), { request_id: REQUEST })
  for (const { init } of calls) { assert.equal(init.credentials, 'include'); assert.equal(init.cache, 'no-store');
    assert.equal(init.redirect, 'error'); assert.equal(init.headers['X-Internal-Assistant-CSRF'], session().csrf_token)
    assert.equal(init.headers.Origin, undefined); assert.equal(init.headers.Authorization, undefined) }
})

test('transport refuses non-Admin, oversized body and wrong confirmation before any synthetic fetch', async () => {
  let calls = 0
  const a = loader({ fetch: async () => { calls++; throw new Error('Unexpected') } }).load('api/internalAssistantActions.ts')
  const signal = new AbortController().signal
  await assert.rejects(a.internalPropertyActionsAPI.status(session({ role: 'buyer' }), REQUEST, signal), e => e.code === 'access-changed')
  assert.throws(() => a.internalPropertyActionsAPI.execute(session(), receipt(), 'yes', signal), e => e.code === 'invalid')
  assert.throws(() => a.internalPropertyActionsAPI.preview(session(), REQUEST, { action: 'listing.edit', target_id: TARGET,
    payload: { description: '😀'.repeat(2000) } }, signal), e => e.code === 'invalid')
  assert.equal(calls, 0)
})

test('transport erases private malformed access errors and enforces response bounds and no-store', async () => {
  for (const status of [401, 403, 409]) {
    const a = loader({ fetch: async () => new Response('PRIVATE ignored', { status }) }).load('api/internalAssistantActions.ts')
    await assert.rejects(a.internalPropertyActionsAPI.status(session(), REQUEST, new AbortController().signal), e => e.code === 'access-changed' && !e.message.includes('PRIVATE'))
  }
  for (const response of [() => new Response(JSON.stringify(receipt()), { headers: { 'content-type': 'application/json' } }),
    () => new Response('x'.repeat(65537), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }),
    () => new Response(JSON.stringify({ error: 'assistant_disabled', private: 'PRIVATE' }), { status: 503,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } })]) {
    const a = loader({ fetch: response }).load('api/internalAssistantActions.ts')
    await assert.rejects(a.internalPropertyActionsAPI.status(session(), REQUEST, new AbortController().signal), e => e.code === 'protocol' && !e.message.includes('PRIVATE'))
  }
})

test('buyer, owner and realtor controllers cannot gain write or recovery requests', async () => {
  for (const role of ['buyer', 'owner', 'realtor']) {
    const e = fixture({ scope: { userId: USER, role, workspace: role } })
    editPlan(e); await e.controller.preview(); await e.controller.execute(); await e.controller.recover(REQUEST)
    assert.equal(e.calls.length, 0); assert.equal(e.ids(), 0)
  }
})

test('fresh actual same-role account mismatch refuses preview before sending private intent', async () => {
  const e = fixture({ session: async () => session({ user_id: OTHER }) }); editPlan(e); await e.controller.preview()
  assert.equal(e.controller.getSnapshot().stage, 'access-changed')
  assert.deepEqual(clone(e.controller.getSnapshot().draft.fields), { type: 'villa', transaction: 'sale', currency: 'USD' })
  assert.equal(e.calls.filter(c => c.kind === 'preview').length, 0)
})

test('direct actions use current Admin authorization independently of read-chat model availability', async () => {
  const e = fixture({ session: async () => session({ model_enabled: false }) }); await ready(e)
  assert.equal(e.calls.filter(c => c.kind === 'preview').length, 1)
  assert.equal(e.calls.filter(c => c.kind === 'execute').length, 0)
})

test('private draft and archive previews use their finite contract without publishing or implicit execution', async () => {
  const draft = fixture()
  draft.controller.edit('title', 'Owned draft'); draft.controller.edit('price', '100'); draft.controller.edit('location', 'Owned area')
  await draft.controller.preview()
  const created = draft.calls.find(c => c.kind === 'preview')
  assert.equal(created.intent.target_id, undefined); assert.equal(created.intent.action, 'listing.create_draft')
  assert.equal(draft.controller.getSnapshot().receipt.preview.after.status, 'draft')
  assert.equal(draft.calls.filter(c => c.kind === 'execute').length, 0)
  const archived = fixture(); archived.controller.choose('listing.archive'); archived.controller.edit('target', TARGET)
  await archived.controller.preview()
  assert.deepEqual(clone(archived.calls.find(c => c.kind === 'preview').intent), { action: 'listing.archive', target_id: TARGET, payload: {} })
  assert.equal(archived.controller.getSnapshot().receipt.preview.after.status, 'archived')
  assert.equal(archived.calls.filter(c => c.kind === 'execute').length, 0)
})

test('preview never executes automatically and exact explicit confirmation dispatches once', async () => {
  const held = deferred(), e = fixture({ execute: async () => held.promise }); await ready(e)
  e.controller.confirmText('yes'); await e.controller.execute(); assert.equal(e.calls.filter(c => c.kind === 'execute').length, 0)
  confirm(e); const pending = e.controller.execute(); await until(() => e.calls.some(c => c.kind === 'execute'))
  await e.controller.execute(); e.controller.newIntent(); e.controller.edit('title', 'Other')
  assert.equal(e.calls.filter(c => c.kind === 'execute').length, 1); assert.equal(e.ids(), 1)
  held.resolve(receipt({ state: 'executed' })); await pending
  assert.equal(e.controller.getSnapshot().stage, 'executed')
})

test('held preview cannot change intent or mint another UUID, and wrong-target response remains unconfirmed', async () => {
  const held = deferred(), e = fixture({ preview: async () => held.promise }); editPlan(e)
  const pending = e.controller.preview(); await until(() => e.calls.some(c => c.kind === 'preview'))
  e.controller.choose('listing.archive'); e.controller.edit('title', 'Other'); e.controller.newIntent(); await e.controller.preview()
  assert.equal(e.ids(), 1); assert.equal(e.calls.filter(c => c.kind === 'preview').length, 1)
  held.resolve({ ...receipt(), preview: { ...receipt().preview, target_id: OTHER, confirmation: 'EDIT LISTING ' + OTHER } }); await pending
  assert.equal(e.controller.getSnapshot().stage, 'unknown'); assert.equal(e.controller.getSnapshot().receipt, null)
  e.controller.newIntent(); await e.controller.preview(); assert.equal(e.ids(), 1)
})

test('lost execute outcome recovers pending with the same durable key and requires a new human confirmation', async () => {
  const e = fixture({ execute: async () => { throw new Error('Owned lost response') } }); await ready(e); confirm(e); await e.controller.execute()
  assert.equal(e.controller.getSnapshot().stage, 'unknown'); assert.equal(e.controller.getSnapshot().receipt, null)
  e.controller.newIntent(); await e.controller.preview(); await e.controller.recover(OTHER)
  assert.equal(e.ids(), 1); assert.equal(e.calls.filter(c => c.kind === 'status').length, 0)
  await e.controller.recover(REQUEST)
  assert.equal(e.controller.getSnapshot().stage, 'ready'); assert.equal(e.controller.getSnapshot().confirmation, '')
  assert.equal(e.calls.filter(c => c.kind === 'execute').length, 1)
  await e.controller.execute(); assert.equal(e.calls.filter(c => c.kind === 'execute').length, 1)
})

test('postcommit uncertain response is recovered as executed without another write', async () => {
  const e = fixture({ execute: async () => { throw new Error('Owned postcommit response lost') }, status: async () => receipt({ state: 'executed' }) })
  await ready(e); confirm(e); await e.controller.execute(); await e.controller.recover(REQUEST)
  assert.equal(e.controller.getSnapshot().stage, 'executed'); await e.controller.execute()
  assert.equal(e.calls.filter(c => c.kind === 'execute').length, 1)
  assert.equal(e.calls.filter(c => c.kind === 'status').length, 1); assert.equal(e.ids(), 1)
})

test('final actual account or token change clears private preview/result and retains only recovery reference', async () => {
  for (const change of [{ user_id: OTHER }, { role: 'buyer' }, { csrf_token: 'c'.repeat(64) }]) {
    const e = fixture({ session: async n => session(n === 2 ? change : {}) }); editPlan(e); await e.controller.preview()
    const s = e.controller.getSnapshot(); assert.equal(s.stage, 'access-changed'); assert.equal(s.receipt, null)
    assert.equal(s.confirmation, ''); assert.equal(s.requestId, REQUEST)
    assert.equal(s.draft.fields.title, undefined)
  }
})

test('hide and late execute callback keep an unknown reference, never restore private results or repeat writes', async () => {
  const held = deferred(), e = fixture({ execute: async () => held.promise }); await ready(e); confirm(e)
  const pending = e.controller.execute(); await until(() => e.calls.some(c => c.kind === 'execute'))
  const signal = e.calls.find(c => c.kind === 'execute').signal; e.controller.hide()
  assert.equal(signal.aborted, true); assert.equal(e.controller.getSnapshot().stage, 'unknown')
  held.resolve(receipt({ state: 'executed' })); await pending
  assert.equal(e.controller.getSnapshot().receipt, null); assert.equal(e.controller.getSnapshot().requestId, REQUEST)
  e.controller.newIntent(); await e.controller.preview(); assert.equal(e.ids(), 1)
})

test('navigation retirement refuses save/status until an explicit mount and scope change clears old recovery identity', async () => {
  const e = fixture(), browser = new Events(), page = new Events(), dispose = e.bindPropertyActionLifecycle(e.controller, browser, page)
  await ready(e); browser.emit('ildr:before-dashboard-navigation')
  await e.controller.recover(REQUEST); await e.controller.execute(); e.controller.newIntent()
  assert.equal(e.controller.getSnapshot().stage, 'retired'); assert.equal(e.calls.filter(c => c.kind === 'status').length, 0)
  e.controller.activate({ userId: OTHER, role: 'buyer', workspace: 'Buyer' })
  assert.equal(e.controller.getSnapshot().requestId, null); assert.equal(e.controller.getSnapshot().receipt, null)
  await e.controller.preview(); assert.equal(e.calls.filter(c => c.kind === 'preview').length, 1)
  dispose(); assert.ok([...browser.listeners.values(), ...page.listeners.values()].every(set => set.size === 0))
})

test('actor or workspace replacement during a held confirmation cannot receive the old action result', async () => {
  for (const scope of [{ userId: OTHER, role: 'admin', workspace: 'Admin' }, { userId: USER, role: 'admin', workspace: 'Other' }]) {
    const held = deferred(), e = fixture({ execute: async () => held.promise }); await ready(e); confirm(e)
    const pending = e.controller.execute(); await until(() => e.calls.some(c => c.kind === 'execute'))
    const signal = e.calls.find(c => c.kind === 'execute').signal; e.controller.activate(scope)
    assert.equal(signal.aborted, true); held.resolve(receipt({ state: 'executed' })); await pending
    const s = e.controller.getSnapshot()
    assert.equal(s.stage, scope.userId === USER ? 'unknown' : 'idle')
    assert.equal(s.requestId, scope.userId === USER ? REQUEST : null)
    assert.equal(s.receipt, null); assert.equal(s.confirmation, ''); assert.equal(s.draft.fields.title, undefined)
    assert.equal(e.calls.filter(c => c.kind === 'execute').length, 1)
  }
})

test('visibility, focus and pageshow clear ready proposals synchronously without automatic network recovery', async () => {
  for (const event of ['blur', 'pagehide', 'focus', 'pageshow', 'storage', 'visibilitychange']) {
    const e = fixture(), browser = new Events(), page = new Events(), dispose = e.bindPropertyActionLifecycle(e.controller, browser, page)
    await ready(e); const n = e.calls.length
    ;(event === 'visibilitychange' ? page : browser).emit(event)
    assert.equal(e.controller.getSnapshot().receipt, null); assert.equal(e.controller.getSnapshot().stage, 'unknown')
    assert.equal(e.calls.length, n); dispose()
  }
})

test('duplicate held status checks do not create concurrent recovery or blindly resend execute', async () => {
  const held = deferred(), e = fixture({ status: async () => held.promise })
  const pending = e.controller.recover(REQUEST); await until(() => e.calls.some(c => c.kind === 'status'))
  await e.controller.recover(REQUEST); await e.controller.preview(); await e.controller.execute()
  assert.equal(e.calls.filter(c => c.kind === 'status').length, 1); assert.equal(e.ids(), 0)
  held.resolve(receipt({ state: 'executed' })); await pending
  assert.equal(e.controller.getSnapshot().stage, 'executed'); assert.equal(e.calls.filter(c => c.kind === 'execute').length, 0)
})

test('source wiring keeps independent default-false Admin gate and escaped structured display', () => {
  const panel = fs.readFileSync(path.join(src, 'components/internal/InternalAssistantPanel.tsx'), 'utf8')
  const ui = fs.readFileSync(path.join(src, 'components/internal/InternalPropertyActions.tsx'), 'utf8')
  assert.ok(panel.includes("import.meta.env.VITE_INTERNAL_ASSISTANT_ACTIONS_ENABLED === 'true'"))
  assert.ok(panel.includes("PROPERTY_ACTIONS_ENABLED && scope.role === 'admin'"))
  assert.ok(panel.includes("if (snapshot.stage === 'access-changed') actions.retire()"))
  assert.ok(panel.includes("if (actionSnapshot.stage === 'access-changed') controller.cancel()"))
  assert.ok(ui.includes('controller.execute()') && ui.includes('controller.recover(lookupId)'))
  assert.equal(/dangerouslySetInnerHTML|window\.open|localStorage|sessionStorage|JSON\.parse/.test(ui), false)
  assert.ok(ui.includes('String(value)'))
})

test('pending status after an uncertain execution never permits discard or a fresh request UUID', async () => {
  const e = fixture({ execute: async () => { throw new Error('Owned uncertain execution') } })
  await ready(e); confirm(e); await e.controller.execute(); await e.controller.recover(REQUEST)
  assert.equal(e.controller.getSnapshot().stage, 'ready')
  assert.equal(e.controller.getSnapshot().executionPossible, true)
  e.controller.newIntent(); e.controller.choose('listing.create_draft'); await e.controller.preview()
  assert.equal(e.ids(), 1); assert.equal(e.calls.filter(c => c.kind === 'preview').length, 1)
  assert.equal(e.calls.filter(c => c.kind === 'execute').length, 1)
  assert.equal(e.continuity.read(USER).phase, 'execution-possible')
})

test('same-actor remount and reload retain unresolved execution until an authoritative terminal status', async () => {
  const storage = new MemoryStorage(), first = fixture({ storage, execute: async () => { throw new Error('Owned lost reply') } })
  await ready(first); confirm(first); await first.controller.execute(); first.controller.dispose()
  const reopened = fixture({ storage, status: async () => receipt({ state: 'executed' }) })
  reopened.controller.activate({ userId: USER, role: 'admin', workspace: 'Admin' })
  assert.equal(reopened.controller.getSnapshot().stage, 'unknown')
  assert.equal(reopened.controller.getSnapshot().requestId, REQUEST)
  reopened.controller.newIntent(); await reopened.controller.preview(); assert.equal(reopened.ids(), 0)
  await reopened.controller.recover(REQUEST)
  assert.equal(reopened.controller.getSnapshot().stage, 'executed'); assert.equal(reopened.continuity.read(USER), null)
  reopened.controller.newIntent(); assert.equal(reopened.controller.getSnapshot().stage, 'idle')
  assert.equal(reopened.calls.filter(c => c.kind === 'execute').length, 0)
  assert.equal(first.calls.filter(c => c.kind === 'execute').length, 1)
})

test('manual pending recovery is conservative, while an unverified mistyped lookup does not poison durable continuity', async () => {
  const pending = fixture(); await pending.controller.recover(REQUEST)
  assert.equal(pending.controller.getSnapshot().stage, 'ready'); assert.equal(pending.controller.getSnapshot().executionPossible, true)
  assert.equal(pending.continuity.read(USER).phase, 'execution-possible')
  pending.controller.newIntent(); await pending.controller.preview(); assert.equal(pending.ids(), 0)
  const missing = fixture({ status: async () => { throw new missing.api.PropertyActionError('access-changed') } })
  await missing.controller.recover(REQUEST)
  assert.equal(missing.controller.getSnapshot().stage, 'access-changed')
  assert.equal(missing.continuity.read(USER), null)
  assert.equal(missing.calls.filter(c => c.kind === 'execute').length, 0)
})

test('unavailable, malformed or failed continuity storage refuses network writes instead of falling back', async () => {
  const unavailable = { getItem() { throw new Error('Owned denied storage') }, setItem() {}, removeItem() {} }
  const denied = fixture({ storage: unavailable }); editPlan(denied); await denied.controller.preview()
  assert.equal(denied.calls.length, 0); assert.equal(denied.controller.getSnapshot().stage, 'unavailable')
  const bad = new MemoryStorage(); bad.setItem('ildr:internal-action:v1:' + USER, '{"version":1,"private":"PRIVATE"}')
  const malformed = fixture({ storage: bad }); editPlan(malformed); await malformed.controller.preview()
  assert.equal(malformed.calls.length, 0)
  const e = fixture(); await ready(e); confirm(e)
  e.storage.setItem = () => { throw new Error('Owned write failure') }
  await e.controller.execute()
  assert.equal(e.calls.filter(c => c.kind === 'execute').length, 0)
  assert.equal(e.controller.getSnapshot().stage, 'unknown')
})

test('continuity stores only exact opaque actor/request/phase metadata, refuses conflicts and cannot downgrade execution', () => {
  const load = loader().load, { browserActionContinuity } = load('lib/internalActionContinuity.ts')
  const storage = new MemoryStorage(), store = browserActionContinuity(() => storage)
  store.claim(USER, REQUEST, 'execution-possible'); store.claim(USER, REQUEST, 'preview-only')
  assert.deepEqual(JSON.parse(storage.getItem('ildr:internal-action:v1:' + USER)), { version: 1, request_id: REQUEST, phase: 'execution-possible' })
  assert.equal(storage.values.size, 1); assert.equal(store.read(OTHER), null)
  assert.throws(() => store.claim(USER, OTHER, 'preview-only')); assert.throws(() => store.clear(USER, OTHER))
  assert.equal(store.read(USER).request_id, REQUEST)
})

test('only a fresh never-executed preview can be discarded; a phase raised by another view prevents it', async () => {
  const fresh = fixture(); await ready(fresh)
  assert.equal(fresh.controller.getSnapshot().executionPossible, false)
  fresh.controller.newIntent(); assert.equal(fresh.continuity.read(USER), null)
  assert.equal(fresh.controller.getSnapshot().requestId, null)
  const changed = fixture(); await ready(changed)
  changed.continuity.claim(USER, REQUEST, 'execution-possible')
  changed.controller.newIntent(); await changed.controller.preview()
  assert.equal(changed.controller.getSnapshot().stage, 'unknown')
  assert.equal(changed.controller.getSnapshot().executionPossible, true); assert.equal(changed.ids(), 1)
})

test('an explicit discard of an uncertain preview-only reference does not wait forever for a nonexistent journal', async () => {
  const e = fixture({ preview: async () => { throw new Error('Owned preview request never arrived') } })
  editPlan(e); await e.controller.preview()
  assert.equal(e.controller.getSnapshot().stage, 'unknown'); assert.equal(e.controller.getSnapshot().executionPossible, false)
  assert.equal(e.continuity.read(USER).phase, 'preview-only')
  e.controller.newIntent(); assert.equal(e.continuity.read(USER), null)
  editPlan(e); await e.controller.preview()
  assert.equal(e.ids(), 2); assert.notEqual(e.calls.filter(c => c.kind === 'preview')[0].id, e.calls.filter(c => c.kind === 'preview')[1].id)
  assert.equal(e.calls.filter(c => c.kind === 'execute').length, 0)
})
