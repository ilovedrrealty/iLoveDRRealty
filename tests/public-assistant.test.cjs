// Synthetic contract/state/actual component handlers; no live model, app, DB or browser.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm')
const ts = require('typescript'), React = require('react'), runtime = require('react/jsx-runtime')
const { renderToStaticMarkup } = require('react-dom/server')
const root = path.resolve(__dirname, '..'), src = path.join(root, 'apps/landing/src')
const ID = '10000000-0000-4000-8000-000000000001', NOW = 1795770000
const clone = value => JSON.parse(JSON.stringify(value))
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
async function until(predicate) { for (let i = 0; i < 30 && !predicate(); i++) await Promise.resolve(); assert.ok(predicate()) }
const session = () => ({ csrf_token: 'a'.repeat(64), session_expires_at: NOW + 3600, model_enabled: true, contact_enabled: true })
const draft = () => ({ intent: 'buy', name: 'Synthetic Person', email: 'synthetic@example.com', phone: null, message: 'Private synthetic request', property_id: null, contact_consent: true })
const prepared = (language = 'en') => ({ review: { ...draft(), locale: language, consent_version: 'contact_request_v1', consent_text: language === 'en' ? 'Exact signed English consent' : 'Consentimiento exacto en español' }, confirmation_token: 'v1.' + NOW + '.' + ID + '.' + 'b'.repeat(64) + '.' + 'c'.repeat(64), expires_at: NOW + 600 })
const receipt = () => ({ reference: ID, recorded: true, replayed: false, delivery_confirmed: false })
const turn = () => ({ locale: 'en', answer: '<b>Untrusted answer</b> https://invalid.example/no-link', citations: [{ listing_id: ID, url: 'https://ilovedrrealty.com/listing/' + ID + '/', label: 'Public listing' }], model_invoked: true, grounding_scope: 'cited_listing_facts_only', availability_verified: false })
function memory() { const values = new Map(); return { values, getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, String(value)), removeItem: key => values.delete(key) } }
function loader(options = {}) {
  const cache = new Map(), calls = []
  const fetch = options.fetch ?? (async (url, init) => { calls.push({ url, init }); return new Response(JSON.stringify(session()), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }) })
  function load(relative, overrides = {}) {
    const filename = path.resolve(src, relative)
    if (cache.has(filename)) return cache.get(filename).exports
    const module = { exports: {} }; cache.set(filename, module)
    const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText
    const local = name => {
      if (Object.hasOwn(overrides, name)) return overrides[name]
      if (options.require) { const value = options.require(name); if (value !== undefined) return value }
      if (name.endsWith('.css')) return {}
      if (name.startsWith('.')) {
        const file = path.resolve(path.dirname(filename), name)
        if (file.endsWith('.json')) return JSON.parse(fs.readFileSync(file, 'utf8'))
        return load(path.relative(src, fs.existsSync(file + '.tsx') ? file + '.tsx' : file + '.ts'), overrides)
      }
      return require(name)
    }
    vm.runInNewContext(output, { module, exports: module.exports, require: local, fetch, Response, TextEncoder, TextDecoder, AbortController, URL, Set, Date: options.Date ?? Date,
      setTimeout: options.setTimeout ?? setTimeout, clearTimeout: options.clearTimeout ?? clearTimeout,
      process: { env: options.env ?? { NEXT_PUBLIC_API_URL: 'https://owned.example' } }, ...options.globals }, { filename })
    return module.exports
  }
  return { load, calls }
}
function command(options = {}) {
  const modules = loader(), api = modules.load('api/publicAssistant.ts'), store = options.storage ?? memory(), calls = []
  let clock = NOW * 1000
  const wire = {
    session: async () => { calls.push({ kind: 'session' }); return options.session ?? session() },
    prepare: async (_session, language, data, signal) => { calls.push({ kind: 'prepare', language, data: clone(data), signal }); return options.prepare ? options.prepare(language, data, signal) : api.decodeReview(prepared(language)) },
    confirm: async (_session, body, signal) => { calls.push({ kind: 'confirm', session: clone(_session), body, signal }); return options.confirm ? options.confirm(body, signal) : receipt() },
    turn: async () => turn(),
  }
  const { PublicAssistantContact, ASSISTANT_PENDING_KEY } = modules.load('lib/publicAssistantContact.ts')
  const controller = new PublicAssistantContact(wire, () => store, () => clock)
  return { api, controller, calls, store, key: ASSISTANT_PENDING_KEY, clock: value => { clock = value }, wire }
}

test('strict public decoders reject authority extras, unsafe citations, malformed receipts and invalid gates', () => {
  const a = loader().load('api/publicAssistant.ts')
  assert.deepEqual(clone(a.decodeTurn(turn())), turn())
  for (const value of [{ ...turn(), actor: ID }, { ...turn(), availability_verified: true }, { ...turn(), model_invoked: false }, { ...turn(), citations: [{ ...turn().citations[0], url: 'javascript:alert(1)' }] }, { ...turn(), citations: [...turn().citations, ...turn().citations] }]) assert.throws(() => a.decodeTurn(value))
  assert.throws(() => a.decodeSession({ ...session(), model_enabled: 'true' }))
  for (const value of [{ ...receipt(), provider_id: 'PRIVATE' }, { ...receipt(), delivery_confirmed: true }, { ...receipt(), recorded: false }]) assert.throws(() => a.decodeReceipt(value))
})
test('normalized review is immutable, exact-keyed and limited to original signed600-second intent', () => {
  const a = loader().load('api/publicAssistant.ts'), value = a.decodeReview(prepared())
  assert.ok(Object.isFrozen(value) && Object.isFrozen(value.review))
  assert.equal(value.review.consent_text, prepared().review.consent_text)
  for (const raw of [{ ...prepared(), expires_at: NOW + 601 }, { ...prepared(), review: { ...prepared().review, intent: ['buy'] } }, { ...prepared(), review: { ...prepared().review, property_id: ID } }, { ...prepared(), review: { ...prepared().review, actor: ID } }]) assert.throws(() => a.decodeReview(raw))
})
test('dedicated session and action fetch use scoped CSRF, no Authorization and exact body without tracking', async () => {
  const requests = [], values = [session(), turn(), prepared(), receipt()]
  const a = loader({ fetch: async (url, init) => { requests.push({ url, init }); return new Response(JSON.stringify(values.shift()), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }) } }).load('api/publicAssistant.ts')
  const s = await a.publicAssistantAPI.session()
  await a.publicAssistantAPI.turn(s, 'en', 'Public question')
  const p = await a.publicAssistantAPI.prepare(s, 'en', draft())
  const body = JSON.stringify({ review: p.review, confirmation_token: p.confirmation_token, customer_confirmed: true })
  await a.publicAssistantAPI.confirm(s, body)
  assert.deepEqual(requests.map(x => new URL(x.url).pathname), ['/public/assistant/session', '/public/assistant/turn', '/public/assistant/contact-review', '/public/assistant/contact-confirm'])
  for (const request of requests) { assert.equal(request.init.credentials, 'include'); assert.equal(request.init.cache, 'no-store'); assert.equal(request.init.redirect, 'error'); assert.equal(request.init.headers.Authorization, undefined) }
  assert.equal(requests[0].init.headers['X-Assistant-CSRF'], undefined)
  assert.ok(requests.slice(1).every(x => x.init.headers['X-Assistant-CSRF'] === s.csrf_token))
  assert.deepEqual(JSON.parse(requests[1].init.body), { locale: 'en', message: 'Public question' })
  assert.equal(requests[3].init.body, body)
  assert.equal(requests[1].init.body.includes('synthetic@example.com'), false)
})
test('read response rejects missing no-store, oversized stream and private error bodies without echoing them', async () => {
  for (const response of [
    () => new Response(JSON.stringify(turn()), { headers: { 'content-type': 'application/json' } }),
    () => new Response('x'.repeat(33000), { headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }),
    () => new Response(JSON.stringify({ error: 'assistant_unavailable', recipient: 'PRIVATE' }), { status: 503, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } }),
  ]) {
    const a = loader({ fetch: async () => response() }).load('api/publicAssistant.ts')
    await assert.rejects(a.publicAssistantAPI.turn(session(), 'en', 'Question'), error => error.message === 'protocol')
  }
})
test('prepare performs no confirmation and edits or retired stale completion invalidate only unsubmitted review', async () => {
  const held = deferred(), e = command({ prepare: () => held.promise })
  const first = e.controller.prepare('en', draft()); await until(() => e.calls.some(x => x.kind === 'prepare')); e.controller.edit()
  held.resolve(e.api.decodeReview(prepared())); await first
  assert.equal(e.controller.getSnapshot().stage, 'idle')
  assert.equal(e.calls.filter(x => x.kind === 'confirm').length, 0)
  assert.equal(e.store.values.size, 0)
})
test('explicit confirmation freezes same normalized body and session; successful receipt alone clears marker', async () => {
  const e = command()
  await e.controller.prepare('en', draft())
  await e.controller.confirm(false); assert.equal(e.calls.filter(x => x.kind === 'confirm').length, 0)
  await e.controller.confirm(true)
  const request = e.calls.find(x => x.kind === 'confirm')
  assert.deepEqual(JSON.parse(request.body), { review: prepared().review, confirmation_token: prepared().confirmation_token, customer_confirmed: true })
  assert.equal(e.controller.getSnapshot().stage, 'recorded')
  assert.equal(e.store.getItem(e.key), null)
})
test('lost postcommit response retains original body across edits and explicit retry without prepare or new session', async () => {
  let attempts = 0
  const e = command({ confirm: async () => { if (++attempts === 1) throw new Error('synthetic lost response'); return { ...receipt(), replayed: true } } })
  await e.controller.prepare('en', draft()); await e.controller.confirm(true)
  assert.equal(e.controller.getSnapshot().stage, 'uncertain'); assert.equal(e.store.getItem(e.key), 'pending')
  e.controller.edit(); e.controller.retire(); await e.controller.prepare('es', { ...draft(), name: 'Changed' })
  assert.equal(e.controller.getSnapshot().prepared.review.locale, 'en')
  await e.controller.confirm(true)
  const submits = e.calls.filter(x => x.kind === 'confirm')
  assert.equal(submits.length, 2); assert.equal(submits[0].body, submits[1].body); assert.deepEqual(submits[0].session, submits[1].session)
  assert.equal(e.calls.filter(x => x.kind === 'prepare').length, 1); assert.equal(e.calls.filter(x => x.kind === 'session').length, 1)
  assert.equal(e.controller.getSnapshot().stage, 'recorded')
})
test('close during confirmation aborts only browser wait and keeps immutable command for an explicit retry', async () => {
  let attempts = 0
  const e = command({ confirm: (_body, signal) => { if (++attempts > 1) return Promise.resolve(receipt()); return new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('owned abort')), { once: true })) } })
  await e.controller.prepare('en', draft())
  const pending = e.controller.confirm(true); await Promise.resolve(); e.controller.retire(); await pending
  assert.equal(e.controller.getSnapshot().stage, 'uncertain'); assert.equal(e.store.getItem(e.key), 'pending')
  await e.controller.confirm(true)
  assert.equal(e.calls.filter(x => x.kind === 'confirm').length, 2)
  assert.equal(e.calls.filter(x => x.kind === 'prepare').length, 1)
})
test('reload with an opaque pending marker never issues a session/review/confirm or persists contact data', async () => {
  const e = command({ confirm: async () => { throw new Error('owned uncertainty') } })
  await e.controller.prepare('en', draft()); await e.controller.confirm(true)
  assert.equal(JSON.stringify([...e.store.values]), JSON.stringify([[e.key, 'pending']]))
  const reload = command({ storage: e.store }); reload.controller.restorePending()
  await reload.controller.prepare('es', draft()); await reload.controller.confirm(true)
  await assert.rejects(reload.controller.session(), error => error.code === 'manual_recovery')
  assert.equal(reload.controller.getSnapshot().stage, 'recovery'); assert.equal(reload.calls.length, 0)
})
test('expiry or session refusal after an attempted command never proves no commit or unlocks a replacement', async () => {
  const e = command({ confirm: async () => { throw new Error('lost') } })
  await e.controller.prepare('en', draft()); await e.controller.confirm(true); e.clock((NOW + 601) * 1000); e.controller.expire()
  await e.controller.prepare('es', draft()); await e.controller.confirm(true)
  assert.equal(e.controller.getSnapshot().stage, 'expired'); assert.equal(e.store.getItem(e.key), 'pending')
  assert.equal(e.calls.filter(x => x.kind === 'confirm').length, 1); assert.equal(e.calls.filter(x => x.kind === 'prepare').length, 1)
  const denied = command(); denied.wire.confirm = async () => { throw new denied.api.AssistantError('assistant_session_required') }
  await denied.controller.prepare('en', draft()); await denied.controller.confirm(true); await denied.controller.prepare('es', draft())
  assert.equal(denied.controller.getSnapshot().stage, 'recovery'); assert.equal(denied.store.getItem(denied.key), 'pending')
  assert.equal(denied.calls.filter(x => x.kind === 'prepare').length, 1)
})
test('known session loss clears an unsubmitted review and permits only a later explicit prepare', async () => {
  const e = command(); await e.controller.prepare('en', draft()); e.controller.sessionLost()
  assert.equal(e.controller.getSnapshot().prepared, null); assert.equal(e.calls.filter(x => x.kind === 'prepare').length, 1)
  await e.controller.prepare('es', draft())
  assert.equal(e.calls.filter(x => x.kind === 'session').length, 2); assert.equal(e.calls.filter(x => x.kind === 'prepare').length, 2)
  assert.equal(e.calls.filter(x => x.kind === 'confirm').length, 0)
})
test('disabled contact gate and blocked pending storage refuse before a write; duplicate clicks share no new intent', async () => {
  const off = command({ session: { ...session(), contact_enabled: false } })
  await off.controller.prepare('en', draft()); assert.equal(off.calls.filter(x => x.kind !== 'session').length, 0)
  const store = memory(); store.setItem = () => { throw new Error('owned storage refusal') }
  const blocked = command({ storage: store }); await blocked.controller.prepare('en', draft()); await blocked.controller.confirm(true)
  assert.equal(blocked.controller.getSnapshot().issue, 'storage_unavailable'); assert.equal(blocked.calls.filter(x => x.kind === 'confirm').length, 0)
  const held = deferred(), e = command({ confirm: () => held.promise })
  await e.controller.prepare('en', draft()); const first = e.controller.confirm(true); await e.controller.confirm(true)
  assert.equal(e.calls.filter(x => x.kind === 'confirm').length, 1); held.resolve(receipt()); await first
})

function ui(relative, initialProps, options = {}) {
  let currentLocale = options.locale ?? 'en', active, seen, tree, dirty = false
  const frames = new Map(), wrappers = new Map(), effects = [], events = new Map(), timers = new Map()
  const observers = new Set(), captures = new Map(); let dialogs = [], focusedOnForm = false
  class OwnedElement { closest() { return focusedOnForm ? this : null } }
  const formInput = new OwnedElement()
  class OwnedMutationObserver {
    constructor(callback) { this.callback = callback }
    observe() { observers.add(this) }
    disconnect() { observers.delete(this) }
  }
  const store = options.storage ?? memory(), ordinary = [], publicAPI = options.publicAPI
  function translate(namespace, key, values = {}) { const copy = JSON.parse(fs.readFileSync(path.join(src, 'locales', currentLocale, namespace + '.json'), 'utf8')); let value = copy[key]; assert.equal(typeof value, 'string', namespace + '.' + key); for (const [k, v] of Object.entries(values)) value = value.replace('{{' + k + '}}', v); return value }
  function slot(kind) { const at = active.cursor++; if (!active.slots[at]) active.slots[at] = { kind }; assert.equal(active.slots[at].kind, kind); return active.slots[at] }
  const hooks = { ...React,
    useState(initial) { const s = slot('state'); if (!Object.hasOwn(s, 'value')) s.value = typeof initial === 'function' ? initial() : initial; return [s.value, next => { s.value = typeof next === 'function' ? next(s.value) : next; dirty = true }] },
    useRef(initial) { return slot('ref').value ??= { current: initial } },
    useEffect(callback, deps) { const s = slot('effect'); if (!s.deps || deps.some((x, i) => x !== s.deps[i])) { s.deps = [...deps]; effects.push({ s, callback }) } },
  }
  function wrap(type, key) {
    if (!wrappers.has(type)) wrappers.set(type, new Map())
    const map = wrappers.get(type), id = key ?? 'root'
    if (!map.has(id)) { const frame = { cursor: 0, slots: [], mounted: false }; frames.set(frame, frame); const W = props => { if (!frame.mounted) frame.slots = []; frame.mounted = true; seen.add(frame); const before = active; active = frame; frame.cursor = 0; try { frame.tree = type(props); return frame.tree } finally { active = before } }; W.frame = frame; map.set(id, W) }
    return map.get(id)
  }
  const jsx = (type, props, key) => runtime.jsx(typeof type === 'function' ? wrap(type, key) : type, props, key)
  const jsxs = (type, props, key) => runtime.jsxs(typeof type === 'function' ? wrap(type, key) : type, props, key)
  const window = { sessionStorage: store, getComputedStyle: () => ({ visibility: 'visible' }), addEventListener: (name, fn) => events.set(name, fn), removeEventListener: name => events.delete(name) }
  const document = { body: {}, activeElement: null, querySelectorAll: () => dialogs, addEventListener: (name, fn, capture) => { events.set(name, fn); captures.set(name, capture) }, removeEventListener: name => { events.delete(name); captures.delete(name) } }
  const skip = new Set(['Navbar', 'Footer', 'GoogleAuthProvider', 'I18nProvider', 'WebsiteSettingsProvider', 'TrackingCapture', 'MeasurementPreferences'])
  const modules = loader({ env: options.env, Date: class extends Date { static now() { return NOW * 1000 } }, setTimeout: fn => { const id = timers.size + 1; timers.set(id, fn); return id }, clearTimeout: id => timers.delete(id),
    globals: { window, document, sessionStorage: store, HTMLElement: OwnedElement, Element: OwnedElement, MutationObserver: OwnedMutationObserver }, require(name) {
      if (name === 'react') return hooks
      if (name === 'react/jsx-runtime') return { ...runtime, jsx, jsxs }
      if (name === 'react-i18next') return { useTranslation: namespace => ({ t: (key, values) => translate(namespace, key, values), i18n: { language: currentLocale } }) }
      if (name === 'next/navigation') return { usePathname: () => '/' }
      if (name === 'next/link') return { __esModule: true, default: props => jsx('a', props) }
      if (name === 'next/script') return { __esModule: true, default: props => jsx('script', props) }
      if (name === 'react-hot-toast') return { Toaster: () => null }
      if (skip.has(name.split('/').at(-1))) return { __esModule: true, default: props => props.children ?? null }
      if (options.layout && name.endsWith('/LeadCaptureProvider')) return { __esModule: true, default: props => jsx('div', { 'data-assistant-enabled': String(props.assistantEnabled), children: props.children }) }
      if (name === 'lucide-react') return new Proxy({}, { get: () => () => jsx('span', {}) })
      if (name === 'react-international-phone') return { PhoneInput: props => jsx('input', { 'aria-label': 'owned phone', value: props.value, onChange: event => props.onChange(event.target.value, { country: { dialCode: '1' } }) }) }
      if (name === 'libphonenumber-js') return { isValidPhoneNumber: value => /^\+[0-9]{11,15}$/.test(value) }
      if (name.endsWith('/inquiries')) return { submitContactLead: async body => { ordinary.push(clone(body)); return options.ordinarySubmit ? options.ordinarySubmit(body) : { id: ID, status: 'new' } } }
      return undefined
    } })
  const api = modules.load('api/publicAssistant.ts'); if (publicAPI) Object.assign(api.publicAssistantAPI, publicAPI)
  const component = modules.load(relative).default
  const props = () => typeof initialProps === 'function' ? initialProps() : initialProps
  function render() { dirty = false; seen = new Set(); tree = jsx(component, props()); const html = renderToStaticMarkup(tree); for (const f of frames.values()) if (!seen.has(f)) { for (const s of f.slots) { s.cleanup?.(); s.cleanup = undefined } f.mounted = false } return html }
  async function settle() { for (let i = 0; i < 30; i++) { render(); for (const e of effects.splice(0)) { e.s.cleanup?.(); e.s.cleanup = e.callback() } for (let j = 0; j < 30; j++) await Promise.resolve(); if (!dirty && !effects.length) return render() } assert.fail('owned UI did not settle') }
  function text(value) { return Array.isArray(value) ? value.map(text).join('') : React.isValidElement(value) ? value.type.frame ? text(value.type.frame.tree) : text(value.props.children) : value == null ? '' : String(value) }
  function nodes() { const result = []; function visit(value) { if (Array.isArray(value)) return value.forEach(visit); if (!React.isValidElement(value)) return; if (value.type.frame) return visit(value.type.frame.tree); result.push(value); visit(value.props.children) } visit(tree); return result }
  const find = predicate => { const found = nodes().filter(predicate); assert.equal(found.length, 1); return found[0] }
  return { settle, nodes, text: () => text(tree), find, ordinary, window, api, t: key => translate('public_assistant', key), lead: key => translate('lead_capture', key),
    button: key => find(node => node.type === 'button' && text(node) === translate('public_assistant', key)),
    setLocale: value => { currentLocale = value }, event: (name, detail) => events.get(name)?.({ detail }),
    timerCount: () => timers.size, runTimers: () => { const pending = [...timers.values()]; timers.clear(); pending.forEach(callback => callback()) },
    document, setFormFocus: () => { focusedOnForm = true; document.activeElement = formInput; events.get('focusin')?.({ target: formInput }) },
    setDialogs: (value, notify = true) => { dialogs = value; if (notify) for (const observer of observers) observer.callback() },
    keyEvent: event => events.get('keydown')?.(event), keydownCapture: () => captures.get('keydown') }
}
test('actual review renders normalized ENES details and unchecked independent confirmation without IDs/tokens or delivery claims', async () => {
  for (const language of ['en', 'es']) {
    const e = command(); await e.controller.prepare(language, draft())
    const u = ui('components/AssistantContactReview.tsx', { controller: e.controller, property: null, onEdit: e.controller.edit }, { locale: language }); await u.settle()
    assert.ok(u.text().includes(prepared(language).review.consent_text)); assert.equal(u.text().includes(ID), false); assert.equal(u.text().includes('v1.'), false)
    const checkbox = u.find(n => n.type === 'input' && n.props.type === 'checkbox'); assert.equal(checkbox.props.checked, false); assert.equal(u.button('confirm').props.disabled, true)
    checkbox.props.onChange({ target: { checked: true } }); await u.settle(); await u.button('confirm').props.onClick(); await u.settle()
    assert.ok(u.text().includes(u.t('recorded')) && u.text().includes(u.t('delivery_unknown'))); assert.equal(e.calls.filter(x => x.kind === 'confirm').length, 1)
    assert.ok(u.text().includes(u.t('next_steps')))
    assert.equal(u.nodes().filter(n => n.type === 'a' && n.props.href === '/search/').length, 1)
    assert.equal(u.nodes().filter(n => n.type === 'a' && n.props.href === '/contact/').length, 1)
  }
})
test('actual reused lead form keeps ordinary submit and assistant prepare separate, with no automatic confirmation', async () => {
  for (const assistantMode of [false, true]) {
    const e = command(), props = () => ({ open: true, onClose() {}, ...(assistantMode ? { assistant: { controller: e.controller, state: e.controller.getSnapshot(), property: null } } : {}) })
    const u = ui('components/LeadCaptureModal.tsx', props); await u.settle()
    u.find(n => n.type === 'input' && n.props['aria-label'] === u.lead('ph_name')).props.onChange({ target: { value: 'Synthetic Person' } })
    u.find(n => n.type === 'input' && n.props.type === 'email').props.onChange({ target: { value: 'synthetic@example.com' } })
    u.find(n => n.type === 'input' && n.props.type === 'checkbox').props.onChange({ target: { checked: true } }); await u.settle()
    await u.find(n => n.type === 'form').props.onSubmit({ preventDefault() {} }); await u.settle()
    assert.equal(u.ordinary.length, assistantMode ? 0 : 1)
    assert.equal(e.calls.filter(x => x.kind === 'prepare').length, assistantMode ? 1 : 0)
    assert.equal(e.calls.filter(x => x.kind === 'confirm').length, 0)
    if (assistantMode) assert.equal(u.button('confirm').props.disabled, true)
  }
})
test('actual panel renders answer as plain text, canonical links only, and rejects late close or locale completion', async () => {
  const held = deferred(), e = command(), contacts = []; let turns = 0
  const u = ui('components/PublicAssistantPanel.tsx', { controller: e.controller, onOpen() {}, onContact: property => contacts.push(property) }, { publicAPI: { turn: () => { turns++; return held.promise } } })
  await u.settle(); u.button('open').props.onClick(); await u.settle()
  u.find(n => n.type === 'textarea').props.onChange({ target: { value: 'Public property question' } }); await u.settle()
  const asking = u.find(n => n.type === 'form').props.onSubmit({ preventDefault() {} }); await until(() => turns === 1); u.setLocale('es'); await u.settle(); held.resolve(turn()); await asking; await u.settle()
  assert.equal(u.text().includes('Untrusted answer'), false); assert.equal(u.nodes().some(n => n.type === 'a' && n.props.href === 'https://invalid.example/no-link'), false)
  const closing = deferred(); u.api.publicAssistantAPI.turn = () => { turns++; return closing.promise }
  u.find(n => n.type === 'textarea').props.onChange({ target: { value: 'Pregunta antes de cerrar' } }); await u.settle()
  const old = u.find(n => n.type === 'form').props.onSubmit({ preventDefault() {} }); await until(() => turns === 2)
  u.find(n => n.type === 'button' && n.props['aria-label'] === u.t('close')).props.onClick(); await u.settle(); closing.resolve({ ...turn(), locale: 'es' }); await old; await u.settle()
  assert.equal(u.text().includes('Untrusted answer'), false); u.button('open').props.onClick(); await u.settle()
  u.api.publicAssistantAPI.turn = async () => ({ ...turn(), locale: 'es' })
  u.find(n => n.type === 'textarea').props.onChange({ target: { value: 'Otra pregunta pública' } }); await u.settle()
  await u.find(n => n.type === 'form').props.onSubmit({ preventDefault() {} }); const html = await u.settle()
  assert.ok(html.includes('&lt;b&gt;Untrusted answer&lt;/b&gt;')); assert.equal(u.nodes().filter(n => n.type === 'b').length, 0)
  assert.ok(u.nodes().some(n => n.type === 'a' && n.props.href === turn().citations[0].url))
  u.button('ask_property').props.onClick(); await u.settle(); assert.equal(contacts[0].listing_id, ID)
})
test('actual pending provider prevents the ordinary lead event from becoming a direct-lead fallback', async () => {
  for (const assistantEnabled of [true, false]) {
    const store = memory(); store.setItem('ildr_assistant_contact_pending_v1', 'pending')
    const u = ui('components/LeadCaptureProvider.tsx', { assistantEnabled, children: 'Owned page' }, { storage: store })
    await u.settle(); u.event('ildr:open-lead-capture', { intent: 'buyer' }); await u.settle()
    assert.ok(u.text().includes(u.t('manual_recovery'))); assert.equal(u.nodes().filter(n => n.type === 'form').length, 0); assert.equal(u.ordinary.length, 0)
  }
})
test('actual rollout defaults to existing Tidio and selecting first-party mode removes the external control', async () => {
  for (const enabled of [undefined, 'false', '1', 'TRUE', 'true']) {
    const u = ui('app/layout.tsx', { children: 'Owned content' }, { layout: true, env: { NEXT_PUBLIC_PUBLIC_ASSISTANT_ENABLED: enabled } }); await u.settle()
    assert.equal(u.nodes().filter(n => n.type === 'script' && String(n.props.src).includes('code.tidio.co')).length, enabled === 'true' ? 0 : 1)
    assert.equal(u.find(n => n.type === 'div' && Object.hasOwn(n.props, 'data-assistant-enabled')).props['data-assistant-enabled'], String(enabled === 'true'))
  }
})

test('actual first-party provider suppresses automatic lead prompts but preserves explicit ordinary inquiry CTAs', async () => {
  for (const language of ['en', 'es']) {
    const u = ui('components/LeadCaptureProvider.tsx', { assistantEnabled: true, children: 'Owned page' }, { locale: language })
    await u.settle(); assert.equal(u.timerCount(), 0)
    assert.equal(u.nodes().filter(n => n.props.role === 'dialog').length, 0)
    u.button('open').props.onClick(); await u.settle()
    assert.equal(u.nodes().filter(n => n.props.role === 'dialog').length, 1)
    u.find(n => n.type === 'button' && n.props['aria-label'] === u.t('close')).props.onClick(); await u.settle()
    u.event('ildr:open-lead-capture', { intent: 'seller' }); await u.settle()
    assert.equal(u.nodes().filter(n => n.type === 'form').length, 1)
    assert.equal(u.find(n => n.type === 'button' && n.props.type === 'submit').props.children, u.lead('submit'))
    assert.equal(u.ordinary.length, 0)
  }
})

test('actual disabled provider keeps the existing automatic contact form without a first-party launcher', async () => {
  const u = ui('components/LeadCaptureProvider.tsx', { children: 'Owned page' })
  await u.settle(); assert.equal(u.timerCount(), 1)
  assert.equal(u.nodes().some(n => n.props['aria-controls'] === 'public-assistant-panel'), false)
  u.runTimers(); await u.settle()
  assert.equal(u.nodes().filter(n => n.type === 'form').length, 1)
  assert.equal(u.find(n => n.type === 'button' && n.props.type === 'submit').props.children, u.lead('submit'))
  assert.equal(u.ordinary.length, 0)
})

test('actual panel refuses a disabled server model without a turn while leaving the human contact path', async () => {
  let turns = 0
  const e = command({ session: { ...session(), model_enabled: false } })
  const u = ui('components/PublicAssistantPanel.tsx', { controller: e.controller, onOpen() {}, onContact() {} }, { publicAPI: { turn: async () => { turns++; return turn() } } })
  await u.settle(); u.button('open').props.onClick(); await u.settle()
  u.find(n => n.type === 'textarea').props.onChange({ target: { value: 'Public question' } }); await u.settle()
  await u.find(n => n.type === 'form').props.onSubmit({ preventDefault() {} }); await u.settle()
  assert.equal(turns, 0); assert.ok(u.text().includes(u.t('unavailable')))
  assert.equal(u.nodes().filter(n => n.type === 'a' && n.props.href === '/contact/').length, 1)
  assert.equal(u.text().includes('Untrusted answer'), false)
})

test('actual normal popup timeout yields to an editing form without interrupting its draft', async () => {
  const u = ui('components/LeadCaptureProvider.tsx', { children: 'Owned page' })
  await u.settle(); assert.equal(u.timerCount(), 1)
  u.setFormFocus(); const focused = u.document.activeElement; focused.value = 'Unsubmitted property search'
  u.runTimers(); await u.settle()
  assert.equal(u.nodes().filter(n => n.props.role === 'dialog').length, 0)
  assert.equal(u.document.activeElement, focused); assert.equal(focused.value, 'Unsubmitted property search')
  assert.equal(u.ordinary.length, 0)
})

test('actual normal popup timeout yields to a visible unrelated modal and preserves its focus', async () => {
  const u = ui('components/LeadCaptureProvider.tsx', { children: 'Owned page' })
  await u.settle(); assert.equal(u.timerCount(), 1)
  const modal = { id: 'existing-search-dialog', getClientRects: () => [1] }, focused = { value: 'Existing filter draft' }
  u.setDialogs([modal]); u.document.activeElement = focused; u.runTimers(); await u.settle()
  assert.equal(u.nodes().filter(n => n.props.role === 'dialog').length, 0)
  assert.equal(u.document.activeElement, focused); assert.equal(focused.value, 'Existing filter draft')
  assert.equal(u.ordinary.length, 0)
})

test('actual launcher click yields to another visible modal even before the observer runs', async () => {
  let opens = 0
  const e = command(), u = ui('components/PublicAssistantPanel.tsx', { controller: e.controller, onOpen() { opens++ }, onContact() {} })
  await u.settle(); const launch = u.button('open'), focused = { value: 'Viewing request draft' }; let stolenFocus = 0
  launch.ref.current = { focus() { stolenFocus++ } }
  u.setDialogs([{ id: 'viewing-dialog', getClientRects: () => [1] }], false); u.document.activeElement = focused
  launch.props.onClick(); await u.settle()
  assert.equal(opens, 0); assert.equal(e.calls.length, 0); assert.equal(stolenFocus, 0)
  assert.equal(u.nodes().filter(n => n.props.role === 'dialog').length, 0)
  assert.equal(u.nodes().some(n => n.props['aria-controls'] === 'public-assistant-panel'), false)
  assert.equal(u.document.activeElement, focused); assert.equal(focused.value, 'Viewing request draft')
  u.setDialogs([]); await u.settle(); assert.ok(u.button('open'))
})

test('actual panel retires a held session when another modal appears and never dispatches a turn or steals focus', async () => {
 for (const notify of [true, false]) {
  const held = deferred(); let turns = 0
  const e = command(), u = ui('components/PublicAssistantPanel.tsx', { controller: e.controller, onOpen() {}, onContact() {} }, { publicAPI: { turn: async () => { turns++; return turn() } } })
  e.controller.session = () => held.promise
  await u.settle(); const launch = u.button('open'); let stolenFocus = 0
  launch.ref.current = { focus() { stolenFocus++ } }; launch.props.onClick(); await u.settle()
  u.find(n => n.type === 'textarea').props.onChange({ target: { value: 'Public question' } }); await u.settle()
  const asking = u.find(n => n.type === 'form').props.onSubmit({ preventDefault() {} })
  const focused = { value: 'Existing search draft' }; u.document.activeElement = focused
  u.setDialogs([{ id: 'search-dialog', getClientRects: () => [1] }], notify); await u.settle()
  held.resolve(session()); await asking; await u.settle()
  assert.equal(turns, 0); assert.equal(stolenFocus, 0); assert.equal(u.document.activeElement, focused)
  assert.equal(u.nodes().filter(n => n.props.role === 'dialog').length, 0)
  assert.equal(focused.value, 'Existing search draft')
  u.setDialogs([]); await u.settle(); u.button('open').props.onClick(); await u.settle()
  assert.equal(u.find(n => n.type === 'textarea').props.value, '')
 }
})

test('actual turn completion and stale Escape handler yield before observer cleanup without touching the other dialog', async () => {
 for (const keyBeforeCompletion of [false, true]) {
  const held = deferred(), e = command(); let turns = 0, stolenFocus = 0, prevented = 0
  const u = ui('components/PublicAssistantPanel.tsx', { controller: e.controller, onOpen() {}, onContact() {} }, { publicAPI: { turn: () => { turns++; return held.promise } } })
  await u.settle(); const launch = u.button('open'); launch.ref.current = { focus() { stolenFocus++ } }; launch.props.onClick(); await u.settle()
  u.find(n => n.type === 'textarea').props.onChange({ target: { value: 'Public question' } }); await u.settle()
  const asking = u.find(n => n.type === 'form').props.onSubmit({ preventDefault() {} }); await until(() => turns === 1)
  assert.equal(u.keydownCapture(), true)
  const focused = { value: 'Unsubmitted viewing draft' }; u.document.activeElement = focused
  u.setDialogs([{ id: 'viewing-dialog', getClientRects: () => [1] }], false)
  if (keyBeforeCompletion) u.keyEvent({ key: 'Escape', preventDefault() { prevented++ } })
  held.resolve(turn()); await asking; await u.settle()
  assert.equal(prevented, 0); assert.equal(stolenFocus, 0); assert.equal(u.document.activeElement, focused)
  assert.equal(focused.value, 'Unsubmitted viewing draft'); assert.equal(u.nodes().filter(n => n.props.role === 'dialog').length, 0)
  assert.equal(u.text().includes('Untrusted answer'), false)
 }
})

function ordinaryWire() {
  const held = deferred(), posts = []; let ids = 0
  const modules = loader({ globals: { URLSearchParams, window: { location: { search: '' }, crypto: { randomUUID() { ids++; return ID } } } }, require(name) {
    if (name === './axios') return { __esModule: true, default: { post: async (url, body) => { posts.push({ url, body: clone(body) }); return held.promise } } }
    if (name === '../lib/gtag') return { trackFormConversion() {} }
    if (name === '../lib/measurementConsent') return { getMeasurementConsent: () => 'denied' }
    if (name === '../lib/tracking') return { captureTrackingParams() {}, getTrackingParams: () => ({}), trackingPagePath: () => '/buying/' }
  } })
  return { held, posts, ids: () => ids, submit: modules.load('api/inquiries.ts').submitContactLead }
}
async function beginOrdinary(u) {
  await u.settle()
  u.find(n => n.type === 'input' && n.props['aria-label'] === u.lead('ph_name')).props.onChange({ target: { value: 'Original Person' } })
  u.find(n => n.type === 'input' && n.props.type === 'email').props.onChange({ target: { value: 'original@example.com' } })
  u.find(n => n.type === 'input' && n.props.type === 'checkbox').props.onChange({ target: { checked: true } }); await u.settle()
  return { pending: u.find(n => n.type === 'form').props.onSubmit({ preventDefault() {} }) }
}
test('actual ordinary pending outcome blocks cross-mode drafts and a late valid receipt resolves only its original request', async () => {
 for (const language of ['en', 'es']) {
  const wire = ordinaryWire(), e = command(); let props = { open: true, onClose() { props = { ...props, open: false } } }
  const u = ui('components/LeadCaptureModal.tsx', () => props, { locale: language, ordinarySubmit: wire.submit })
  const { pending } = await beginOrdinary(u); await until(() => wire.posts.length === 1)
  const originalBody = clone(wire.posts[0].body)
  u.find(n => n.type === 'button' && n.props['aria-label'] === u.lead('close')).props.onClick(); await u.settle()
  props = { ...props, open: true, assistant: { controller: e.controller, state: e.controller.getSnapshot(), property: null } }; await u.settle()
  assert.ok(u.text().includes(u.t('ordinary_pending'))); assert.equal(u.nodes().filter(n => n.type === 'form').length, 0)
  assert.equal(e.calls.length, 0); assert.equal(e.controller.getSnapshot().stage, 'idle')
  wire.held.resolve({ data: { id: ID, status: 'new' } }); await pending; await u.settle()
  assert.ok(u.text().includes(u.t('recorded')) && u.text().includes(u.t('next_steps')))
  assert.equal(u.text().includes(u.lead('success_sub')), false); assert.equal(e.calls.length, 0)
  assert.equal(wire.posts.length, 1); assert.equal(wire.ids(), 1); assert.deepEqual(wire.posts[0].body, originalBody)
 }
})
test('actual ordinary unknown or malformed receipt retains its key and blocks an assistant replacement without another dispatch', async () => {
 for (const outcome of ['network', 'malformed']) {
  const wire = ordinaryWire(), e = command(); let props = { open: true, onClose() { props = { ...props, open: false } } }
  const u = ui('components/LeadCaptureModal.tsx', () => props, { ordinarySubmit: wire.submit })
  const { pending } = await beginOrdinary(u); await until(() => wire.posts.length === 1)
  const originalBody = clone(wire.posts[0].body)
  if (outcome === 'network') wire.held.reject(new Error('Synthetic lost receipt'))
  else wire.held.resolve({ data: { status: 'new' } })
  await pending; await u.settle(); assert.ok(u.text().includes(u.t('manual_recovery')))
  u.find(n => n.type === 'button' && n.props['aria-label'] === u.lead('close')).props.onClick(); await u.settle()
  props = { ...props, open: true, assistant: { controller: e.controller, state: e.controller.getSnapshot(), property: null } }; await u.settle()
  assert.ok(u.text().includes(u.t('manual_recovery'))); assert.equal(u.nodes().filter(n => n.type === 'form').length, 0)
  assert.equal(u.text().includes(u.t('recorded')), false); assert.equal(e.calls.length, 0)
  assert.equal(wire.posts.length, 1); assert.equal(wire.ids(), 1); assert.deepEqual(wire.posts[0].body, originalBody)
 }
})

test('actual unsubmitted assistant prepare retires on mode switch and cannot leave the ordinary form permanently busy', async () => {
 for (const closedRoute of [false, true]) {
  const held = deferred(), e = command({ prepare: () => held.promise }); let assistantMode = true, open = true
  const u = ui('components/LeadCaptureModal.tsx', () => ({ open, onClose() {}, ...(assistantMode ? { assistant: { controller: e.controller, state: e.controller.getSnapshot(), property: null } } : {}) }))
  const { pending } = await beginOrdinary(u); await until(() => e.calls.some(call => call.kind === 'prepare'))
  assistantMode = false; open = !closedRoute; await u.settle()
  if (closedRoute) {
    e.controller.retire(); held.resolve(e.api.decodeReview(prepared())); await pending; await u.settle()
    open = true; await u.settle()
  }
  assert.equal(e.controller.getSnapshot().stage, 'idle')
  assert.equal(u.find(n => n.type === 'button' && n.props.type === 'submit').props.disabled, false)
  assert.equal(u.find(n => n.type === 'input' && n.props['aria-label'] === u.lead('ph_name')).props.value, 'Original Person')
  held.resolve(e.api.decodeReview(prepared())); await pending; await u.settle()
  assert.equal(e.controller.getSnapshot().stage, 'idle')
  assert.equal(u.find(n => n.type === 'button' && n.props.type === 'submit').props.disabled, false)
  assert.equal(u.ordinary.length, 0); assert.equal(e.calls.filter(call => call.kind === 'confirm').length, 0)
  await u.find(n => n.type === 'form').props.onSubmit({ preventDefault() {} }); await u.settle()
  assert.equal(u.ordinary.length, 1); assert.ok(u.text().includes(u.t('recorded')))
 }
})

test('a retired confirmation settling after an explicit retry cannot unlock or replace the current attempt', async () => {
  for (const completion of ['reject', 'resolve']) {
    const old = deferred(), retry = deferred(); let attempts = 0
    const e = command({ confirm: () => ++attempts === 1 ? old.promise : retry.promise })
    await e.controller.prepare('en', draft())
    const first = e.controller.confirm(true); await until(() => attempts === 1)
    e.controller.retire(); assert.equal(e.controller.getSnapshot().stage, 'uncertain')
    const second = e.controller.confirm(true); await until(() => attempts === 2)
    if (completion === 'reject') old.reject(new e.api.AssistantError('assistant_session_required'))
    else old.resolve(receipt())
    await first
    assert.equal(e.controller.getSnapshot().stage, 'confirming')
    assert.equal(e.controller.getSnapshot().issue, null)
    assert.equal(e.controller.getSnapshot().receipt, null)
    assert.equal(e.store.getItem(e.key), 'pending')
    await e.controller.confirm(true); assert.equal(attempts, 2)
    const submits = e.calls.filter(x => x.kind === 'confirm')
    assert.equal(submits[0].signal.aborted, true); assert.equal(submits[1].signal.aborted, false)
    assert.equal(submits[0].body, submits[1].body); assert.deepEqual(submits[0].session, submits[1].session)
    await e.controller.session(); assert.equal(e.calls.filter(x => x.kind === 'session').length, 1)
    retry.resolve({ ...receipt(), replayed: true }); await second
    assert.equal(e.controller.getSnapshot().stage, 'recorded')
    assert.equal(e.controller.getSnapshot().receipt.replayed, true)
    assert.equal(e.store.getItem(e.key), null)
  }
})

test('overlapping session consumers share one issuance and aborting one waiter does not cancel the others', async () => {
  const e = command(), held = deferred(), first = new AbortController(), second = new AbortController()
  let issued = 0, sharedSignal = 'not called'
  e.wire.session = signal => { issued++; sharedSignal = signal; return held.promise }
  const retired = new AbortController(); retired.abort()
  await assert.rejects(e.controller.session(retired.signal), error => error.code === 'network')
  assert.equal(issued, 0)
  const a = e.controller.session(first.signal), b = e.controller.session(second.signal)
  const aRejected = assert.rejects(a, error => error.code === 'network')
  assert.equal(issued, 1); assert.equal(sharedSignal, undefined)
  first.abort(); await aRejected
  const c = e.controller.session()
  assert.equal(issued, 1); assert.equal(second.signal.aborted, false)
  const expected = session(); held.resolve(expected)
  assert.equal(await b, expected); assert.equal(await c, expected)
  assert.equal(await e.controller.session(), expected); assert.equal(issued, 1)
})

test('all retired session waiters leave issuance bounded and failure does not automatically issue a replacement', async () => {
  const e = command(), held = deferred(), next = deferred(), a = new AbortController(), b = new AbortController()
  let issued = 0
  e.wire.session = signal => { assert.equal(signal, undefined); return ++issued === 1 ? held.promise : next.promise }
  const first = e.controller.session(a.signal), second = e.controller.session(b.signal)
  const rejected = [assert.rejects(first, error => error.code === 'network'), assert.rejects(second, error => error.code === 'network')]
  a.abort(); b.abort(); await Promise.all(rejected)
  assert.equal(issued, 1)
  held.reject(new e.api.AssistantError('assistant_unavailable'))
  for (let i = 0; i < 5; i++) await Promise.resolve()
  assert.equal(issued, 1)
  const explicit = e.controller.session(); assert.equal(issued, 2)
  const expected = session(); next.resolve(expected)
  assert.equal(await explicit, expected); assert.equal(issued, 2)
})

test('an unresolved attempted command refuses session replacement after expiry without changing its marker or body', async () => {
  const e = command({ confirm: async () => { throw new Error('owned unknown commit') } })
  await e.controller.prepare('en', draft()); await e.controller.confirm(true)
  const original = e.calls.find(x => x.kind === 'confirm').body
  e.clock((NOW + 3601) * 1000)
  await assert.rejects(e.controller.session(), error => error.code === 'manual_recovery')
  assert.equal(e.calls.filter(x => x.kind === 'session').length, 1)
  assert.equal(e.calls.filter(x => x.kind === 'confirm').length, 1)
  assert.equal(e.calls.find(x => x.kind === 'confirm').body, original)
  assert.equal(e.store.getItem(e.key), 'pending')
  assert.equal(e.controller.getSnapshot().stage, 'uncertain')
})
