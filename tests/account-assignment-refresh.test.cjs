// Synthetic legacy99 readback only. No actual account, assignment, email or DB.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm')
const ts = require('typescript')
const src = path.join(__dirname, '../apps/dashboard/src')
const ID = '10000000-0000-4000-8000-000000000001', OTHER = '20000000-0000-4000-8000-000000000002'
const AGENT = '30000000-0000-4000-8000-000000000003', NEXT = '40000000-0000-4000-8000-000000000004'
const row = (id = ID, agent = null) => ({ id, role: 'buyer', assigned_realtor_id: agent, assigned_realtor_name: agent ? 'Synthetic current agent' : null,
  email: 'synthetic@example.invalid', phone: 'PRIVATE synthetic detail not projected' })
const clone = value => JSON.parse(JSON.stringify(value))
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
async function until(predicate) { for (let i = 0; i < 30 && !predicate(); i++) await Promise.resolve(); assert.ok(predicate()) }
function loader(options = {}) {
  const cache = new Map()
  function load(relative) {
    const filename = path.resolve(src, relative)
    if (cache.has(filename)) return cache.get(filename).exports
    const module = { exports: {} }; cache.set(filename, module)
    const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText
    const local = name => name === './axios' ? { __esModule: true, default: options.client }
      : name.startsWith('.') ? load(path.relative(src, path.resolve(path.dirname(filename), name + '.ts'))) : require(name)
    vm.runInNewContext(output, { module, exports: module.exports, require: local, AbortController, Response,
      TextDecoder, Uint8Array, setTimeout, clearTimeout, fetch: options.fetch ?? (() => { throw new Error('Unexpected synthetic fetch') }) }, { filename })
    return module.exports
  }
  return { load }
}
function fixture(options = {}) {
  const api = loader().load('lib/accountAssignment.ts'), calls = [], updates = []
  const wire = {
    read: async (id, signal) => { calls.push({ kind: 'read', id, signal }); return options.read ? options.read(id, signal, calls.filter(x => x.kind === 'read').length) : api.decodeAccountAssignment([row(id)], id) },
    write: async (id, agent, signal) => { calls.push({ kind: 'write', id, agent, signal }); if (options.write) return options.write(id, agent, signal) },
  }
  const controller = new api.AccountAssignmentController(ID, wire, current => updates.push(clone(current)))
  return { api, controller, calls, updates }
}
async function ready(e) { e.controller.start(); await until(() => e.controller.getSnapshot().stage === 'ready') }

test('current projection selects exactly one requested account and excludes unrelated private fields', () => {
  const a = loader().load('lib/accountAssignment.ts')
  assert.deepEqual(clone(a.decodeAccountAssignment([row(OTHER), row(ID, AGENT)], ID)), { id: ID, role: 'buyer', realtorId: AGENT, realtorName: 'Synthetic current agent' })
  for (const values of [[], [row(OTHER)], [row(), row()], [{ ...row(), assigned_realtor_id: 'wrong' }], [{ ...row(), role: 'unknown' }]]) assert.throws(() => a.decodeAccountAssignment(values, ID))
})

test('legacy action sends only realtor_id once; authoritative read uses existing GET with cache disabled and no new CORS headers', async () => {
  const calls = []
  const client = { getUri: value => { assert.equal(value.url, '/admin/users'); return 'https://api.owned.example/admin/users' },
    put: async (url, body, options) => { calls.push({ kind: 'put', url, body: clone(body), options }); return { status: 204 } } }
  const a = loader({ client, fetch: async (url, options) => { calls.push({ kind: 'get', url, options }); return new Response(JSON.stringify([row(ID, AGENT)]), { headers: { 'content-type': 'application/json' } }) } }).load('api/accountAssignment.ts')
  const signal = new AbortController().signal
  await a.assignAccountAgent(ID, AGENT, signal); const current = await a.getAdminAccountAssignment(ID, signal)
  assert.equal(current.realtorId, AGENT)
  assert.deepEqual(calls.map(x => x.kind), ['put', 'get'])
  assert.deepEqual(calls[0].body, { realtor_id: AGENT }); assert.equal(calls[0].url, '/admin/users/' + ID + '/assign-realtor')
  assert.equal(calls[1].url, 'https://api.owned.example/admin/users'); assert.equal(calls[1].options.credentials, 'include')
  assert.equal(calls[1].options.cache, 'no-store'); assert.equal(calls[1].options.headers, undefined)
  await assert.rejects(a.assignAccountAgent(ID, undefined, signal), error => error.kind === 'refused')
  await assert.rejects(a.getAdminAccountAssignment('wrong', signal), error => error.kind === 'unavailable')
  assert.equal(calls.length, 2)
})

test('successful PUT is followed by fresh read and publishes current server choice instead of a guessed selection', async () => {
  let e
  e = fixture({ read: async (id, _signal, n) => e.api.decodeAccountAssignment([row(id, n === 1 ? null : NEXT)], id) })
  await ready(e); e.controller.choose(AGENT); await e.controller.save()
  assert.equal(e.controller.getSnapshot().stage, 'saved'); assert.equal(e.controller.getSnapshot().selected, NEXT)
  assert.equal(e.controller.getSnapshot().current.realtorId, NEXT)
  assert.equal(e.updates.at(-1).realtorId, NEXT)
  await e.controller.save(); assert.equal(e.calls.filter(x => x.kind === 'write').length, 1)
})

test('confirmed PUT plus read failure remains saved-unverified; refresh retries only GET and then updates current details', async () => {
  let e
  e = fixture({ read: async (id, _signal, n) => { if (n === 2) throw new Error('PRIVATE synthetic read failure'); return e.api.decodeAccountAssignment([row(id, n > 1 ? AGENT : null)], id) } })
  await ready(e); e.controller.choose(AGENT); await e.controller.save()
  assert.equal(e.controller.getSnapshot().stage, 'saved_unverified'); assert.equal(e.controller.getSnapshot().current, null)
  assert.equal(e.controller.getSnapshot().outcome, 'confirmed'); e.controller.choose(NEXT); await e.controller.save()
  assert.equal(e.calls.filter(x => x.kind === 'write').length, 1)
  await e.controller.refresh(); assert.equal(e.controller.getSnapshot().stage, 'saved')
  assert.equal(e.updates.at(-1).realtorId, AGENT); assert.equal(e.calls.filter(x => x.kind === 'write').length, 1)
})

test('unknown PUT outcome never retries and remains write-locked even after a current read', async () => {
  let e
  e = fixture({ write: async () => { throw new e.api.AccountAssignmentError('unconfirmed') } })
  await ready(e); e.controller.choose(AGENT); await e.controller.save()
  assert.equal(e.controller.getSnapshot().stage, 'unconfirmed'); assert.equal(e.controller.getSnapshot().current, null)
  await e.controller.refresh(); assert.equal(e.controller.getSnapshot().stage, 'unconfirmed')
  e.controller.choose(NEXT); await e.controller.save(); assert.equal(e.calls.filter(x => x.kind === 'write').length, 1)
  assert.equal(e.controller.getSnapshot().outcome, 'unknown')
  e.controller.retire(); await e.controller.refresh(); e.controller.choose(NEXT); await e.controller.save()
  assert.equal(e.controller.getSnapshot().stage, 'retired'); assert.equal(e.controller.getSnapshot().outcome, 'unknown')
  assert.equal(e.calls.filter(x => x.kind === 'write').length, 1)
})

test('denied write or read clears assignment and cannot offer refresh or another write', async () => {
  for (const where of ['write', 'read']) {
    let e
    e = fixture({ write: async () => { if (where === 'write') throw new e.api.AccountAssignmentError('denied') },
      read: async (id, _signal, n) => { if (where === 'read' && n > 1) throw new e.api.AccountAssignmentError('denied'); return e.api.decodeAccountAssignment([row(id)], id) } })
    await ready(e); e.controller.choose(AGENT); await e.controller.save()
    assert.equal(e.controller.getSnapshot().stage, 'denied'); assert.equal(e.controller.getSnapshot().current, null)
    const count = e.calls.length; await e.controller.refresh(); e.controller.choose(NEXT); await e.controller.save()
    assert.equal(e.calls.length, count)
  }
})

test('retired or disposed target ignores held initial reads and held post-save reads without parent updates', async () => {
  for (const phase of ['initial', 'post']) {
    const held = deferred(); let e
    e = fixture({ read: async (id, _signal, n) => (phase === 'initial' && n === 1 || phase === 'post' && n === 2) ? held.promise : e.api.decodeAccountAssignment([row(id)], id) })
    let pending
    if (phase === 'initial') pending = e.controller.start()
    else { await ready(e); e.controller.choose(AGENT); pending = e.controller.save() }
    await until(() => e.calls.some(x => x.kind === 'read' && x.signal && !x.signal.aborted))
    if (phase === 'post') await until(() => e.calls.filter(x => x.kind === 'read').length === 2)
    const updates = e.updates.length; e.controller.dispose()
    held.resolve(e.api.decodeAccountAssignment([row(ID, AGENT)], ID)); await pending
    assert.equal(e.controller.getSnapshot().current, null); assert.equal(e.controller.getSnapshot().stage, 'retired')
    assert.equal(e.updates.length, updates)
  }
})

test('held logout permanently refuses refresh/save after retirement and ignored late204 cannot revive the account', async () => {
  for (const action of ['retire', 'dispose']) {
    const held = deferred(), e = fixture({ write: () => held.promise })
    await ready(e); e.controller.choose(AGENT); const pending = e.controller.save(); await until(() => e.calls.some(x => x.kind === 'write'))
    await e.controller.save(); assert.equal(e.calls.filter(x => x.kind === 'write').length, 1)
    e.controller[action](); assert.equal(e.calls.find(x => x.kind === 'write').signal.aborted, true)
    await e.controller.refresh(); e.controller.choose(NEXT); await e.controller.save()
    assert.equal(e.calls.filter(x => x.kind === 'read').length, 1)
    assert.equal(e.calls.filter(x => x.kind === 'write').length, 1)
    assert.equal(e.controller.getSnapshot().outcome, 'unknown')
    held.resolve(); await pending
    await e.controller.refresh(); e.controller.choose(NEXT); await e.controller.save()
    assert.equal(e.calls.filter(x => x.kind === 'read').length, 1)
    assert.equal(e.calls.filter(x => x.kind === 'write').length, 1)
    assert.equal(e.controller.getSnapshot().current, null); assert.equal(e.controller.getSnapshot().stage, 'retired')
    assert.equal(e.controller.getSnapshot().outcome, 'unknown')
  }
})

test('effect cleanup then remount retires first read and accepts only the new generation', async () => {
  const held = deferred(); let e
  e = fixture({ read: async (id, _signal, n) => n === 1 ? held.promise : e.api.decodeAccountAssignment([row(id, NEXT)], id) })
  const first = e.controller.start(); e.controller.dispose(); e.controller.start()
  await until(() => e.controller.getSnapshot().stage === 'ready')
  held.resolve(e.api.decodeAccountAssignment([row(ID, AGENT)], ID)); await first
  assert.equal(e.controller.getSnapshot().current.realtorId, NEXT); assert.equal(e.updates.length, 1)
})

test('English and Spanish expose every readback state without claiming notification delivery', () => {
  const en = JSON.parse(fs.readFileSync(path.join(src, 'locale/en/admin.json'), 'utf8')).assignment_refresh
  const es = JSON.parse(fs.readFileSync(path.join(src, 'locale/es/admin.json'), 'utf8')).assignment_refresh
  assert.deepEqual(Object.keys(en).sort(), Object.keys(es).sort())
  for (const copy of [en, es]) for (const value of Object.values(copy)) assert.ok(value.length > 0 && !/email|sent|delivered|enviado/i.test(value))
})
