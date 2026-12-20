// New focused source definitions; no live network or provider. Run in an isolated reviewed lane.
const test = require('node:test'), assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm'), ts = require('typescript'), crypto = require('node:crypto')
function load(name) {
  const filename = path.join(__dirname, '../apps/landing/src/lib', name + '.ts')
  const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS } }).outputText
  const module = { exports: {} }
  vm.runInNewContext(output, { module, exports: module.exports, require, Date, Set, Map, JSON, TextEncoder, Uint8Array, window: { crypto: crypto.webcrypto } }, { filename })
  return module.exports
}
const clone = value => JSON.parse(JSON.stringify(value))
const interests = load('signupInterests'), lib = load('viewingRequest')
const LISTING = '10000000-0000-4000-8000-000000000001', ACTOR = '20000000-0000-4000-8000-000000000002'
const ID = '30000000-0000-4000-8000-000000000003', RECEIPT = '40000000-0000-4000-8000-000000000004'
const body = extra => ({ listing_id: LISTING, contact_source: 'guest', name: 'Guest Name', email: 'guest@example.test', note: 'Private viewing note', tracking: { contact_consent: true }, ...extra })
const receipt = () => ({ id: RECEIPT, status: 'new', viewing_request_registered: true })
class Store { map = new Map(); getItem(k) { return this.map.get(k) ?? null }; setItem(k, v) { this.map.set(k, v) }; removeItem(k) { this.map.delete(k) } }
const hash = async value => crypto.createHash('sha256').update(value).digest('hex')
function fixture(wire = async () => receipt(), store = new Store(), scope = 'guest') {
  const calls = []
  return { store, calls, attempt: new lib.ViewingRequestAttempt(scope, LISTING, () => store, async (...args) => { calls.push(args); return wire(...args) }, hash, () => ID) }
}
test('signup offers eight concrete multiple interests and canonicalizes selection without adding an Admin role', () => {
  assert.equal(interests.signupInterests.length, 8)
  assert.deepEqual(clone(interests.selectedSignupInterests(['professional', 'buyer', 'investor'])), ['buyer', 'investor', 'professional'])
  assert.equal(interests.signupInterests.includes('admin'), false)
  for (const v of [[], ['buyer', 'buyer'], ['admin'], ['unknown']]) assert.throws(() => interests.selectedSignupInterests(v))
})
test('duplicate same-page clicks share one transport and the durable receipt prevents repeats', async () => {
  let resolve; const gate = new Promise(r => { resolve = r }), e = fixture(async () => { await gate; return receipt() })
  const one = e.attempt.submit(body()), two = e.attempt.submit(body())
  await new Promise(r => setImmediate(r)); assert.equal(e.calls.length, 1)
  resolve(); await Promise.all([one, two]); await e.attempt.submit(body()); assert.equal(e.calls.length, 1)
})
test('reload after an uncertain result reuses original request UUID and stores no contact or note', async () => {
  const e = fixture(async () => { throw new Error('Synthetic disconnect') })
  await assert.rejects(e.attempt.submit(body()))
  const record = [...e.store.map.values()].join('')
  for (const secret of ['Guest Name', 'guest@example.test', 'Private viewing note']) assert.equal(record.includes(secret), false)
  const restored = fixture(undefined, e.store)
  await restored.attempt.submit(body())
  assert.equal(restored.calls[0][0], ID); assert.equal(e.calls[0][0], ID)
  const again = fixture(undefined, e.store); await again.attempt.submit(body()); assert.equal(again.calls.length, 0)
})
test('pending business changes cannot silently allocate a new id or send a different request', async () => {
  const e = fixture(async () => { throw new Error('Synthetic disconnect') })
  await assert.rejects(e.attempt.submit(body()))
  const restored = fixture(undefined, e.store)
  await assert.rejects(restored.attempt.submit(body({ note: 'Changed note' })), error => error.code === 'locked')
  assert.equal(restored.calls.length, 0)
})
test('fresh tracking or language does not change same business id; original business fields still bind', async () => {
  const e = fixture(async () => { throw new Error('Synthetic disconnect') }); await assert.rejects(e.attempt.submit(body()))
  const restored = fixture(undefined, e.store)
  await restored.attempt.submit(body({ tracking: { contact_consent: true, locale: 'es', measurement_consent: 'denied' } }))
  assert.equal(restored.calls[0][0], ID)
})
test('storage refusal and corrupt continuity fail before any POST instead of forgetting an unknown outcome', async () => {
  const broken = { getItem() { throw new Error() }, setItem() { throw new Error() }, removeItem() {} }
  const e = fixture(undefined, broken); await assert.rejects(e.attempt.submit(body()), error => error.code === 'unavailable'); assert.equal(e.calls.length, 0)
  const f = fixture(); f.store.setItem(f.attempt.key, '{corrupt')
  await assert.rejects(f.attempt.submit(body()), error => error.code === 'unavailable'); assert.equal(f.calls.length, 0)
})
test('profile scope never accepts caller-supplied contacts and is isolated from guest and other accounts', async () => {
  const store = new Store(), e = fixture(undefined, store, 'profile:' + ACTOR)
  await assert.rejects(e.attempt.submit(body({ contact_source: 'profile', profile_user_id: ACTOR })), error => error.code === 'invalid')
  await assert.rejects(e.attempt.submit({ listing_id: LISTING, contact_source: 'profile', tracking: { contact_consent: true } }), error => error.code === 'access')
  await assert.rejects(e.attempt.submit({ listing_id: LISTING, contact_source: 'profile', profile_user_id: '20000000-0000-4000-8000-000000000003', tracking: { contact_consent: true } }), error => error.code === 'access')
  assert.equal(e.calls.length, 0); assert.equal(store.map.size, 0)
  await e.attempt.submit({ listing_id: LISTING, contact_source: 'profile', profile_user_id: ACTOR, tracking: { contact_consent: true } })
  assert.notEqual(e.attempt.key, fixture(undefined, store).attempt.key)
  assert.equal(store.map.size, 1)
})
test('unverified or malformed success retains the same id for recovery', async () => {
  const e = fixture(async () => ({ id: RECEIPT, status: 'new' }))
  await assert.rejects(e.attempt.submit(body()), error => error.code === 'unknown')
  const restored = fixture(undefined, e.store); await restored.attempt.submit(body()); assert.equal(restored.calls[0][0], ID)
})
test('only explicit pre-storage schema rejection clears an invalid draft continuity record', async () => {
  const e = fixture(async () => { throw new lib.ViewingRequestError('invalid', true) })
  await assert.rejects(e.attempt.submit(body())); assert.equal(e.attempt.saved(), null)
  const unknown = fixture(async () => { throw new lib.ViewingRequestError('unknown') })
  await assert.rejects(unknown.attempt.submit(body())); assert.ok(unknown.attempt.saved())
})
test('preferred time is optional, explicitly Dominican and rejects impossible calendar dates', () => {
  assert.equal(lib.preferredViewingTime(''), undefined)
  assert.equal(lib.preferredViewingTime('2027-01-12T10:30'), '2027-01-12T10:30:00-04:00')
  for (const value of ['2027-02-31T10:30', 'tomorrow', '2027-01-12T10:30Z']) assert.throws(() => lib.preferredViewingTime(value))
})
