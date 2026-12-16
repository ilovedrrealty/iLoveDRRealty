const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const ts = require('typescript')
const file = path.resolve(__dirname, '../apps/dashboard/src/lib/projectCreationContinuity.ts')
const compiled = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, reportDiagnostics: true,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } })
assert.equal(compiled.diagnostics?.filter(item => item.category === ts.DiagnosticCategory.Error).length ?? 0, 0)
const moduleValue = { exports: {} }
vm.runInNewContext(compiled.outputText, { module: moduleValue, exports: moduleValue.exports,
  require() { assert.fail('Continuity helper must not load an API or other runtime dependency') } })
const { projectCreationContinuity, PROJECT_BODY_LIFETIME_MS } = moduleValue.exports
const id = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const KEY = 'ildr:project-create:v1', ACTOR = id(1), SCOPE = 'owner:true:all'
const input = () => ({ listing_id: id(2), submission_id: id(3), title: 'Synthetic repair', summary: 'Only a minimal synthetic request', property_class: 'house_villa', service_category_ids: ['air_conditioning'] })
const clone = value => JSON.parse(JSON.stringify(value))
function harness() {
  const values = new Map(); let clock = 1000000
  const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }
  return { values, storage, store: projectCreationContinuity(() => storage, () => clock), advance: ms => { clock += ms } }
}

test('project create stores only the explicit minimal body and stable actor/source reference, then clears only a confirmed match', () => {
  const h = harness(), body = input()
  assert.equal(h.store.read(ACTOR, SCOPE), null)
  assert.deepEqual(clone(h.store.claim(ACTOR, SCOPE, body).body), body)
  assert.deepEqual(clone(projectCreationContinuity(() => h.storage, () => 1000000).read(ACTOR, SCOPE).body), body)
  assert.throws(() => h.store.claim(ACTOR, SCOPE, { ...body, submission_id: id(4) }), /project-recovery-unavailable/)
  assert.throws(() => h.store.clear(ACTOR, id(4)), /project-recovery-unavailable/)
  assert.equal(h.store.read(ACTOR, SCOPE).submission_id, id(3))
  h.store.clear(ACTOR, id(3)); assert.equal(h.store.read(ACTOR, SCOPE), null)
  assert.ok(!h.values.get(KEY).includes(body.title))
})

test('actor, role/source context and logout retirement remove private text while preserving unresolved sentinels', () => {
  for (const change of ['actor', 'scope', 'logout']) {
    const h = harness(); h.store.claim(ACTOR, SCOPE, input())
    if (change === 'actor') assert.equal(h.store.read(id(9), SCOPE), null)
    else if (change === 'scope') h.store.read(ACTOR, 'owner:false:' + id(8))
    else h.store.retireBodies()
    assert.ok(!h.values.get(KEY).includes('Synthetic repair'))
    const old = h.store.read(ACTOR, SCOPE)
    assert.equal(old.body, null); assert.equal(old.submission_id, id(3))
    assert.throws(() => h.store.claim(ACTOR, SCOPE, { ...input(), submission_id: id(4) }), /project-recovery-unavailable/)
  }
})

test('expired and invalid bodies never release or rotate an uncertain submission reference', () => {
  for (const invalid of [false, true]) {
    const h = harness(); h.store.claim(ACTOR, SCOPE, input())
    if (invalid) { const raw = JSON.parse(h.values.get(KEY)); raw.records[0].body.title = 42; h.values.set(KEY, JSON.stringify(raw)) }
    else h.advance(PROJECT_BODY_LIFETIME_MS)
    const recovered = h.store.read(ACTOR, SCOPE)
    assert.equal(recovered.body, null); assert.equal(recovered.submission_id, id(3)); assert.equal(recovered.source_id, id(2))
    assert.ok(!h.values.get(KEY).includes('Synthetic repair'))
    assert.throws(() => h.store.claim(ACTOR, SCOPE, { ...input(), submission_id: id(4) }), /project-recovery-unavailable/)
  }
})

test('corrupt, oversized, blocked and unverifiable storage fail closed instead of silently starting a new request', () => {
  for (const raw of ['{broken', 'x'.repeat(32769), JSON.stringify({ version: 2, active_scope: '', records: [] }), JSON.stringify({ version: 1, active_scope: '', records: [{ actor: ACTOR }] })]) {
    const h = harness(); h.values.set(KEY, raw)
    assert.throws(() => h.store.read(ACTOR, SCOPE), /project-recovery-unavailable/)
    assert.throws(() => h.store.claim(ACTOR, SCOPE, input()), /project-recovery-unavailable/)
    assert.equal(h.values.get(KEY), raw)
  }
  for (const storage of [{ getItem() { throw Error('blocked') } }, { getItem() { return null }, setItem() { throw Error('quota') } }, { getItem() { return null }, setItem() {} }]) {
    assert.throws(() => projectCreationContinuity(() => storage).claim(ACTOR, SCOPE, input()), /project-recovery-unavailable/)
  }
})

test('bounded actor ledger and exact body keys cannot retain unrelated fields, foreign source ids or unlimited requests', () => {
  for (const bad of [{ ...input(), notes: 'not a create field' }, { ...input(), property_id: id(7) }, { ...input(), service_category_ids: ['a', 'a'] }, { ...input(), summary: 'x'.repeat(4001) }]) {
    const h = harness(); assert.throws(() => h.store.claim(ACTOR, SCOPE, bad), /project-recovery-unavailable/)
    assert.equal(JSON.parse(h.values.get(KEY)).records.length, 0)
  }
  const h = harness()
  for (let n = 1; n <= 8; n++) h.store.claim(id(n), SCOPE, { ...input(), submission_id: id(100 + n) })
  assert.throws(() => h.store.claim(id(9), SCOPE, { ...input(), submission_id: id(109) }), /project-recovery-unavailable/)
  const saved = JSON.parse(h.values.get(KEY))
  assert.equal(saved.records.length, 8); assert.ok(saved.records.filter(record => record.body).length <= 1)
})
