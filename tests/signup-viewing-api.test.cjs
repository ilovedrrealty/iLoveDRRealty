// Actual API adapters with a bounded in-memory transport; no accounts, leads or providers.
const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm')
const ts = require('typescript')
const root = path.resolve(__dirname, '../apps/landing/src')
const plain = value => JSON.parse(JSON.stringify(value))
const listing = '10000000-0000-4000-8000-000000000001'
const actor = '20000000-0000-4000-8000-000000000002'
const submission = '30000000-0000-4000-8000-000000000003'
const receipt = { id: '40000000-0000-4000-8000-000000000004', status: 'new', viewing_request_registered: true }
function fixture() {
  let reply = receipt, error = null
  const calls = [], measurements = [], cache = new Map()
  const transport = Object.fromEntries(['get', 'post'].map(method => [method, async (...args) => {
    calls.push({ method, args: plain(args) }); if (error) throw error; return { data: reply, headers: { 'cache-control': 'no-store' } }
  }]))
  function load(relative) {
    if (cache.has(relative)) return cache.get(relative)
    const file = path.join(root, relative), module = { exports: {} }
    const output = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, reportDiagnostics: true, compilerOptions: {
      target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true,
    } })
    assert.deepEqual((output.diagnostics ?? []).filter(item => item.category === ts.DiagnosticCategory.Error), [])
    vm.runInNewContext(output.outputText, { module, exports: module.exports, URL, URLSearchParams, Date, TextEncoder, Uint8Array,
      require(name) {
        if (name === './axios') return transport
        if (name === 'axios') return { isAxiosError: value => value?.isAxiosError === true }
        if (name === '../lib/viewingRequest') return load('lib/viewingRequest.ts')
        if (name === '../lib/gtag') return { trackFormConversion: value => measurements.push(plain(value)) }
        throw Error('Unexpected import ' + name)
      },
    }, { filename: file })
    cache.set(relative, module.exports); return module.exports
  }
  return { calls, measurements, load, reply: value => { reply = value; error = null }, fail: (status, data = {}) => { error = { isAxiosError: true, response: { status, data } } } }
}
test('registration carries canonical multiple interests and the complete Argentina number without a role grant', async () => {
  const f = fixture(), api = f.load('api/auth.ts')
  const body = { display_name: 'Synthetic Buyer', email: 'synthetic@example.invalid', password: 'Synthetic!Password9', phone: '+5491123456789', signup_interests: ['buyer', 'investor', 'professional'] }
  f.reply({ email: body.email, message: 'Verification code sent' })
  await api.register(body)
  assert.deepEqual(f.calls, [{ method: 'post', args: ['/auth/register', body] }])
  assert.equal(f.calls[0].args[1].phone, '+5491123456789'); assert.equal(Object.hasOwn(f.calls[0].args[1], 'role'), false)
})
test('profile viewing sends the property, bound current actor and consent without caller-supplied saved contacts or destinations', async () => {
  const f = fixture(), api = f.load('api/viewingRequests.ts')
  const body = { listing_id: listing, contact_source: 'profile', profile_user_id: actor, tracking: { form: 'property_inquiry', page_path: '/listing/' + listing + '/', locale: 'es', intent: 'general', contact_consent: true, measurement_consent: 'denied' } }
  assert.deepEqual(plain(await api.submitViewingRequest(submission, body)), receipt)
  assert.deepEqual(f.calls, [{ method: 'post', args: ['/leads/viewing-request', { ...body, submission_id: submission }] }])
  for (const key of ['name', 'email', 'phone', 'realtor_id', 'notify_email', 'role']) assert.equal(Object.hasOwn(f.calls[0].args[1], key), false)
  assert.equal(f.measurements.length, 1)
})
test('guest viewing preserves an international contact and optional request details in the canonical route', async () => {
  const f = fixture(), api = f.load('api/viewingRequests.ts')
  const body = { listing_id: listing, contact_source: 'guest', name: 'Synthetic Guest', phone: '+5491123456789', mode: 'virtual', preferred_at: '2027-01-12T10:30:00-04:00', note: 'Synthetic optional note', tracking: { contact_consent: true } }
  await api.submitViewingRequest(submission, body)
  assert.deepEqual(f.calls[0], { method: 'post', args: ['/leads/viewing-request', { ...body, submission_id: submission }] })
  assert.equal(f.calls.length, 1)
})
test('only an explicit safe pre-write rejection unlocks editing; other failures retain the uncertain attempt', async () => {
  const f = fixture(), api = f.load('api/viewingRequests.ts'), body = { listing_id: listing, contact_source: 'profile', profile_user_id: actor, tracking: {} }
  for (const [status, data, code, safe] of [[422, { safe_to_edit: true }, 'invalid', true], [422, {}, 'unknown', false], [409, {}, 'locked', false], [401, {}, 'access', false], [403, {}, 'access', false], [503, {}, 'unknown', false]]) {
    f.fail(status, data)
    await assert.rejects(api.submitViewingRequest(submission, body), error => error.code === code && error.safeToEdit === safe)
  }
  assert.equal(f.measurements.length, 0)
})
test('viewing identity distinguishes guests, unavailable sign-in and malformed identities without exposing profile contact data', async () => {
  const f = fixture(), api = f.load('api/viewingRequests.ts')
  f.reply({ id: actor, display_name: 'Synthetic Account', email: 'private@example.invalid', phone: '+5491123456789' })
  assert.deepEqual(plain(await api.viewingIdentity()), { id: actor })
  assert.deepEqual(f.calls[0], { method: 'get', args: ['/auth/me', { headers: { 'Cache-Control': 'no-cache' } }] })
  f.fail(401); assert.equal(await api.viewingIdentity(), null)
  f.fail(403); await assert.rejects(api.viewingIdentity(), error => error.code === 'access')
  f.fail(503); await assert.rejects(api.viewingIdentity(), error => error.code === 'unavailable')
  f.reply({ id: 'not-an-account' }); await assert.rejects(api.viewingIdentity(), error => error.code === 'access')
})

test('the actual Signup handler retains multiple interests and coalesces clicks before async validation settles', async () => {
  const React = require('react'), copy = require('../apps/landing/src/locales/en/auth.json')
  const slots = [], calls = [], timers = []; let cursor = 0, release
  const gate = new Promise(resolve => { release = resolve })
  const hooks = { ...React, useEffect() {}, useMemo: create => create(),
    useState(initial) { const index = cursor++; if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial; return [slots[index], value => { slots[index] = typeof value === 'function' ? value(slots[index]) : value }] },
    useRef(initial) { const index = cursor++; if (!(index in slots)) slots[index] = { current: initial }; return slots[index] },
  }
  const Phone = () => null
  const f = fixture(), imports = {
    react: hooks, 'react/jsx-runtime': require('react/jsx-runtime'),
    '../hooks/useNav': { useNav: () => () => {} }, 'next/navigation': { useRouter: () => ({ push() { assert.fail('Redirect timer is not executed') } }) },
    'react-international-phone': { PhoneInput: Phone }, 'react-international-phone/style.css': {},
    'libphonenumber-js': require('libphonenumber-js'), yup: require('yup'),
    'react-hot-toast': { success() {}, error() {} },
    '../api/auth': { register: async body => { calls.push(plain(body)); await gate; return { email: body.email, message: 'Verification code sent' } } },
    '../components/GoogleAuthSection': () => null,
    'react-i18next': { useTranslation: () => ({ t: key => key.split('.').reduce((value, part) => value?.[part], copy) ?? key }) },
    '../hooks/usePlatformStats': { usePlatformStats: () => null },
    '../lib/professionalJoin': { professionalAuthParams: () => ({}), rememberProfessionalJoin: () => false, rememberProfessionalDirectory: () => false },
    '../lib/signupInterests': f.load('lib/signupInterests.ts'),
  }
  const module = { exports: {} }, source = fs.readFileSync(path.join(root, 'views/Signup.tsx'), 'utf8')
  vm.runInNewContext(ts.transpileModule(source, { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText,
    { module, exports: module.exports, URLSearchParams, setTimeout: callback => { timers.push(callback) }, require: name => { assert.ok(Object.hasOwn(imports, name), name); return imports[name] } })
  const Signup = module.exports.default, render = () => { cursor = 0; return Signup() }
  const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : React.isValidElement(value) ? [value, ...nodes(value.props.children)] : []
  let tree = render()
  for (const [id, value] of [['signup-name', 'Synthetic Buyer'], ['signup-email', 'synthetic@example.invalid'], ['signup-password', 'Synthetic!Password9'], ['signup-confirm', 'Synthetic!Password9']]) nodes(tree).find(item => item.props.id === id).props.onChange({ target: { value } })
  nodes(tree).find(item => item.type === Phone).props.onChange('+5491123456789')
  for (const interest of ['buyer', 'professional']) {
    const label = nodes(tree).find(item => item.type === 'label' && React.Children.toArray(item.props.children).includes(copy.signup.types.options[interest]))
    nodes(label).find(item => item.type === 'input').props.onChange({ target: { checked: true } })
  }
  nodes(tree).filter(item => item.type === 'input' && item.props.type === 'checkbox').at(-1).props.onChange({ target: { checked: true } })
  tree = render()
  const submit = nodes(tree).find(item => item.type === 'button' && item.props.children === copy.signup.form.submit)
  const one = submit.props.onClick(), two = submit.props.onClick()
  for (let tick = 0; tick < 12 && calls.length === 0; tick++) await new Promise(resolve => setImmediate(resolve))
  assert.equal(calls.length, 1)
  assert.equal(calls[0].phone, '+5491123456789'); assert.deepEqual(calls[0].signup_interests, ['buyer', 'professional'])
  assert.equal(Object.hasOwn(calls[0], 'role'), false)
  assert.equal(nodes(render()).find(item => item.type === 'button' && item.props.children === copy.signup.form.submitting).props.disabled, true)
  release(); await Promise.all([one, two])
  assert.equal(calls.length, 1); assert.equal(timers.length, 1)
})

test('actual viewing component blocks a changed or expired actor until explicit refresh, preserving the old scoped attempt', async () => {
  const React = require('react'), crypto = require('node:crypto')
  const copy = require('../apps/landing/src/locales/en/viewing_request.json')
  const nextActor = '20000000-0000-4000-8000-000000000099'
  const lib = fixture().load('lib/viewingRequest.ts')
  const digest = value => crypto.createHash('sha256').update(value).digest('hex')
  const oldKey = 'ildr:viewing-request:v1:profile:' + actor + ':' + listing
  const newKey = 'ildr:viewing-request:v1:profile:' + nextActor + ':' + listing
  const pending = JSON.stringify({ version: 1, request_id: submission,
    digest: digest(lib.viewingBusiness({ listing_id: listing, contact_source: 'profile', profile_user_id: actor, tracking: {} })), receipt: null })
  for (const transition of ['changed', 'expired']) {
    const slots = [], effects = [], requests = [], values = new Map([[oldKey, pending]]), listeners = new Map()
    let cursor = 0, dirty = true, tree, identity = { id: actor }, identityReads = 0
    const storage = { getItem: key => values.get(key) ?? null, setItem: (key, value) => values.set(key, value), removeItem: key => values.delete(key) }
    const same = (before, after) => before && after && before.length === after.length && before.every((value, index) => Object.is(value, after[index]))
    const hooks = { ...React,
      useState(initial) {
        const index = cursor++; if (!(index in slots)) slots[index] = { value: typeof initial === 'function' ? initial() : initial }
        return [slots[index].value, value => { const next = typeof value === 'function' ? value(slots[index].value) : value; if (!Object.is(slots[index].value, next)) { slots[index].value = next; dirty = true } }]
      },
      useRef(initial) { const index = cursor++; if (!(index in slots)) slots[index] = { current: initial }; return slots[index] },
      useId() { const index = cursor++; return ':synthetic-viewing-' + index + ':' },
      useMemo(create, dependencies) { const index = cursor++; if (!(index in slots) || !same(slots[index].dependencies, dependencies)) slots[index] = { dependencies, value: create() }; return slots[index].value },
      useEffect(create, dependencies) {
        const index = cursor++
        if (!(index in slots) || !same(slots[index].dependencies, dependencies)) {
          const prior = slots[index]; slots[index] = { dependencies, cleanup: prior?.cleanup }
          effects.push(() => { prior?.cleanup?.(); slots[index].cleanup = create() })
        }
      },
    }
    const browser = { sessionStorage: storage, crypto: { randomUUID: () => crypto.randomUUID() },
      addEventListener: (name, callback) => listeners.set(name, callback),
      removeEventListener: (name, callback) => { if (listeners.get(name) === callback) listeners.delete(name) },
    }
    const imports = {
      react: hooks, 'react/jsx-runtime': require('react/jsx-runtime'),
      'react-i18next': { useTranslation: () => ({ t: key => { const value = key.split('.').reduce((value, part) => value?.[part], copy); assert.equal(typeof value, 'string', key); return value }, i18n: { resolvedLanguage: 'en' } }) },
      'react-international-phone': { PhoneInput: () => null }, 'libphonenumber-js': require('libphonenumber-js'),
      '../api/viewingRequests': { viewingIdentity: async () => { identityReads++; return identity }, submitViewingRequest: async (id, payload) => { requests.push({ id, payload: plain(payload) }); return receipt } },
      '../api/inquiries': { inquiryTracking: () => ({ form: 'property_inquiry', locale: 'en', intent: 'general', contact_consent: true, measurement_consent: 'denied' }), preparePropertyInquiry: () => assert.fail('Profile flow must not copy guest contacts') },
      '../lib/viewingRequest': { ...lib, viewingDigest: async value => digest(value) },
    }
    const module = { exports: {} }, file = path.join(root, 'components/ViewingRequest.tsx')
    const output = ts.transpileModule(fs.readFileSync(file, 'utf8'), { fileName: file, compilerOptions: {
      target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true,
    } }).outputText
    vm.runInNewContext(output, { module, exports: module.exports, window: browser,
      require: name => { assert.ok(Object.hasOwn(imports, name), name); return imports[name] },
    }, { filename: file })
    const Component = module.exports.default
    const nodes = value => Array.isArray(value) ? value.flatMap(nodes) : React.isValidElement(value) ? [value, ...nodes(value.props.children)] : []
    const findButton = text => nodes(tree).find(item => item.type === 'button' && item.props.children === text)
    async function flush() {
      for (let tick = 0; tick < 40; tick++) {
        if (dirty) { dirty = false; cursor = 0; tree = Component({ listingId: listing, title: 'Synthetic listing', itineraryUrl: null }) }
        while (effects.length) effects.shift()()
        await new Promise(resolve => setImmediate(resolve))
        if (!dirty && effects.length === 0) return
      }
      assert.fail('Viewing component did not settle within its bounded synthetic render loop')
    }
    try {
      await flush()
      assert.equal(findButton(copy.profile_send).props.disabled, false)
      assert.equal(values.get(oldKey), pending)
      identity = transition === 'changed' ? { id: nextActor } : null
      findButton(copy.profile_send).props.onClick(); await flush()
      assert.equal(requests.length, 0, transition + ' preflight must not POST')
      assert.equal(findButton(copy.profile_send).props.disabled, true, 'Retired profile action stays disabled')
      assert.ok(findButton(copy.refresh), 'Existing sign-in refresh action must be available')
      assert.ok(nodes(tree).some(item => item.props.role === 'status' && item.props.children === copy.states.access))
      assert.equal(values.get(oldKey), pending, 'The original opaque uncertain request remains intact')
      identity = { id: nextActor }
      findButton(copy.refresh).props.onClick(); await flush()
      assert.equal(requests.length, 0, 'Refreshing identity never sends a request')
      assert.equal(findButton(copy.profile_send).props.disabled, false)
      assert.equal(findButton(copy.refresh), undefined)
      assert.ok(!nodes(tree).some(item => item.props.role === 'status' && item.props.children === copy.states.access))
      assert.equal(values.has(newKey), false)
      findButton(copy.profile_send).props.onClick(); await flush()
      assert.equal(requests.length, 1)
      assert.equal(requests[0].payload.profile_user_id, nextActor)
      assert.equal(requests[0].payload.contact_source, 'profile')
      for (const key of ['name', 'email', 'phone']) assert.equal(Object.hasOwn(requests[0].payload, key), false)
      assert.notEqual(requests[0].id, submission)
      assert.equal(values.get(oldKey), pending)
      assert.equal(JSON.parse(values.get(newKey)).receipt.viewing_request_registered, true)
      assert.ok(identityReads >= 4)
    } finally {
      for (const slot of slots) slot?.cleanup?.()
      assert.equal(listeners.size, 0)
    }
  }
})
