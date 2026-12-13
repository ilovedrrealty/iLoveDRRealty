// Bounded actual decoder/API/React handlers with owned synthetic seams only.
// No server, browser, database, external app or provider request.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm')
const ts = require('typescript'), React = require('react'), { renderToStaticMarkup } = require('react-dom/server')
const root = path.resolve(__dirname, '..'), src = path.join(root, 'apps/dashboard/src')
const ID = n => 'abcdefab-cdef-4abc-8abc-' + String(n).padStart(12, '0'), LEAD = ID(1), OTHER = ID(2), ACTOR = ID(3)
const clone = value => JSON.parse(JSON.stringify(value))
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
function load(relative, overrides = {}, globals = {}) {
  const module = { exports: {} }, source = fs.readFileSync(path.join(src, relative), 'utf8')
  const compiled = ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText
  vm.runInNewContext(compiled, { module, exports: module.exports, URL, AbortController, Intl, Date, setTimeout, clearTimeout,
    ...globals, require: name => Object.hasOwn(overrides, name) ? overrides[name] : require(name) })
  return module.exports
}
const model = load('lib/leadContactHistory.ts')
const intent = (changes = {}) => ({ request_id: ID(90), expected_actor_id: ACTOR, channel: 'email', action: 'user_reported_contact', direction: 'outbound',
  occurred_at: '2026-01-01T12:00:00.123Z', outcome: null, note: null, ...changes })
const event = (n = 1, changes = {}) => { const value = { ...intent({ request_id: ID(100 + n) }), id: ID(200 + n), lead_id: LEAD,
  actor_id: ACTOR, actor_name: 'Synthetic staff', created_at: '2026-12-13T03:00:00+00:00', ...changes }; delete value.expected_actor_id; return value }
const page = (leadId = LEAD, offset = 0, total = 1) => ({ lead_id: leadId, viewer_id: ACTOR, total, limit: 20, offset,
  items: Array.from({ length: Math.min(20, Math.max(0, total - offset)) }, (_, n) => event(offset + n + 1, { lead_id: leadId })) })
function response(data, status = 200, headers = { 'cache-control': 'no-store' }) { return { status, headers: { get: key => headers[key] ?? null }, json: async () => data } }
function transport(fetcher = async () => response(page())) {
  const calls = []
  return { calls, ...load('api/leadContactHistory.ts', { './axios': { __esModule: true, default: { getUri: ({ url }) => 'https://owned.invalid' + url } },
    '../lib/leadContactHistory': model }, { fetch: async (url, options) => { calls.push({ url, options }); return fetcher(url, options) } }) }
}
const errorTypes = transport(), AccessLost = errorTypes.ContactHistoryAccessLost, Rejected = errorTypes.ContactHistoryRejected
function ui(options = {}) {
  const slots = [], effects = [], reads = [], saves = [], events = new Map()
  const locale = options.locale ?? 'en', copy = JSON.parse(fs.readFileSync(path.join(src, 'locale', locale, 'admin.json'))).contact_history
  const t = (key, values = {}) => { let value = key.split('.').reduce((item, part) => item?.[part], copy); assert.equal(typeof value, 'string', key); for (const [name, replacement] of Object.entries(values)) value = value.replaceAll('{{' + name + '}}', String(replacement)); return value }
  let cursor = 0, tree, html = '', dirty = true, lost = 0, ids = 0, unmounted = false
  let props = { targetId: LEAD, onAccessLost: () => { lost++ } }
  function slot(kind) { const n = cursor++; if (!slots[n]) slots[n] = { kind }; assert.equal(slots[n].kind, kind); return slots[n] }
  const hooks = { ...React,
    useState(initial) { const s = slot('state'); if (!Object.hasOwn(s, 'value')) s.value = typeof initial === 'function' ? initial() : initial; return [s.value, value => { s.value = typeof value === 'function' ? value(s.value) : value; dirty = true }] },
    useRef(initial) { const s = slot('ref'); return s.value ??= { current: initial } },
    useEffect(callback, deps) { const s = slot('effect'); if (!s.deps || deps.some((value, n) => value !== s.deps[n])) { s.deps = [...deps]; effects.push({ s, callback }) } }
  }
  const Component = load('components/admin/LeadFollowUpHistory.tsx', { react: hooks,
    'react-i18next': { useTranslation: () => ({ t, i18n: { language: locale } }) },
    '../../lib/leadContactHistory': model,
    '../../api/leadContactHistory': { ContactHistoryAccessLost: AccessLost, ContactHistoryRejected: Rejected,
      getLeadContactHistory: async (id, offset, signal) => { reads.push({ id, offset, signal }); return options.read ? options.read(id, offset, signal) : page(id, offset, options.total ?? 1) },
      saveLeadContactHistory: async (id, body, signal) => { saves.push({ id, body: clone(body), original: body, signal }); return options.save ? options.save(id, body, signal) : { event: event(1, { ...body, lead_id: id }), replayed: false } }
    } }, { crypto: { randomUUID: () => { ids++; return ID(900 + ids) } },
      window: { addEventListener: (key, value) => events.set(key, value), removeEventListener: key => events.delete(key) },
      document: options.document ?? (options.document = { visibilityState: 'visible', addEventListener: (key, value) => events.set(key, value), removeEventListener: key => events.delete(key) }) }).LeadFollowUpHistory
  function render() { dirty = false; cursor = 0; tree = Component(props); html = renderToStaticMarkup(tree) }
  async function settle() {
    for (let n = 0; n < 12; n++) {
      if (dirty && !unmounted) render()
      while (effects.length) { const { s, callback } = effects.shift(); s.cleanup?.(); s.cleanup = callback() }
      await new Promise(resolve => setImmediate(resolve))
      if (!dirty && !effects.length && n > 1) break
    }
  }
  function nodes(value, result = []) { if (!arguments.length) value = tree; if (Array.isArray(value)) value.forEach(item => nodes(item, result)); else if (value && typeof value === 'object' && value.props) { result.push(value); nodes(value.props.children, result) } return result }
  const text = value => Array.isArray(value) ? value.map(text).join('') : value && typeof value === 'object' && value.props ? text(value.props.children) : value == null || value === false ? '' : String(value)
  const button = key => { const found = nodes().find(node => node.type === 'button' && text(node.props.children) === t(key)); assert.ok(found, key); return found }
  return { reads, saves, t, settle, html: () => html, nodes, text: () => text(tree), button, lost: () => lost, ids: () => ids,
    async click(key) { const found = button(key); assert.ok(!found.props.disabled, key + ' is disabled'); found.props.onClick(); await settle() },
    input(type, n = 0) { const found = nodes().filter(node => node.type === type)[n]; assert.ok(found, type + n); return found },
    async change(type, n, value) { this.input(type, n).props.onChange({ target: { value } }); await settle() },
    async target(id) { props = { ...props, targetId: id }; dirty = true; await settle() },
    async event(key, hidden = false) { options.document.visibilityState = hidden ? 'hidden' : 'visible'; events.get(key)?.(); await settle() },
    unmount() { unmounted = true; for (const s of slots) s.cleanup?.(); effects.length = 0 }
  }
}

test('GET is one bounded cookie/no-store read and requires the exact response contract', async () => {
  const a = transport(), signal = new AbortController().signal
  assert.deepEqual(clone(await a.getLeadContactHistory(LEAD.toUpperCase(), 0, signal)), page())
  assert.equal(a.calls[0].url, 'https://owned.invalid/leads/' + LEAD + '/contact-history?limit=20&offset=0')
  assert.equal(a.calls[0].options.credentials, 'include'); assert.equal(a.calls[0].options.cache, 'no-store'); assert.equal(a.calls[0].options.redirect, 'error')
  for (const [id, offset] of [['bad', 0], [LEAD, -1], [LEAD, 1000001], [LEAD, 0.5]]) await assert.rejects(a.getLeadContactHistory(id, offset, signal))
  assert.equal(a.calls.length, 1)
  await assert.rejects(transport(async () => response(page(), 200, {})).getLeadContactHistory(LEAD, 0, signal))
  for (const status of [401, 403, 404]) { const f = transport(async () => response({}, status)); await assert.rejects(f.getLeadContactHistory(LEAD, 0, signal), f.ContactHistoryAccessLost) }
})

test('history projection keeps nullable metadata, strict page identity, directions and valid timestamps', () => {
  const value = page(); value.items[0] = event(1, { actor_id: null, actor_name: null, note: 'Line1\nLine2\t😀', direction: 'inbound', outcome: 'replied' })
  assert.deepEqual(clone(model.decodeContactHistoryPage(value, LEAD, 0)), value)
  assert.deepEqual(clone(model.decodeContactHistoryPage(page(LEAD, 40, 1), LEAD, 40)).items, [])
  assert.equal(model.decodeContactHistoryPage({ ...page(), limit: 100 }, LEAD, 0, 100).limit, 100)
  assert.throws(() => model.decodeContactHistoryPage({ ...page(), limit: 101 }, LEAD, 0, 101))
  for (const edit of [p => p.lead_id = OTHER, p => p.limit = 100, p => p.items[0].email = 'PRIVATE', p => p.items[0].note = '\u0085PRIVATE',
    p => p.items[0].note = '\ud800', p => p.items[0].note = 'x'.repeat(1001), p => p.items[0].actor_name = '',
    p => p.items[0].occurred_at = '2026-02-30T12:00:00Z', p => p.items[0].created_at = '2026-01-01T24:00:00Z',
    p => p.items[0].direction = 'sideways', p => p.items[0].outcome = 'connected']) {
    const bad = page(); edit(bad); assert.throws(() => model.decodeContactHistoryPage(bad, LEAD, 0))
  }
  const duplicate = page(LEAD, 0, 2); duplicate.items[1].id = duplicate.items[0].id; assert.throws(() => model.decodeContactHistoryPage(duplicate, LEAD, 0))
})

test('manual form normalizes only its note, enforces compatibility and never accepts future/control input', () => {
  const form = model.emptyContactHistoryForm(), now = Date.now()
  const value = model.contactHistoryIntent({ ...form, note: '  Own note\n\t😀  ', direction: 'inbound', outcome: 'replied' }, ID(99).toUpperCase(), ACTOR.toUpperCase(), now)
  assert.equal(value.note, 'Own note\n\t😀'); assert.equal(value.direction, 'inbound')
  assert.equal(value.request_id, ID(99)); assert.equal(value.expected_actor_id, ACTOR)
  assert.equal(model.contactHistoryIntent({ ...form, note: '😀'.repeat(1000) }, ID(99), ACTOR, now).note.length, 2000)
  for (const edit of [{ note: 'x'.repeat(1001) }, { note: '\u0001' }, { note: '\ud800' }, { direction: 'inbound', action: 'draft_copied' },
    { channel: 'call', action: 'composer_requested' }, { channel: 'email', outcome: 'voicemail' }, { action: 'draft_copied', outcome: 'replied' },
    { occurredLocal: model.localContactHistoryTime(new Date(now + 600000)) }]) assert.equal(model.contactHistoryIntent({ ...form, ...edit }, ID(99), ACTOR, now), null)
  assert.equal(model.contactHistoryIntent({ ...form, note: ' \n ' }, ID(99), ACTOR, now).note, null)
})

test('POST sends only explicit frozen intent and accepts both new201 and exact replay200', async () => {
  for (const status of [201, 200]) {
    const body = intent({ direction: 'inbound', note: 'Explicit team note', outcome: 'replied' })
    const a = transport(async () => response({ event: event(1, body), replayed: status === 200 }, status))
    const result = await a.saveLeadContactHistory(LEAD, body, new AbortController().signal)
    assert.equal(result.replayed, status === 200); assert.deepEqual(JSON.parse(a.calls[0].options.body), body)
    assert.equal(a.calls[0].options.method, 'POST'); assert.equal(a.calls[0].options.headers['Content-Type'], 'application/json')
  }
  assert.equal(model.validContactHistoryIntent({ ...intent(), private_draft: 'DO NOT SEND' }), false)
  const upper = intent({ request_id: ID(90).toUpperCase(), expected_actor_id: ACTOR.toUpperCase() })
  const a = transport(async () => response({ event: event(1, intent()), replayed: false }, 201))
  await a.saveLeadContactHistory(LEAD, upper, new AbortController().signal)
  assert.equal(JSON.parse(a.calls[0].options.body).request_id, ID(90))
  assert.equal(JSON.parse(a.calls[0].options.body).expected_actor_id, ACTOR)
})

test('unknown commits remain distinct from definitive rejection and no private server text is exposed', async () => {
  const signal = new AbortController().signal
  for (const status of [409, 422]) { const a = transport(async () => response({ private: 'SECRET' }, status)); await assert.rejects(a.saveLeadContactHistory(LEAD, intent(), signal), error => error instanceof a.ContactHistoryRejected && !error.message.includes('SECRET')) }
  for (const handler of [async () => { throw new Error('timeout SECRET') }, async () => response({}, 503), async () => response({}, 201),
    async () => response({ event: event(1, { ...intent(), note: 'wrong' }), replayed: false }, 201),
    async () => response({ event: event(1, intent()), replayed: false }, 201, {})]) {
    const a = transport(handler); await assert.rejects(a.saveLeadContactHistory(LEAD, intent(), signal), a.ContactHistoryUnknown)
  }
  const a = transport(async () => response({}, 404)); await assert.rejects(a.saveLeadContactHistory(LEAD, intent(), signal), a.ContactHistoryAccessLost)
})

test('POST response binds microsecond time, direction, original request and exact record shape', () => {
  const value = intent(), saved = { event: event(1, value), replayed: false }
  assert.ok(model.decodeContactHistorySave(saved, LEAD, value, 201))
  for (const update of [{ request_id: ID(99) }, { direction: 'inbound' }, { lead_id: OTHER }, { occurred_at: '2026-01-01T12:00:00.123001Z' }, { provider_transcript: 'PRIVATE' }]) assert.throws(() => model.decodeContactHistorySave({ event: { ...saved.event, ...update }, replayed: false }, LEAD, value, 201))
  assert.throws(() => model.decodeContactHistorySave(saved, LEAD, value, 200))
})

test('history and form load lazily without automatic POSTs or contact-app handoffs', async () => {
  const f = ui(); await f.settle(); assert.equal(f.reads.length, 0); assert.equal(f.saves.length, 0)
  await f.click('open'); assert.equal(f.reads.length, 1); assert.equal(f.saves.length, 0)
  assert.ok(f.text().includes(f.t('activity_time')) && f.text().includes(f.t('saved_time')))
  await f.change('textarea', 0, 'Private unsaved note'); assert.equal(f.saves.length, 0)
})

test('explicit save records inbound customer reply and its own note, then reloads history', async () => {
  const f = ui(); await f.settle(); await f.click('open'); await f.change('select', 2, 'inbound'); await f.change('select', 3, 'replied')
  await f.change('textarea', 0, '  Own note only\nsecond line  '); await f.click('save')
  assert.equal(f.saves.length, 1); assert.equal(f.saves[0].body.direction, 'inbound'); assert.equal(f.saves[0].body.outcome, 'replied')
  assert.equal(f.saves[0].body.note, 'Own note only\nsecond line'); assert.equal(f.ids(), 1)
  assert.equal(f.saves[0].body.expected_actor_id, ACTOR)
  assert.equal(f.reads.length, 2); assert.equal(f.input('textarea').props.value, ''); assert.ok(f.text().includes(f.t('saved')))
})

test('unknown save locks a frozen UUID and complete intent until explicit exact replay confirms it', async () => {
  let fail = true
  const f = ui({ save: async (id, body) => { if (fail) throw new Error('unknown'); return { event: event(1, { ...body, lead_id: id }), replayed: true } } })
  await f.settle(); await f.click('open'); await f.change('textarea', 0, 'Unconfirmed private note'); await f.click('save')
  assert.ok(f.text().includes(f.t('uncertain'))); assert.equal(f.input('fieldset').props.disabled, true); assert.equal(f.button('close').props.disabled, true)
  assert.equal(f.saves.length, 1); assert.equal(f.ids(), 1); fail = false; await f.click('retry_same')
  assert.equal(f.saves.length, 2); assert.deepEqual(f.saves[0].body, f.saves[1].body); assert.equal(f.saves[0].original, f.saves[1].original)
  assert.equal(f.ids(), 1); assert.ok(f.text().includes(f.t('replayed')))
})

test('definitive invalid or conflict response never starts another write or allocates another UUID', async () => {
  for (const kind of ['invalid', 'conflict']) {
    const f = ui({ save: async () => { throw new Rejected(kind) } }); await f.settle(); await f.click('open'); await f.click('save')
    assert.equal(f.saves.length, 1); assert.equal(f.ids(), 1); assert.ok(f.text().includes(f.t(kind)))
    await f.click('cancel'); assert.equal(f.saves.length, 1); assert.equal(f.ids(), 1)
  }
})

test('action/channel changes constrain outcomes and force non-contact activities outbound', async () => {
  const f = ui(); await f.settle(); await f.click('open'); await f.change('select', 2, 'inbound'); await f.change('select', 1, 'draft_copied'); await f.click('save')
  assert.equal(f.saves[0].body.direction, 'outbound'); assert.equal(f.saves[0].body.outcome, null)
  await f.change('select', 0, 'call'); assert.equal(f.input('select', 1).props.value, 'user_reported_contact')
  await f.change('select', 2, 'inbound'); await f.change('select', 3, 'missed'); await f.click('save')
  assert.equal(f.saves[1].body.channel, 'call'); assert.equal(f.saves[1].body.direction, 'inbound'); assert.equal(f.saves[1].body.outcome, 'missed')
})

test('read and write access loss clear private notes/history and notify the parent panel', async () => {
  let denied = false
  const f = ui({ read: async id => { if (denied) throw new AccessLost(); return page(id) } })
  await f.settle(); await f.click('open'); await f.change('textarea', 0, 'PRIVATE UNSAVED'); denied = true; await f.click('refresh')
  assert.equal(f.lost(), 1); assert.ok(!f.html().includes('PRIVATE UNSAVED') && !f.html().includes('Synthetic staff')); assert.equal(f.saves.length, 0)
  const g = ui({ save: async () => { throw new AccessLost() } }); await g.settle(); await g.click('open'); await g.change('textarea', 0, 'PRIVATE WRITE'); await g.click('save')
  assert.equal(g.lost(), 1); assert.ok(!g.html().includes('PRIVATE WRITE') && !g.html().includes('Synthetic staff'))
})

test('hidden/focused views retire private content and require a fresh scope read without automatic writes', async () => {
  const held = deferred(); let delayed = false
  const f = ui({ read: async id => delayed ? held.promise : page(id) })
  await f.settle(); await f.click('open'); await f.change('textarea', 0, 'UNSAVED PRIVATE NOTE')
  await f.event('visibilitychange', true)
  assert.ok(!f.html().includes('UNSAVED PRIVATE NOTE') && !f.html().includes('Synthetic staff'))
  delayed = true; await f.event('visibilitychange', false)
  assert.ok(!f.html().includes('UNSAVED PRIVATE NOTE') && !f.html().includes('Synthetic staff')); assert.equal(f.saves.length, 0)
  held.resolve(page()); await f.settle(); assert.equal(f.input('textarea').props.value, '')
  delayed = false; await f.event('focus'); assert.equal(f.reads.length, 3); assert.equal(f.saves.length, 0)
})

test('a switched viewer after an unknown save closes the parent before the frozen note can reappear', async () => {
  let actor = ACTOR
  const held = deferred(); let delay = false
  const f = ui({ read: async id => delay ? held.promise : { ...page(id), viewer_id: actor }, save: async () => { throw new Error('unconfirmed') } })
  await f.settle(); await f.click('open'); await f.change('textarea', 0, 'FROZEN PRIVATE NOTE'); await f.click('save')
  assert.equal(f.saves[0].body.expected_actor_id, ACTOR); assert.ok(f.text().includes(f.t('uncertain')))
  await f.event('visibilitychange', true); actor = ID(4); delay = true; await f.event('visibilitychange', false)
  assert.ok(!f.html().includes('FROZEN PRIVATE NOTE')); assert.equal(f.saves.length, 1)
  held.resolve({ ...page(), viewer_id: actor }); await f.settle()
  assert.equal(f.lost(), 1); assert.ok(!f.html().includes('FROZEN PRIVATE NOTE') && !f.html().includes('Synthetic staff'))
  assert.equal(f.saves.length, 1); assert.equal(f.ids(), 1)
})

test('a cookie actor switch during explicit retry retains the old actor binding and clears on server403', async () => {
  let attempts = 0
  const f = ui({ save: async () => { if (++attempts === 1) throw new Error('unknown commit'); throw new AccessLost() } })
  await f.settle(); await f.click('open'); await f.change('textarea', 0, 'PRIVATE ACTOR NOTE'); await f.click('save'); await f.click('retry_same')
  assert.equal(f.saves.length, 2); assert.deepEqual(f.saves[0].body, f.saves[1].body)
  assert.equal(f.saves[1].body.expected_actor_id, ACTOR); assert.equal(f.ids(), 1); assert.equal(f.lost(), 1)
  assert.ok(!f.html().includes('PRIVATE ACTOR NOTE') && !f.html().includes('Synthetic staff'))
})

test('pagination and target retirement abort stale reads before they can display another lead', async () => {
  const f = ui({ total: 21 }); await f.settle(); await f.click('open'); await f.click('next'); assert.deepEqual(f.reads.map(row => row.offset), [0, 20]); await f.click('previous')
  assert.equal(f.reads[1].signal.aborted, true)
  const hold = deferred(); let first = true
  const g = ui({ read: async (id, offset) => { if (first) { first = false; return hold.promise } return page(id, offset) } })
  await g.settle(); await g.click('open'); const oldSignal = g.reads[0].signal; await g.target(OTHER); assert.equal(oldSignal.aborted, true)
  await g.click('open'); hold.resolve(page(LEAD)); await g.settle(); assert.equal(g.reads[1].id, OTHER); assert.equal(g.saves.length, 0)
  assert.ok(!g.nodes().some(row => row.type === 'time' && row.props.dateTime === 'PRIVATE'))
})

test('cancel clears an unsaved record and unmount aborts unknown saves without replaying on a new mount', async () => {
  const f = ui(); await f.settle(); await f.click('open'); await f.change('textarea', 0, 'UNSAVED'); await f.click('cancel')
  assert.equal(f.saves.length, 0); assert.equal(f.input('textarea').props.value, '')
  const wait = deferred(), g = ui({ save: () => wait.promise }); await g.settle(); await g.click('open'); await g.click('save'); const signal = g.saves[0].signal; g.unmount()
  assert.equal(signal.aborted, true); wait.resolve({ event: event(), replayed: false }); await g.settle(); assert.equal(g.saves.length, 1)
  const h = ui(); await h.settle(); assert.equal(h.saves.length, 0); assert.equal(h.reads.length, 0)
})

test('notes remain escaped plaintext and both languages expose the same truthful manual controls', async () => {
  const en = JSON.parse(fs.readFileSync(path.join(src, 'locale/en/admin.json'))).contact_history
  const es = JSON.parse(fs.readFileSync(path.join(src, 'locale/es/admin.json'))).contact_history
  assert.deepEqual(Object.keys(en).sort(), Object.keys(es).sort())
  for (const locale of ['en', 'es']) {
    const f = ui({ locale, read: async id => ({ ...page(id), items: [event(1, { actor_name: null, note: '<script>private()</script>' })] }) })
    await f.settle(); await f.click('open'); assert.ok(f.html().includes('&lt;script&gt;private()&lt;/script&gt;')); assert.ok(!f.html().includes('<script>'))
    assert.ok(f.text().includes(f.t('unknown_actor')) && f.text().includes(f.t('scope')) && f.text().includes(f.t('record_help')))
  }
})

test('staff integration uses the existing gate and assignment key while preserving the original composer', () => {
  const source = fs.readFileSync(path.join(src, 'components/admin/LeadDetailPanel.tsx'), 'utf8')
  assert.match(source, /allowManualFollowUp \? <LeadFollowUp key=\{`manual-follow-up:/)
  assert.match(source, /allowManualFollowUp \? <LeadFollowUpHistory key=\{`contact-history:\$\{lead.id\}:\$\{lead.assigned_realtor_id/)
  assert.match(source, /targetId=\{lead.id\} onAccessLost=\{onClose\}/)
  const component = fs.readFileSync(path.join(src, 'components/admin/LeadFollowUpHistory.tsx'), 'utf8')
  assert.doesNotMatch(component, /localStorage|sessionStorage|sendBeacon|window\.open|clipboard|mailto:|wa\.me|updateLeadStatus|assignLead\(/)
  assert.ok(component.includes('Object.freeze'))
})
