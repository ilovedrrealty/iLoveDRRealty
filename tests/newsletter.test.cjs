const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { test } = require('node:test')
const React = require('react')
const ts = require('typescript')
const { renderToStaticMarkup } = require('react-dom/server')
const { createHash } = require('node:crypto')

const root = path.resolve(__dirname, '../apps/landing/src')
const plain = value => JSON.parse(JSON.stringify(value))
const token = '00112233-4455-4677-8899-aabbccddeeff.' + 'a'.repeat(64)
const locales = Object.fromEntries(['en', 'es'].map(language => [language,
  JSON.parse(fs.readFileSync(path.join(root, 'locales', language, 'blog.json'), 'utf8'))]))
const compiled = new Map()

function load(file, imports = {}, globals = {}) {
  const filename = path.join(root, file)
  if (!compiled.has(filename)) {
    const output = ts.transpileModule(fs.readFileSync(filename, 'utf8'), { compilerOptions: {
      target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX,
    }, fileName: filename, reportDiagnostics: true })
    assert.deepEqual(output.diagnostics, [])
    compiled.set(filename, output.outputText)
  }
  const module = { exports: {} }
  vm.runInNewContext(compiled.get(filename), {
    module, exports: module.exports,
    process: { env: { NEXT_PUBLIC_API_URL: 'https://api.example.test/', NEXT_PUBLIC_NEWSLETTER_ENABLED: 'true' } },
    require: name => {
      if (name === 'react/jsx-runtime') return require(name)
      assert.ok(Object.hasOwn(imports, name), 'unexpected import ' + name)
      return imports[name]
    },
    ...globals,
  }, { filename, timeout: 3000 })
  return module.exports
}

function fixedT(language) {
  return key => {
    const value = key.split('.').reduce((object, field) => object?.[field], locales[language])
    assert.equal(typeof value, 'string', language + ' missing ' + key)
    return value
  }
}

function treeNodes(node) {
  if (Array.isArray(node)) return node.flatMap(treeNodes)
  return React.isValidElement(node) ? [node, ...treeNodes(node.props.children)] : []
}

function interactive(file, api, browser = {}, language = 'en', overrides = {}) {
  const state = []
  let index = 0
  let effect
  let cleanup
  const hooks = {
    useId: () => 'newsletter-test-' + index++,
    useState: initial => {
      const key = index++
      if (!(key in state)) state[key] = initial
      return [state[key], value => { state[key] = value }]
    },
    useRef: initial => {
      const key = index++
      if (!(key in state)) state[key] = { current: initial }
      return state[key]
    },
    useEffect: callback => { effect = callback },
  }
  const Component = load(file, {
    react: hooks,
    'react-i18next': { useTranslation: () => {
      const active = typeof language === 'string' ? language : language.value
      return { t: key => Object.hasOwn(overrides, key) ? overrides[key] : fixedT(active)(key), i18n: { language: active, changeLanguage: () => {} } }
    } },
    '../components/I18nProvider': { useLandingLanguage: () => async next => { if (typeof language !== 'string') language.value = next } },
    '../api/newsletter': { ...load('api/newsletter.ts'), ...api },
  }, { window: browser }).default
  return {
    render() { index = 0; return Component() },
    effect() { cleanup = effect() },
    cleanup() { cleanup?.(); cleanup = undefined },
  }
}

function actionBrowser(fragment) {
  const listeners = new Set()
  const browser = {
    location: { hash: fragment, search: '?source=mail', pathname: '/newsletter/' },
    history: { state: null, replaceState: (_state, _title, location) => {
      assert.equal(location, '/newsletter/')
      browser.location.hash = ''
      browser.location.search = ''
    } },
    addEventListener(name, listener) { assert.equal(name, 'hashchange'); listeners.add(listener) },
    removeEventListener(name, listener) { assert.equal(name, 'hashchange'); listeners.delete(listener) },
    navigate(fragment) {
      browser.location.hash = fragment
      for (const listener of listeners) listener()
    },
    listenerCount() { return listeners.size },
  }
  return browser
}

const flush = () => new Promise(resolve => setImmediate(resolve))

test('subscribe and explicit actions send only their exact private JSON contract', async () => {
  const calls = []
  const api = load('api/newsletter.ts', {}, { fetch: async (url, options) => {
    calls.push([url, options])
    const action = url.split('/').at(-1)
    return { status: action === 'subscribe' ? 202 : 200,
      json: async () => ({ status: { subscribe: 'accepted', confirm: 'subscribed', unsubscribe: 'unsubscribed' }[action] }) }
  } })
  await api.subscribeToNewsletter(' person@example.com ', 'es')
  await api.applyNewsletterAction('confirm', token)
  await api.applyNewsletterAction('unsubscribe', token)
  assert.equal(calls.length, 3)
  assert.deepEqual(calls.map(([url]) => url), [
    'https://api.example.test/newsletter/subscribe',
    'https://api.example.test/newsletter/confirm',
    'https://api.example.test/newsletter/unsubscribe',
  ])
  for (const [url, options] of calls) {
    assert.ok(!url.includes(token) && !url.includes('person'))
    const fields = plain(options)
    delete fields.body
    assert.deepEqual(fields, { method: 'POST', headers: { 'Content-Type': 'application/json' },
      credentials: 'omit', referrerPolicy: 'no-referrer', redirect: 'error', cache: 'no-store' })
  }
  assert.deepEqual(calls.map(([, options]) => JSON.parse(options.body)), [
    { email: 'person@example.com', consent: true, language: 'es', consent_version: 'property_updates_weekly_v1' }, { token }, { token },
  ])
})

test('responses are validated and failures cannot become subscription success', async () => {
  for (const [status, body, code] of [
    [400, null, 'invalid'], [422, null, 'invalid'], [429, null, 'rate_limited'],
    [503, null, 'unavailable'], [200, { status: 'accepted' }, 'unavailable'],
    [202, { status: 'subscribed' }, 'unavailable'],
    [202, { status: 'accepted', email: 'private@example.com' }, 'unavailable'],
  ]) {
    const api = load('api/newsletter.ts', {}, { fetch: async () => ({ status, json: async () => body }) })
    await assert.rejects(api.subscribeToNewsletter('person@example.com', 'en'), error => error.code === code)
  }
  const api = load('api/newsletter.ts', {}, { fetch: async () => { throw new Error('private transport error') } })
  await assert.rejects(api.applyNewsletterAction('confirm', token), error => error.code === 'unavailable')
})

test('intake defaults OFF for every nonliteral flag, sends no request, and leaves existing stop actions available', async () => {
  for (const flag of [undefined, '', 'false', 'TRUE', '1']) {
    const calls = []
    const api = load('api/newsletter.ts', {}, {
      process: { env: { NEXT_PUBLIC_API_URL: 'https://api.example.test', NEXT_PUBLIC_NEWSLETTER_ENABLED: flag } },
      fetch: async (...args) => { calls.push(args); return { status: 200, json: async () => ({ status: 'unsubscribed' }) } },
    })
    assert.equal(api.NEWSLETTER_ENABLED, false)
    await assert.rejects(api.subscribeToNewsletter('private@example.invalid', 'en'), error => error.code === 'unavailable')
    assert.equal(calls.length, 0)
    await api.applyNewsletterAction('unsubscribe', token)
    assert.equal(calls.length, 1)
    assert.equal(calls[0][0], 'https://api.example.test/newsletter/unsubscribe')
  }
  for (const language of ['en', 'es']) {
    const Signup = load('components/NewsletterSignup.tsx', {
      react: React,
      'react-i18next': { useTranslation: () => ({ t: fixedT(language), i18n: { language } }) },
      '../api/newsletter': { ...load('api/newsletter.ts'), NEWSLETTER_ENABLED: false, subscribeToNewsletter: () => assert.fail('OFF form dispatched') },
    }).default
    const html = renderToStaticMarkup(React.createElement(Signup))
    assert.doesNotMatch(html, /<form|<input|type="submit"/)
    assert.match(html, /href="\/contact\/"/)
    assert.ok(html.includes(locales[language].newsletter.unavailable))
  }
})

test('the versioned weekly consent is exact in both languages and is never preselected', () => {
  const canonical = {
    en: 'I agree to receive DR property updates and practical guides by email from I Love DR Realty, at most once a week. I can unsubscribe at any time.',
    es: 'Acepto recibir por correo novedades inmobiliarias de la República Dominicana y guías prácticas de I Love DR Realty, como máximo una vez por semana. Puedo cancelar mi suscripción en cualquier momento.',
  }
  const api = load('api/newsletter.ts')
  assert.equal(api.NEWSLETTER_CONSENT_VERSION, 'property_updates_weekly_v1')
  assert.equal(Object.isFrozen(api.NEWSLETTER_CONSENT_TEXT), true)
  assert.equal(Object.isFrozen(api.NEWSLETTER_RECORDED_TEXT), true)
  const hashes = { en: '4bcab133f682f711095e919f24ee36a2c1d1951a74b5d81731959f2f0fc0c566', es: 'ab9f6be65e613856dafe6c2728aee0b20ad7639331cd377b482621f804f56e2b' }
  for (const language of ['en', 'es']) {
    assert.equal(locales[language].newsletter.consent, canonical[language])
    assert.equal(api.NEWSLETTER_CONSENT_TEXT[language], canonical[language])
    assert.equal(createHash('sha256').update(locales[language].newsletter.consent, 'utf8').digest('hex'), hashes[language])
  }
})

test('only a bounded purpose-specific fragment can supply an action token', async () => {
  let calls = 0
  const api = load('api/newsletter.ts', {}, { fetch: async () => { calls++; throw new Error('unexpected fetch') } })
  assert.equal(token.length, 101)
  assert.deepEqual(plain(api.readNewsletterLink('#confirm=' + token)), { action: 'confirm', token })
  assert.deepEqual(plain(api.readNewsletterLink('#unsubscribe=' + token)), { action: 'unsubscribe', token })
  for (const link of ['', '#email=user@example.com', '?confirm=' + token, '#confirm=' + token + '&extra=1',
    '#confirm=short', '#confirm=' + 'a'.repeat(257), '#unsubscribe=' + token + '%20', '#confirm=' + token + '#other',
    '#confirm=' + token.toUpperCase(), '#confirm=synthetic_' + 'a'.repeat(34), '#confirm=' + token.replace('.', '_')]) {
    assert.equal(api.readNewsletterLink(link), null)
  }
  await assert.rejects(api.applyNewsletterAction('confirm', 'invalid'), error => error.code === 'invalid')
  assert.equal(calls, 0)
})

test('newsletter sign-up renders a required email and unchecked independent consent in each language', () => {
  for (const language of ['en', 'es']) {
    const Signup = load('components/NewsletterSignup.tsx', {
      react: React,
      'react-i18next': { useTranslation: () => ({ t: fixedT(language), i18n: { language } }) },
      '../api/newsletter': { ...load('api/newsletter.ts'), subscribeToNewsletter: () => {} },
    }).default
    const html = renderToStaticMarkup(React.createElement(Signup))
    assert.match(html, /<form/)
    assert.match(html, /type="email"[^>]*required=""/)
    assert.match(html, /type="checkbox"[^>]*required=""/)
    assert.ok(!/<input[^>]*type="checkbox"[^>]*checked/.test(html))
    assert.match(html, /<button[^>]*type="submit"[^>]*disabled=""/)
    assert.ok(html.includes(locales[language].newsletter.consent))
    assert.match(html, /href="\/privacy-policy\/"/)
    assert.match(html, /href="\/terms-of-service\/"/)
  }
})

test('sign-up needs deliberate consent and one in-flight request', async () => {
  let release
  const calls = []
  const api = {
    NewsletterRequestError: class extends Error {},
    subscribeToNewsletter: (...args) => { calls.push(args); return new Promise(resolve => { release = resolve }) },
  }
  const signup = interactive('components/NewsletterSignup.tsx', api)
  let nodes = treeNodes(signup.render())
  await nodes.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  assert.equal(calls.length, 0)
  nodes.find(node => node.type === 'input' && node.props.type === 'email').props.onChange({ target: { value: 'office@example.com' } })
  nodes.find(node => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } })
  nodes = treeNodes(signup.render())
  const first = nodes.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await nodes.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  assert.equal(calls.length, 1)
  assert.deepEqual(calls[0], ['office@example.com', 'en'])
  assert.equal(treeNodes(signup.render()).find(node => node.type === 'button').props.disabled, true)
  release()
  await first
  assert.ok(treeNodes(signup.render()).some(node => node.props.role === 'status'))
})

test('unknown results preserve the original body through stale handlers, language changes and explicit retry', async () => {
  const calls = [], language = { value: 'en' }
  let settle
  const { NewsletterRequestError } = load('api/newsletter.ts')
  const api = { NewsletterRequestError, subscribeToNewsletter: (...args) => {
    calls.push(args)
    return new Promise((resolve, reject) => { settle = { resolve, reject } })
  } }
  const signup = interactive('components/NewsletterSignup.tsx', api, {}, language)
  let nodes = treeNodes(signup.render())
  const originalEmail = nodes.find(node => node.type === 'input' && node.props.type === 'email')
  const originalConsent = nodes.find(node => node.type === 'input' && node.props.type === 'checkbox')
  originalEmail.props.onChange({ target: { value: 'original@example.invalid' } })
  originalConsent.props.onChange({ target: { checked: true } })
  nodes = treeNodes(signup.render())
  const first = nodes.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  originalEmail.props.onChange({ target: { value: 'changed@example.invalid' } })
  originalConsent.props.onChange({ target: { checked: false } })
  settle.reject(new NewsletterRequestError('unavailable'))
  await first
  language.value = 'es'
  nodes = treeNodes(signup.render())
  assert.equal(nodes.find(node => node.type === 'input' && node.props.type === 'email').props.value, 'original@example.invalid')
  assert.equal(nodes.find(node => node.type === 'input' && node.props.type === 'email').props.disabled, true)
  assert.equal(nodes.find(node => node.type === 'input' && node.props.type === 'checkbox').props.checked, true)
  assert.equal(nodes.find(node => node.type === 'input' && node.props.type === 'checkbox').props.disabled, true)
  const consentId = nodes.find(node => node.type === 'input' && node.props.type === 'checkbox').props.id
  const consentLabel = nodes.find(node => node.type === 'label' && node.props.htmlFor === consentId)
  assert.equal(consentLabel.props.lang, 'en')
  assert.equal(consentLabel.props.children, load('api/newsletter.ts').NEWSLETTER_CONSENT_TEXT.en)
  assert.ok(nodes.some(node => node.type === 'a' && node.props.href === '/contact/'))
  await flush()
  assert.equal(calls.length, 1, 'No automatic resend')
  const retry = nodes.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  await nodes.find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
  assert.deepEqual(calls, [['original@example.invalid', 'en'], ['original@example.invalid', 'en']])
  settle.resolve()
  await retry
  nodes = treeNodes(signup.render())
  assert.equal(nodes.find(node => node.type === 'input' && node.props.type === 'email').props.value, '')
  assert.equal(nodes.find(node => node.type === 'input' && node.props.type === 'checkbox').props.checked, false)
  const status = nodes.find(node => node.props.role === 'status')
  assert.ok(status)
  assert.ok(renderToStaticMarkup(status).includes(locales.es.newsletter.signup_status.accepted))
  assert.ok(!renderToStaticMarkup(status).includes(locales.es.newsletter.manage.subscribed))
})

test('definitive invalid or rate-limited requests release the local draft for correction', async () => {
  const { NewsletterRequestError } = load('api/newsletter.ts')
  for (const code of ['invalid', 'rate_limited']) {
    const calls = []
    const signup = interactive('components/NewsletterSignup.tsx', { NewsletterRequestError,
      subscribeToNewsletter: async (...args) => { calls.push(args); if (calls.length === 1) throw new NewsletterRequestError(code) },
    })
    let nodes = treeNodes(signup.render())
    nodes.find(node => node.type === 'input' && node.props.type === 'email').props.onChange({ target: { value: 'first@example.invalid' } })
    nodes.find(node => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } })
    await treeNodes(signup.render()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
    nodes = treeNodes(signup.render())
    assert.equal(nodes.find(node => node.type === 'input' && node.props.type === 'email').props.disabled, false)
    nodes.find(node => node.type === 'input' && node.props.type === 'email').props.onChange({ target: { value: 'corrected@example.invalid' } })
    await treeNodes(signup.render()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
    assert.deepEqual(calls, [['first@example.invalid', 'en'], ['corrected@example.invalid', 'en']])
  }
})

test('stale CMS copy cannot change the shown consent, confirmation purpose or recorded receipt', async () => {
  for (const language of ['en', 'es']) {
    const requests = []
    const api = load('api/newsletter.ts', {}, { fetch: async (url, options) => {
      requests.push({ url, body: JSON.parse(options.body) })
      return { status: 202, json: async () => ({ status: 'accepted' }) }
    } })
    const overrides = {
      'newsletter.consent': 'STALE_UNLIMITED_DIFFERENT_PURPOSE',
      'newsletter.manage.confirm_note': 'STALE_CONFIRM_A_DIFFERENT_PURPOSE',
      'newsletter.signup_status.accepted': 'STALE_ALREADY_SUBSCRIBED_AND_EMAIL_DELIVERED',
      'newsletter.email_label': 'Approved custom email label',
    }
    const signup = interactive('components/NewsletterSignup.tsx', api, {}, language, overrides)
    let nodes = treeNodes(signup.render())
    let html = renderToStaticMarkup(signup.render())
    assert.ok(html.includes('Approved custom email label'), 'Generic CMS copy stays editable')
    assert.ok(html.includes(api.NEWSLETTER_CONSENT_TEXT[language]))
    assert.ok(!html.includes('STALE_'))
    nodes.find(node => node.type === 'input' && node.props.type === 'email').props.onChange({ target: { value: 'synthetic@example.invalid' } })
    nodes.find(node => node.type === 'input' && node.props.type === 'checkbox').props.onChange({ target: { checked: true } })
    await treeNodes(signup.render()).find(node => node.type === 'form').props.onSubmit({ preventDefault() {} })
    assert.deepEqual(requests.map(request => request.body), [{ email: 'synthetic@example.invalid', language, consent: true, consent_version: 'property_updates_weekly_v1' }])
    nodes = treeNodes(signup.render())
    const receipt = nodes.find(node => node.props.role === 'status')
    html = renderToStaticMarkup(receipt)
    assert.ok(html.includes(api.NEWSLETTER_RECORDED_TEXT[language]))
    assert.ok(!html.includes('STALE_'))
    assert.ok(!html.includes(locales[language].newsletter.manage.subscribed))

    const browser = actionBrowser('#confirm=' + token)
    const preferences = interactive('views/NewsletterPreferences.tsx', api, browser, language, overrides)
    preferences.render(); preferences.effect()
    html = renderToStaticMarkup(preferences.render())
    assert.ok(html.includes(api.NEWSLETTER_CONSENT_TEXT[language]))
    assert.ok(!html.includes('STALE_'))
    assert.equal(requests.length, 1, 'Opening a confirmation link never posts')
    preferences.cleanup()
  }
})

test('action GET scrubs the token without submitting; only the human control posts once', async () => {
  for (const action of ['confirm', 'unsubscribe']) {
    const calls = []
    const api = load('api/newsletter.ts', {}, { fetch: () => { throw new Error('network forbidden') } })
    api.applyNewsletterAction = async (...args) => { calls.push(args) }
    const browser = actionBrowser('#' + action + '=' + token)
    const view = interactive('views/NewsletterPreferences.tsx', api, browser)
    view.render()
    view.effect()
    assert.equal(calls.length, 0)
    assert.equal(browser.location.hash, '')
    assert.equal(browser.location.search, '')
    let nodes = treeNodes(view.render())
    const label = locales.en.newsletter.manage[action + '_button']
    const button = nodes.find(node => node.type === 'button' && node.props.children === label)
    assert.ok(button)
    const pending = button.props.onClick()
    await pending
    await new Promise(resolve => setImmediate(resolve))
    assert.deepEqual(calls, [[action, token]])
    nodes = treeNodes(view.render())
    assert.ok(nodes.some(node => node.props.role === 'status'))
    assert.ok(!JSON.stringify(nodes).includes(token))
    view.cleanup()
  }
})

test('a second same-document link replaces settled or invalid state and is scrubbed before a human action', async () => {
  const nextToken = token.replace(/a/g, 'b')
  const calls = []
  const api = load('api/newsletter.ts', {}, { fetch: () => { throw new Error('network forbidden') } })
  api.applyNewsletterAction = async (...args) => { calls.push(args) }
  const browser = actionBrowser('#confirm=' + token)
  const view = interactive('views/NewsletterPreferences.tsx', api, browser)
  const actionButton = action => treeNodes(view.render()).find(node =>
    node.type === 'button' && node.props.children === locales.en.newsletter.manage[action + '_button'])
  view.render(); view.effect()
  actionButton('confirm').props.onClick()
  await flush()
  assert.ok(treeNodes(view.render()).some(node => node.props.role === 'status'))
  browser.navigate('#unsubscribe=' + nextToken)
  assert.equal(browser.location.hash, '')
  assert.equal(calls.length, 1)
  assert.ok(!treeNodes(view.render()).some(node => node.props.role === 'status'))
  assert.equal(actionButton('unsubscribe').props.disabled, false)
  actionButton('unsubscribe').props.onClick()
  await flush()
  assert.deepEqual(calls, [['confirm', token], ['unsubscribe', nextToken]])
  browser.navigate('#confirm=invalid')
  assert.equal(browser.location.hash, '')
  assert.equal(actionButton('confirm'), undefined)
  browser.navigate('#confirm=' + token)
  assert.equal(browser.location.hash, '')
  assert.ok(actionButton('confirm'))
  assert.equal(calls.length, 2)
  assert.ok(!JSON.stringify(treeNodes(view.render())).includes(token))
  view.cleanup()
})

test('an older in-flight success or error cannot clear a newly opened action link', async () => {
  for (const outcome of ['success', 'invalid']) {
    const nextToken = token.replace(/a/g, 'b')
    const calls = []
    let settle
    class RequestError extends Error { constructor(code) { super(code); this.code = code } }
    const api = load('api/newsletter.ts', {}, { fetch: () => { throw new Error('network forbidden') } })
    api.NewsletterRequestError = RequestError
    api.applyNewsletterAction = (...args) => {
      calls.push(args)
      if (calls.length > 1) return Promise.resolve()
      return new Promise((resolve, reject) => {
        settle = () => outcome === 'success' ? resolve() : reject(new RequestError('invalid'))
      })
    }
    const browser = actionBrowser('#confirm=' + token)
    const view = interactive('views/NewsletterPreferences.tsx', api, browser)
    view.render(); view.effect()
    treeNodes(view.render()).find(node => node.type === 'button'
      && node.props.children === locales.en.newsletter.manage.confirm_button).props.onClick()
    browser.navigate('#unsubscribe=' + nextToken)
    assert.equal(browser.location.hash, '')
    const waiting = treeNodes(view.render()).find(node => node.type === 'button'
      && node.props.children === locales.en.newsletter.manage.working)
    assert.equal(waiting.props.disabled, true)
    waiting.props.onClick()
    assert.equal(calls.length, 1)
    settle()
    await flush()
    const next = treeNodes(view.render()).find(node => node.type === 'button'
      && node.props.children === locales.en.newsletter.manage.unsubscribe_button)
    assert.ok(next)
    assert.equal(next.props.disabled, false)
    assert.ok(!treeNodes(view.render()).some(node => node.props.role === 'status' || node.props.role === 'alert'))
    next.props.onClick()
    await flush()
    assert.deepEqual(calls, [['confirm', token], ['unsubscribe', nextToken]])
    assert.ok(treeNodes(view.render()).some(node => node.props.role === 'status'))
    view.cleanup()
  }
})

test('StrictMode effect cleanup and re-setup preserves the initial link and reinstalls exactly one listener', () => {
  const api = load('api/newsletter.ts', {}, { fetch: () => { throw new Error('network forbidden') } })
  const browser = actionBrowser('#confirm=' + token)
  const view = interactive('views/NewsletterPreferences.tsx', api, browser)
  view.render(); view.effect()
  assert.equal(browser.listenerCount(), 1)
  view.cleanup()
  assert.equal(browser.listenerCount(), 0)
  view.render(); view.effect()
  assert.equal(browser.listenerCount(), 1)
  assert.ok(treeNodes(view.render()).some(node => node.type === 'button'
    && node.props.children === locales.en.newsletter.manage.confirm_button))
  browser.navigate('#unsubscribe=' + token)
  assert.equal(browser.location.hash, '')
  assert.ok(treeNodes(view.render()).some(node => node.type === 'button'
    && node.props.children === locales.en.newsletter.manage.unsubscribe_button))
  view.cleanup()
  assert.equal(browser.listenerCount(), 0)
})

test('action links stay outside third-party features and outside the sitemap', () => {
  const Provider = ({ children }) => children
  for (const pathname of ['/newsletter', '/newsletter/', null]) for (const assistantEnabled of [false, true]) {
    const forbidden = () => { throw new Error('Private link mounted public site integrations') }
    const shell = load('components/LandingRouteShell.tsx', {
      react: { Suspense: Provider },
      'next/navigation': { usePathname: () => pathname },
      'next/script': { __esModule: true, default: forbidden },
      'react-hot-toast': { Toaster: forbidden },
      './Navbar': { __esModule: true, default: forbidden },
      './Footer': { __esModule: true, default: forbidden },
      './GoogleAuthProvider': { __esModule: true, default: forbidden },
      './LeadCaptureProvider': { __esModule: true, default: forbidden },
      './I18nProvider': { __esModule: true, default: Provider },
      '../lib/landingLocale': load('lib/landingLocale.ts'),
      './WebsiteSettingsProvider': { __esModule: true, default: forbidden },
      './TrackingCapture': { __esModule: true, default: forbidden },
      './MeasurementPreferences': { __esModule: true, default: forbidden },
    }).default
    assert.equal(renderToStaticMarkup(React.createElement(shell, { assistantEnabled }, React.createElement('main', null, 'Preferences'))), '<main>Preferences</main>')
  }
  const page = load('app/newsletter/page.tsx', { '../../views/NewsletterPreferences': { __esModule: true, default: () => null } })
  assert.deepEqual(plain(page.metadata.robots), { index: false, follow: false })
  assert.equal(page.metadata.referrer, 'no-referrer')
  assert.ok(!fs.readFileSync(path.join(root, 'app/sitemap.ts'), 'utf8').includes('/newsletter/'))
})

test('normal routes preserve the current assistant prop and exactly one OFF-only Tidio script', () => {
  const Provider = ({ children }) => children
  for (const assistantEnabled of [false, true]) {
    const assistant = [], scripts = []
    const shell = load('components/LandingRouteShell.tsx', {
      react: { Suspense: Provider },
      'next/navigation': { usePathname: () => '/contact/' },
      'next/script': { __esModule: true, default: props => { scripts.push(props); return null } },
      'react-hot-toast': { Toaster: () => null },
      './Navbar': { __esModule: true, default: () => null },
      './Footer': { __esModule: true, default: () => null },
      './GoogleAuthProvider': { __esModule: true, default: Provider },
      './LeadCaptureProvider': { __esModule: true, default: props => { assistant.push(props.assistantEnabled); return props.children } },
      './I18nProvider': { __esModule: true, default: Provider },
      '../lib/landingLocale': load('lib/landingLocale.ts'),
      './WebsiteSettingsProvider': { __esModule: true, default: Provider },
      './TrackingCapture': { __esModule: true, default: () => null },
      './MeasurementPreferences': { __esModule: true, default: () => null },
    }).default
    assert.ok(renderToStaticMarkup(React.createElement(shell, { assistantEnabled }, React.createElement('main', null, 'Current Contact'))).includes('Current Contact'))
    assert.deepEqual(assistant, [assistantEnabled])
    assert.equal(scripts.length, assistantEnabled ? 0 : 1)
    if (!assistantEnabled) assert.equal(scripts[0].src, '//code.tidio.co/31bscsjpyxzsm0q0fxc65bs1aba5dsf1.js')
  }
})
