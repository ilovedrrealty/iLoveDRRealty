// Pure synthetic API/controller/lifetime definitions. No model, DB or browser.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm')
const ts = require('typescript')
const root = path.resolve(__dirname, '..'), src = path.join(root, 'apps/dashboard/src')
const ID = '10000000-0000-4000-8000-000000000001', OTHER = '20000000-0000-4000-8000-000000000002'
const clone = value => JSON.parse(JSON.stringify(value))
const session = (extra = {}) => ({ user_id: ID, role: 'buyer', csrf_token: 'a'.repeat(64), model_enabled: true, ...extra })
const answer = (locale = 'en') => ({ locale, answer: '<b>Plain answer</b> https://untrusted.example/no-link',
  citations: [{ surface: 'dashboard', path: '/inquiries', label: 'My inquiries' }], model_invoked: true,
  read_only: true, actions_performed: [], grounding_scope: 'current_authorized_read_facts' })
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
async function until(predicate) { for (let i = 0; i < 40 && !predicate(); i++) await Promise.resolve(); assert.ok(predicate()) }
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
      TextEncoder, TextDecoder, Set, queueMicrotask, setTimeout, clearTimeout,
      fetch: options.fetch ?? (() => { throw new Error('Unexpected synthetic fetch') }) }, { filename })
    return module.exports
  }
  return { load }
}
function fixture(options = {}) {
  const load = loader().load, api = load('api/internalAssistant.ts')
  const { InternalAssistantController, bindInternalAssistantLifecycle } = load('lib/internalAssistant.ts')
  const calls = []
  const wire = {
    session: async signal => { calls.push({ kind: 'session', signal }); return options.session ? options.session(calls.filter(x => x.kind === 'session').length, signal) : api.decodeInternalSession(session()) },
    turn: async (value, locale, message, signal) => { calls.push({ kind: 'turn', session: value, locale, message, signal }); return options.turn ? options.turn(value, locale, message, signal) : api.decodeInternalTurn(answer(locale)) },
  }
  const controller = new InternalAssistantController(wire, options.scope ?? { userId: ID, role: 'buyer', workspace: 'Buyer' })
  return { api, calls, controller, bindInternalAssistantLifecycle }
}
async function ask(e, locale = 'en') { await e.controller.open(); e.controller.edit('Where are my inquiries?'); await e.controller.submit(locale) }
class Events {
  hidden = false
  listeners = new Map()
  addEventListener(name, callback) { if (!this.listeners.has(name)) this.listeners.set(name, new Set()); this.listeners.get(name).add(callback) }
  removeEventListener(name, callback) { this.listeners.get(name)?.delete(callback) }
  emit(name) { for (const callback of this.listeners.get(name) ?? []) callback() }
}

test('strict session and turn DTOs reject authority extras, wrong identities and claimed writes', () => {
  const a = loader().load('api/internalAssistant.ts')
  assert.deepEqual(clone(a.decodeInternalSession(session())), session())
  assert.deepEqual(clone(a.decodeInternalTurn(answer())), answer())
  for (const raw of [{ ...session(), user_id: 'other' }, { ...session(), actor: ID }, { ...session(), role: 'superadmin' }, { ...session(), model_enabled: 'true' }, { ...session(), csrf_token: 'b'.repeat(63) }]) assert.throws(() => a.decodeInternalSession(raw))
  for (const raw of [{ ...answer(), read_only: false }, { ...answer(), actions_performed: ['deleted'] }, { ...answer(), private_receipts: [] }, { ...answer(), model_invoked: false }, { ...answer(), answer: '\ud800' }]) assert.throws(() => a.decodeInternalTurn(raw))
})

test('citations accept only exact server routes and cannot become model-controlled links', () => {
  const a = loader().load('api/internalAssistant.ts')
  assert.equal(a.internalCitationHref({ surface: 'landing', path: '/listing/' + ID + '/', label: 'Property' }), 'https://ilovedrrealty.com/listing/' + ID + '/')
  assert.equal(a.internalCitationHref({ surface: 'dashboard', path: '/leads?workspace=admin', label: 'Leads' }), '/leads?workspace=admin')
  for (const value of [
    { surface: 'dashboard', path: '//outside.example', label: 'Bad' }, { surface: 'landing', path: 'javascript:alert(1)', label: 'Bad' },
    { surface: 'dashboard', path: '/leads?next=https://outside.example', label: 'Bad' }, { surface: 'landing', path: '/listing/' + ID + '/#bad', label: 'Bad' },
    { surface: 'dashboard', path: '/%6ceads', label: 'Bad' }, { surface: 'dashboard', path: '/settings', label: 'Bad' },
  ]) assert.throws(() => a.decodeInternalCitation(value))
  assert.throws(() => a.decodeInternalTurn({ ...answer(), citations: [...answer().citations, ...answer().citations] }))
})

test('session and turn fetch send cookies and scoped CSRF, exact bounded body, no client authority/history or retry', async () => {
  const calls = [], values = [session(), answer('es')]
  const a = loader({ fetch: async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify(values.shift()), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }) } }).load('api/internalAssistant.ts')
  const signal = new AbortController().signal, s = await a.internalAssistantAPI.session(signal)
  await a.internalAssistantAPI.turn(s, 'es', '  ¿Dónde están mis consultas?  ', signal)
  assert.deepEqual(calls.map(x => x.url), ['https://api.owned.example/internal/assistant/session', 'https://api.owned.example/internal/assistant/turn'])
  assert.equal(calls[0].init.body, '{}')
  assert.deepEqual(JSON.parse(calls[1].init.body), { locale: 'es', message: '¿Dónde están mis consultas?' })
  for (const { init } of calls) { assert.equal(init.credentials, 'include'); assert.equal(init.cache, 'no-store'); assert.equal(init.redirect, 'error'); assert.equal(init.headers.Authorization, undefined); assert.equal(init.headers.Origin, undefined) }
  assert.equal(calls[0].init.headers['X-Internal-Assistant-CSRF'], undefined)
  assert.equal(calls[1].init.headers['X-Internal-Assistant-CSRF'], s.csrf_token)
  assert.throws(() => a.internalQuestionBody('en', '😀'.repeat(1500)), error => error.code === 'invalid')
})

test('401/403/409 always retire access even with malformed private error bodies', async () => {
  for (const status of [401, 403, 409]) {
    let calls = 0
    const a = loader({ fetch: async () => { calls++; return new Response('PRIVATE body must not be decoded or echoed', { status }) } }).load('api/internalAssistant.ts')
    await assert.rejects(a.internalAssistantAPI.session(new AbortController().signal), error => error.code === 'access-changed' && error.message === 'access-changed')
    assert.equal(calls, 1)
  }
})

test('response bounds and no-store reject unknown/private error details without echoing them', async () => {
  for (const response of [
    () => new Response(JSON.stringify(session()), { headers: { 'content-type': 'application/json' } }),
    () => new Response('x'.repeat(32769), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }),
    () => new Response(JSON.stringify({ error: 'assistant_unavailable', private_field: 'PRIVATE' }), { status: 503, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }),
  ]) {
    const a = loader({ fetch: async () => response() }).load('api/internalAssistant.ts')
    await assert.rejects(a.internalAssistantAPI.session(new AbortController().signal), error => error.code === 'protocol' && !error.message.includes('PRIVATE'))
  }
})

test('server-disabled session prevents all turns and retains no draft/result', async () => {
  const e = fixture({ session: async () => session({ model_enabled: false }) })
  await e.controller.open(); e.controller.edit('Private question'); await e.controller.submit('en')
  assert.equal(e.controller.getSnapshot().stage, 'unavailable')
  assert.equal(e.controller.getSnapshot().draft, '')
  assert.equal(e.calls.filter(x => x.kind === 'turn').length, 0)
})

test('current identity is checked before turn; same-role cookie swap sends no question', async () => {
  const e = fixture({ session: async n => session(n === 2 ? { user_id: OTHER, csrf_token: 'b'.repeat(64) } : {}) })
  await ask(e)
  assert.equal(e.controller.getSnapshot().stage, 'access-changed')
  assert.equal(e.controller.getSnapshot().draft, '')
  assert.equal(e.controller.getSnapshot().question, '')
  assert.equal(e.calls.filter(x => x.kind === 'turn').length, 0)
})

test('post-turn fresh user/role/CSRF check drops same-role swaps, role changes, renewed JWTs and access denial', async () => {
  for (const extra of [{ user_id: OTHER, csrf_token: 'b'.repeat(64) }, { role: 'admin' }, { csrf_token: 'b'.repeat(64) }, 'denied']) {
    let e
    e = fixture({ session: async n => { if (n !== 3) return session(); if (extra === 'denied') throw new e.api.InternalAssistantError('access-changed'); return session(extra) } })
    await ask(e)
    const state = e.controller.getSnapshot()
    assert.equal(state.stage, 'access-changed'); assert.equal(state.question, ''); assert.equal(state.result, null)
  }
})

test('identity postcheck network failure stays unavailable and clears private answer/question', async () => {
  const e = fixture({ session: async n => { if (n === 3) throw new Error('PRIVATE network context'); return session() } })
  await ask(e)
  assert.equal(e.controller.getSnapshot().stage, 'unavailable')
  assert.equal(e.controller.getSnapshot().result, null)
  assert.equal(e.controller.getSnapshot().question, '')
})

test('EN/ES successful answers require open/pre/post identity checks and preserve actual Admin identity across workspaces', async () => {
  for (const locale of ['en', 'es']) {
    const e = fixture({ scope: { userId: ID, role: 'admin', workspace: 'Buyer' }, session: async () => session({ role: 'admin' }) })
    await ask(e, locale)
    assert.equal(e.controller.getSnapshot().stage, 'answer')
    assert.equal(e.controller.getSnapshot().result.locale, locale)
    assert.deepEqual(e.calls.map(x => x.kind), ['session', 'session', 'turn', 'session'])
    assert.equal(e.calls.find(x => x.kind === 'turn').session.role, 'admin')
  }
})

test('scope changes for actual user, actual role or workspace synchronously abort and cannot revive a late turn', async () => {
  for (const scope of [{ userId: OTHER, role: 'buyer', workspace: 'Buyer' }, { userId: ID, role: 'admin', workspace: 'Buyer' }, { userId: ID, role: 'buyer', workspace: 'Owner' }]) {
    const held = deferred(), e = fixture({ turn: () => held.promise })
    await e.controller.open(); e.controller.edit('Private question'); const pending = e.controller.submit('en')
    await until(() => e.calls.some(x => x.kind === 'turn'))
    e.controller.rebind(scope)
    assert.equal(e.calls.find(x => x.kind === 'turn').signal.aborted, true)
    assert.equal(e.controller.getSnapshot().open, false)
    held.resolve(e.api.decodeInternalTurn(answer())); await pending
    assert.equal(e.controller.getSnapshot().result, null); assert.equal(e.controller.getSnapshot().question, '')
  }
})

test('close, cancellation, new question and dispose retire an ignored-abort callback before any late result', async () => {
  for (const action of ['close', 'cancel', 'newQuestion', 'dispose']) {
    const held = deferred(), e = fixture({ turn: () => held.promise })
    await e.controller.open(); e.controller.edit('Old private question'); const pending = e.controller.submit('en')
    await until(() => e.calls.some(x => x.kind === 'turn')); e.controller[action]()
    assert.equal(e.calls.find(x => x.kind === 'turn').signal.aborted, true)
    if (action === 'newQuestion') e.controller.edit('New private question')
    held.resolve(e.api.decodeInternalTurn(answer())); await pending
    assert.equal(e.controller.getSnapshot().result, null); assert.equal(e.controller.getSnapshot().question, '')
    assert.equal(e.calls.filter(x => x.kind === 'session').length, 2)
    assert.equal(e.controller.getSnapshot().draft, action === 'newQuestion' ? 'New private question' : '')
  }
})

test('duplicate submit during one pending question cannot create another turn or replace its question', async () => {
  const held = deferred(), e = fixture({ turn: () => held.promise })
  await e.controller.open(); e.controller.edit('Original question'); const pending = e.controller.submit('en')
  await until(() => e.calls.some(x => x.kind === 'turn')); await e.controller.submit('en')
  assert.equal(e.calls.filter(x => x.kind === 'turn').length, 1)
  assert.equal(e.controller.getSnapshot().question, 'Original question')
  held.resolve(e.api.decodeInternalTurn(answer())); await pending
  assert.equal(e.controller.getSnapshot().stage, 'answer')
})

test('focus/pageshow/storage and visibility return hide prior private results synchronously before fresh identity', async () => {
  for (const event of ['focus', 'pageshow', 'storage', 'visibilitychange']) {
    const held = deferred(), e = fixture({ session: async n => n === 4 ? held.promise : session() })
    await ask(e)
    const browser = new Events(), page = new Events(), life = e.bindInternalAssistantLifecycle(e.controller, browser, page)
    if (event === 'visibilitychange') { page.hidden = true; page.emit(event); page.hidden = false; page.emit(event) } else browser.emit(event)
    assert.equal(e.controller.getSnapshot().result, null); assert.equal(e.controller.getSnapshot().open, false)
    await until(() => e.calls.filter(x => x.kind === 'session').length === 4)
    held.resolve(session({ user_id: OTHER })); await until(() => e.controller.getSnapshot().stage === 'access-changed')
    assert.equal(e.controller.getSnapshot().result, null); life.dispose()
  }
})

test('logout/navigation and pagehide abort pending work immediately and listener disposal cannot reopen it', async () => {
  for (const event of ['ildr:before-dashboard-navigation', 'popstate', 'pagehide', 'blur']) {
    const held = deferred(), e = fixture({ turn: () => held.promise })
    const browser = new Events(), page = new Events(), life = e.bindInternalAssistantLifecycle(e.controller, browser, page)
    await e.controller.open(); e.controller.edit('Private question'); const pending = e.controller.submit('en')
    await until(() => e.calls.some(x => x.kind === 'turn')); browser.emit(event)
    assert.equal(e.controller.getSnapshot().open, false); assert.equal(e.controller.getSnapshot().question, '')
    assert.equal(e.calls.find(x => x.kind === 'turn').signal.aborted, true)
    browser.emit('focus'); life.dispose(); held.resolve(e.api.decodeInternalTurn(answer())); await pending
    await Promise.resolve(); assert.equal(e.controller.getSnapshot().open, false)
    assert.equal(e.calls.filter(x => x.kind === 'session').length, 2)
  }
})

test('translations cover every rendered state in both languages without provider configuration copy', () => {
  const en = JSON.parse(fs.readFileSync(path.join(src, 'locale/en/internal_assistant.json'), 'utf8'))
  const es = JSON.parse(fs.readFileSync(path.join(src, 'locale/es/internal_assistant.json'), 'utf8'))
  assert.deepEqual(Object.keys(en).sort(), Object.keys(es).sort())
  assert.deepEqual(Object.keys(en.states).sort(), Object.keys(es.states).sort())
  for (const language of [en, es]) for (const text of Object.values(language.states)) { assert.ok(text.length > 0); assert.ok(!/API|model|billing|environment|provider/i.test(text)) }
})
