const { test } = require('node:test')
const assert = require('node:assert/strict')
const { createHash } = require('node:crypto')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
// Optional existing dependency directory lets reviewers run without an install.
const dependency = name => require(process.env.ILDR_TEST_DEPENDENCIES ? path.join(process.env.ILDR_TEST_DEPENDENCIES, name) : name)
const ts = dependency('typescript'), React = dependency('react')
const { renderToStaticMarkup } = dependency('react-dom/server')
const root = path.resolve(__dirname, '..'), src = 'apps/dashboard/src/'
const catalog = JSON.parse(fs.readFileSync(path.join(root, src, 'data/learningCatalog.json'), 'utf8'))
const plain = value => JSON.parse(JSON.stringify(value))
function load(file, imports, appended = '') {
  const output = ts.transpileModule(fs.readFileSync(path.join(root, file), 'utf8') + appended, {
    fileName: file, reportDiagnostics: true,
    compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true },
  })
  assert.deepEqual((output.diagnostics ?? []).filter(item => item.category === ts.DiagnosticCategory.Error), [])
  const module = { exports: {} }
  vm.runInNewContext(output.outputText, { module, exports: module.exports, URL, URLSearchParams, AbortController, Intl,
    require: name => { assert.ok(Object.hasOwn(imports, name), `Unexpected import ${name}`); return imports[name] } }, { filename: file })
  return module.exports
}
const learning = load(src + 'data/learning.ts', { './learningCatalog.json': catalog })
function canonical(value) {
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']'
  if (value && typeof value === 'object') return '{' + Object.keys(value).sort().map(key => JSON.stringify(key) + ':' + canonical(value[key])).join(',') + '}'
  return JSON.stringify(value)
}
const hash = value => createHash('sha256').update(canonical(value)).digest('hex')
const added = catalog.modules.slice(22)

test('the published edition, 22 original lessons/answers, 110 terms and original sources stay intact', () => {
  assert.equal(catalog.version, 'dr-learning-2026-12-13-v1')
  assert.equal(hash(catalog.modules.slice(0, 22)), '4075fc500f4eb3700b93a9d7660bc33c1dd1a98e39fa1588901c29b6e04c75af')
  assert.equal(hash(catalog.glossary.slice(0, 110)), '149f403b1ffde4596d94548afcd5e1b482ee1b3826737fa47721879125432c83')
  assert.equal(hash(catalog.sources.slice(0, 73)), 'e8f64556a5f5e243f94fd8844e82996a039d373f5001ef7063c71936bff1ec0d')
  assert.equal(catalog.modules.length, 28); assert.equal(catalog.glossary.length, 140)
})

test('all added workshops have bilingual substance, scenarios, distinct IDs and exactly three gradable questions', () => {
  const unique = values => assert.equal(new Set(values).size, values.length)
  const localized = value => { for (const locale of ['en', 'es']) assert.ok(typeof value?.[locale] === 'string' && value[locale].trim().length > 0, `Missing ${locale} text`) }
  unique(catalog.modules.map(item => item.id)); unique(catalog.glossary.map(item => item.id)); unique(catalog.sources.map(item => item.id))
  unique(catalog.modules.flatMap(item => item.quiz.map(question => question.id)))
  const sources = new Set(catalog.sources.map(item => item.id))
  for (const module of added) {
    assert.match(module.id, /^[a-z0-9]+(?:-[a-z0-9]+)*$/); assert.ok(module.id.length <= 80)
    assert.equal(module.level, 'applied'); assert.equal(module.quiz.length, 3); assert.ok(module.learningPoints.length >= 6)
    assert.ok(module.checklist.length >= 5); localized(module.title); localized(module.summary); localized(module.objective)
    for (const value of [...module.learningPoints, ...module.checklist, ...Object.values(module.scenario)]) localized(value)
    assert.ok(module.sourceIds.length >= 3); module.sourceIds.forEach(id => assert.ok(sources.has(id), id))
    for (const question of module.quiz) {
      localized(question.question); localized(question.explanation); question.options.forEach(localized)
      assert.ok(Number.isInteger(question.correctIndex) && question.correctIndex >= 0 && question.correctIndex < question.options.length)
      assert.ok(question.options.length >= 2 && question.options.length <= 8)
    }
  }
  for (const term of catalog.glossary.slice(110)) {
    localized(term.term); localized(term.definition); localized(term.example); term.sourceIds.forEach(id => assert.ok(sources.has(id), id))
  }
})

test('audience defaults and the existing buyer/seller exclusions survive the additive workshops', () => {
  const coreExcluded = ['dr-foundations', 'dr-service-marketing', 'dr-rentals-current-law', 'dr-property-operations', 'dr-aml-payment-integrity']
  for (const track of ['buyer', 'seller']) {
    const ids = learning.modulesForTrack(track).map(item => item.id)
    coreExcluded.forEach(id => assert.ok(!ids.includes(id))); assert.ok(!ids.includes('role-admin-platform-workflow'))
    assert.ok(ids.includes(track === 'buyer' ? 'role-buyer-roadmap' : 'role-seller-readiness'))
  }
  for (const track of ['buyer', 'realtor', 'investor']) added.forEach(module => assert.ok(learning.modulesForTrack(track).some(item => item.id === module.id)))
  assert.ok(!learning.modulesForTrack('renter').some(module => added.some(item => item.id === module.id)))
  assert.equal(learning.modulesForTrack('all').length, catalog.modules.length)
  assert.ok(learning.searchModules('buyer', 'desembolso').some(module => module.id === 'dr-finance-fx-workshop'))
  assert.ok(learning.searchModules('investor', 'roof assessment').some(module => module.id === 'dr-seasonal-rental-lab'))
  assert.ok(learning.searchTerms('', 'regularizacion').some(term => term.id === 'parcel-regularization'))
  assert.ok(learning.searchTerms('money', 'TAE').some(term => term.id === 'active-tae'))
})

test('the frontend accepts existing progress alongside each new module without resetting scores', async () => {
  const lessons = Object.fromEntries(catalog.modules.slice(0, 22).map(module => [module.id, {
    read_completed: true, best_score: 3, last_score: 3, last_answers: module.quiz.map(question => question.correctIndex), attempts: 2, complete: true,
  }]))
  let response = { version: 42, curriculum_version: catalog.version, selected_track: 'buyer', lessons, updated_at: '2026-12-15T12:00:00Z' }
  const writes = [], client = { get: async () => ({ data: response }), put: async (...args) => { writes.push(args); return { data: response } } }
  const api = load(src + 'api/learning.ts', { './axios': client, '../data/learning': learning })
  assert.deepEqual(plain(await api.getLearningProgress()), response)
  for (const module of added) {
    const newLesson = { read_completed: true, best_score: 3, last_score: 3, last_answers: module.quiz.map(question => question.correctIndex), attempts: 1, complete: true }
    response = { ...response, version: response.version + 1, lessons: { ...response.lessons, [module.id]: newLesson } }
    const body = { expected_version: response.version - 1, curriculum_version: catalog.version, selected_track: 'buyer', lesson_id: module.id, read_completed: true, answers: newLesson.last_answers }
    assert.deepEqual(plain(await api.saveLearningProgress(body)), response)
    assert.deepEqual(plain(writes.at(-1)[1]), body)
    for (const [id, value] of Object.entries(lessons)) assert.deepEqual(plain(response.lessons[id]), value)
  }
})

test('worked case and legacy readers render in both languages without saving or exposing the response initially', () => {
  let language = 'en', saves = 0
  const copies = Object.fromEntries(['en', 'es'].map(locale => [locale, JSON.parse(fs.readFileSync(path.join(root, src, 'locale', locale, 'learning.json'), 'utf8'))]))
  const icon = props => React.createElement('svg', { 'aria-hidden': true })
  const ui = load(src + 'components/learning/LearningCenter.tsx', {
    'react': React, 'react/jsx-runtime': dependency('react/jsx-runtime'),
    'react-router-dom': { useSearchParams: () => { throw new Error('Reader must not change navigation') } },
    'react-i18next': { useTranslation: () => ({ i18n: { language }, t: (key, values = {}) => {
      assert.equal(typeof copies[language][key], 'string', key)
      return copies[language][key].replace(/\{\{(\w+)\}\}/g, (_, name) => String(values[name]))
    } }) },
    'lucide-react': { ArrowLeft: icon, CheckCircle2: icon, Clock3: icon, ExternalLink: icon, GraduationCap: icon },
    '../../api/learning': {}, '../../data/learning': learning,
  }, '\nexport { LessonReader as ReaderForTest }\n')
  for (language of ['en', 'es']) {
    for (const module of added) {
      const markup = renderToStaticMarkup(React.createElement(ui.ReaderForTest, { lesson: module, ready: true, saving: false, onBack() {}, onSave() { saves++; return Promise.resolve(true) } }))
      assert.ok(markup.includes(copies[language].scenarioTitle)); assert.ok(markup.includes(copies[language].scenarioModelAnswer))
      assert.match(markup, /<details class=/); assert.doesNotMatch(markup, /<details[^>]*\sopen(?:[\s=>])/)
      assert.equal((markup.match(/<fieldset/g) ?? []).length, 3); assert.ok(markup.includes(copies[language].appliedWorkshop))
    }
    const legacy = renderToStaticMarkup(React.createElement(ui.ReaderForTest, { lesson: catalog.modules[0], ready: true, saving: false, onBack() {}, onSave() { saves++; return Promise.resolve(true) } }))
    assert.ok(!legacy.includes(copies[language].scenarioTitle)); assert.equal((legacy.match(/<fieldset/g) ?? []).length, 3)
  }
  assert.equal(saves, 0)
})

test('fictional case arithmetic separates credits, currency, operating income and capital allocations', () => {
  const answer = id => { const question = added.flatMap(module => module.quiz).find(question => question.id === id); assert.ok(question); return question.options[question.correctIndex].en }
  const amount = value => value.toLocaleString('en-US')
  assert.equal(answer('funds-price-credit'), 'USD ' + amount(180000 - 5000 - 25000))
  assert.equal(answer('finance-fx-budget'), 'DOP ' + amount(120000 - 70000 - 700 * 66) + ' before omitted costs')
  assert.equal(answer('rental-available-nights'), String(15 / 25 * 100) + '%')
  assert.equal(answer('rental-cash-break-even'), Math.ceil((600 + 100) / (100 - 0.2 * 100 - 20)) + ' nights')
  assert.equal(answer('closing-net-funds'), 'USD ' + amount(210000 - 21000 + 7500 - 120000))
  const rental = added.find(module => module.id === 'dr-seasonal-rental-lab')
  assert.ok(rental.learningPoints[3].en.includes('NOI is ' + (15 * 100 - 0.2 * 1500 - 15 * 20 - 600)))
  assert.ok(rental.learningPoints[5].en.includes('negative ' + -(8 * 100 - 0.2 * 800 - 8 * 20 - 600 - 100) + ' cash'))
})
