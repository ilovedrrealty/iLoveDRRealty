const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm')
const ts = require('typescript'), React = require('react')
const root = path.resolve(__dirname, '..'), source = path.join(root, 'apps/dashboard/src')
const id = n => `10000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const row = n => ({ id: id(n), values: { name: `Business ${n}`, phone: '+18095550101', email: 'public@example.com' } })
const deferred = () => { let resolve, reject; const promise = new Promise((a, b) => { resolve = a; reject = b }); return { promise, resolve, reject } }
function load(relative, overrides = {}, globals = {}) {
  const module = { exports: {} }, file = path.join(source, relative)
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText
  vm.runInNewContext(code, { module, exports: module.exports, AbortController, DOMException, TextEncoder, URL, Blob, ...globals, require(name) {
    if (Object.hasOwn(overrides, name)) return overrides[name]
    if (name.startsWith('.')) { const resolved = path.resolve(path.dirname(file), name); const target = fs.existsSync(resolved + '.ts') ? resolved + '.ts' : path.join(resolved, 'index.ts'); return load(path.relative(source, target), overrides, globals) }
    return require(name)
  } })
  return module.exports
}
const core = load('lib/contactExport.ts')
const request = (scope = 'filtered', ids = []) => ({ scope, ids, signal: new AbortController().signal, progress() {} })
const clone = value => JSON.parse(JSON.stringify(value))

test('CSV quotes multiline fields, excludes unchecked columns and neutralizes spreadsheet formulas including phones', () => {
  const dangerous = ['=HYPERLINK("https://invalid.example")', '+18095550101', '-2+3', '@SUM(A1)', ' \uFEFF=1+1', '\tordinary', '\rtext']
  for (const value of dangerous) assert.ok(core.contactCSVCell(value).startsWith('"\''))
  const csv = core.contactExportCSV([{ id: id(1), values: { name: 'Office, "A"\nFloor 2', email: 'DO NOT EXPORT', phone: '+18095550101' } }], [{ key: 'name', label: 'Business' }, { key: 'phone', label: 'Phone' }])
  assert.equal(csv, '\uFEFF"Business","Phone"\r\n"Office, ""A""\nFloor 2","\'+18095550101"\r\n')
  assert.equal(csv.includes('DO NOT EXPORT'), false)
})

test('checked export reads only checked identifiers freshly, never the full list, and rejects duplicate/mismatched IDs', async () => {
  const calls = [], result = await core.collectContactExport(request('selected', [id(2), id(1)]), 50, async () => assert.fail('No list fetch for checked scope'), async (value, signal) => { calls.push([value, signal]); return row(Number(value.slice(-12))) })
  assert.deepEqual(clone(result).map(value => value.id), [id(2), id(1)])
  assert.equal(calls.length, 2); assert.equal(calls[0][1].aborted, false)
  await assert.rejects(core.collectContactExport(request('selected', [id(1), id(1)]), 50, () => assert.fail(), () => assert.fail()), error => error.code === 'limit')
  await assert.rejects(core.collectContactExport(request('selected', [id(1)]), 50, () => assert.fail(), async () => row(2)), error => error.code === 'protocol')
})

test('filtered export walks exact bounded pages and refuses changed totals, duplicate rows or incomplete pages', async () => {
  const offsets = []
  const rows = await core.collectContactExport(request(), 2, async offset => { offsets.push(offset); return { items: offset === 0 ? [row(1), row(2)] : [row(3)], total: 3 } }, () => assert.fail())
  assert.deepEqual(offsets, [0, 2]); assert.equal(rows.length, 3)
  for (const second of [{ items: [row(3), row(4)], total: 4 }, { items: [row(2)], total: 3 }, { items: [], total: 3 }]) {
    await assert.rejects(core.collectContactExport(request(), 2, async offset => offset === 0 ? { items: [row(1), row(2)], total: 3 } : second, () => assert.fail()), error => error.code === 'changed')
  }
  await assert.rejects(core.collectContactExport(request(), 50, async () => ({ items: [], total: 10001 }), () => assert.fail()), error => error.code === 'limit')
})

test('cancellation after a late page prevents progress, another read and a partial result', async () => {
  const held = deferred(), controller = new AbortController(), progress = []
  let calls = 0
  const pending = core.collectContactExport({ ...request(), signal: controller.signal, progress: count => progress.push(count) }, 1, () => { calls++; return held.promise }, () => assert.fail())
  controller.abort(); held.resolve({ items: [row(1)], total: 2 })
  await assert.rejects(pending, error => error.name === 'AbortError')
  assert.equal(calls, 1); assert.deepEqual(progress, [])
})

test('export projections exclude owner/private/source-note canaries and preserve applied list filters', async () => {
  const calls = [], publicProfile = { id: id(1), business_name: 'Public company', contact_name: 'Public person', category_ids: ['plumber'], service_area_ids: ['sosua'], languages: ['es'], custom_services: [], descriptions: { en: 'Public details', es: 'Datos públicos' }, public_phone: '+18095550101', public_email: 'public@example.com', public_whatsapp: '', website_url: '', owner: { email: 'OWNER PRIVATE' }, draft: { public_email: 'DRAFT PRIVATE' }, review_note: 'NOTE PRIVATE' }
  const options = { categories: [{ id: 'plumber', label: { en: 'Plumbing', es: 'Plomería' } }], areas: [{ id: 'sosua', label: { en: 'Sosua', es: 'Sosúa' } }], languages: [{ id: 'es', label: { en: 'Spanish', es: 'Español' } }] }
  const definitions = load('lib/directoryContactExport.ts', {
    '../api/professionals': { getProfessionals: async (filters, signal) => { calls.push({ filters, signal }); return { items: [publicProfile], total: 1 } }, getProfessional: async () => publicProfile },
    '../api/tradeContacts': { TRADE_CONTACT_PAGE_SIZE: 50, listTradeContacts: async () => ({ items: [], total: 0 }), getTradeContact: async () => assert.fail() },
  })
  const filters = { category: ['plumber'], area: ['sosua'], language: 'es', q: 'Public', contact_channel: 'email', map_area: 'north', location_status: 'mapped', offset: 72, limit: 24 }
  const result = await definitions.exportProfessionals(request(), filters, options, 'es')
  assert.deepEqual(clone(calls[0].filters), { ...filters, offset: 0 })
  assert.equal(result[0].values.description, 'Datos públicos'); assert.equal(result[0].values.categories, 'Plomería')
  assert.doesNotMatch(JSON.stringify(result), /PRIVATE|owner|draft|review_note/)
  const trade = definitions.tradeContactExportRow({ id: id(2), name: 'Cooperative', category: 'Cooperativa', phone: null, address: 'Recorded address', source_authority: 'IDECOOP', source_url: 'https://example.com/source', verified_on: '2024-06-30', verification_status: 'official_registry', source_details: { private: 'RAW PRIVATE' }, owner: 'OWNER PRIVATE' })
  assert.equal(trade.values.phone, ''); assert.equal(trade.values.address, 'Recorded address'); assert.doesNotMatch(JSON.stringify(trade), /PRIVATE|source_details|owner/)
})

test('selection and output limits reject empty, oversize and repeated-column exports', () => {
  assert.equal(core.toggleContactSelection(Array.from({ length: 250 }, (_, n) => id(n + 1)), id(999), true).length, 250)
  assert.deepEqual(clone(core.toggleContactSelection([id(1), id(2)], id(1), false)), [id(2)])
  assert.throws(() => core.contactExportCSV([], [{ key: 'name', label: 'Name' }]), error => error.code === 'empty')
  assert.throws(() => core.contactExportCSV([row(1)], [{ key: 'name', label: 'Name' }, { key: 'name', label: 'Name' }]), error => error.code === 'protocol')
  const large = { id: id(1), values: { name: 'x'.repeat(1024 * 1024) } }
  assert.throws(() => core.contactExportCSV(Array(21).fill(large), [{ key: 'name', label: 'Name' }]), error => error.code === 'limit')
})

function dialog(loadRows) {
  const copy = require('../apps/dashboard/src/locale/en/professionals.json').contact_export
  const t = (key, values = {}) => key.split('.').reduce((v, k) => v[k], copy).replace(/\{\{(\w+)\}\}/g, (_, k) => String(values[k] ?? ''))
  const slots = [], effects = [], timers = new Map(), blobs = [], downloads = [], selection = []
  let cursor, tree, dirty = false, lost = 0, nextTimer = 0
  const hooks = {
    useState(initial) { const n = cursor++; if (!Object.hasOwn(slots, n)) slots[n] = typeof initial === 'function' ? initial() : initial; return [slots[n], value => { slots[n] = typeof value === 'function' ? value(slots[n]) : value; dirty = true }] },
    useRef(initial) { const n = cursor++; return slots[n] ??= { current: initial } },
    useEffect(callback, deps) { const n = cursor++; if (!slots[n] || deps.some((value, at) => value !== slots[n].deps[at])) { slots[n] = { deps, cleanup: slots[n]?.cleanup }; effects.push({ n, callback }) } },
  }
  const component = load('components/shared/ContactExportDialog.tsx', {
    react: hooks, 'react-i18next': { useTranslation: () => ({ t }) }, axios: { isAxiosError: error => error?.isAxiosError === true },
    './ProfessionalDialog': { ProfessionalDialog: () => null }, './ProfessionalFields': { professionalButton: '', professionalPrimary: '' },
    '../../lib/contactExport': core,
  }, {
    URL: { createObjectURL: blob => { blobs.push(blob); return 'blob:owned' }, revokeObjectURL() {} },
    document: { body: { appendChild() {} }, createElement: () => ({ href: '', download: '', click() { downloads.push(this.download) }, remove() {} }) },
    setTimeout: callback => { timers.set(++nextTimer, callback); return nextTimer }, clearTimeout: n => timers.delete(n),
  }).ContactExportActions
  const props = { selectedIds: [id(1)], visibleIds: [id(1)], onSelection: ids => selection.push(ids), total: 1, columns: [{ key: 'name', label: 'Name' }, { key: 'email', label: 'Email' }], contextKey: 'first', filename: 'professionals', load: loadRows, onAccessLost: () => lost++ }
  function render() { cursor = 0; dirty = false; tree = component(props) }
  async function settle() { for (let n = 0; n < 30; n++) { render(); for (const effect of effects.splice(0)) { slots[effect.n].cleanup?.(); slots[effect.n].cleanup = effect.callback() } for (let i = 0; i < 10; i++) await Promise.resolve(); if (!dirty && !effects.length) return } assert.fail('Dialog did not settle') }
  function text(value) { return Array.isArray(value) ? value.map(text).join('') : React.isValidElement(value) ? text(value.props.children) : value == null ? '' : String(value) }
  function nodes() { const all = []; function visit(value) { if (Array.isArray(value)) return value.forEach(visit); if (!React.isValidElement(value)) return; all.push(value); visit(value.props.children) } visit(tree); return all }
  function button(key) { const found = nodes().filter(node => node.type === 'button' && text(node) === t(key)); assert.equal(found.length, 1, key); return found[0] }
  return { props, settle, nodes, button, downloads, blobs, selection, lost: () => lost, timers }
}

test('actual export dialog requires a click, respects unchecked columns, and prevents duplicate in-flight downloads', async () => {
  const held = deferred(); let calls = 0
  const ui = dialog(() => { calls++; return held.promise })
  await ui.settle(); assert.equal(calls, 0); ui.button('open').props.onClick(); await ui.settle()
  const columns = ui.nodes().filter(node => node.type === 'input' && node.props.type === 'checkbox')
  columns[1].props.onChange({ target: { checked: false } }); await ui.settle()
  ui.button('download').props.onClick(); ui.button('download').props.onClick(); await ui.settle(); assert.equal(calls, 1)
  held.resolve([row(1)]); await ui.settle()
  assert.equal(ui.downloads.length, 1); assert.doesNotMatch(await ui.blobs[0].text(), /Email|public@example.com/)
})

test('actual dialog retires late downloads on changed filters, cancellation and fresh access refusal', async () => {
  for (const mode of ['filters', 'close', 'denied']) {
    const held = deferred(); let signal
    const ui = dialog(request => { signal = request.signal; return held.promise })
    await ui.settle(); ui.button('open').props.onClick(); await ui.settle(); ui.button('download').props.onClick(); await ui.settle()
    if (mode === 'filters') { ui.props.contextKey = 'changed'; await ui.settle(); held.resolve([row(1)]) }
    else if (mode === 'close') { ui.button('cancel').props.onClick(); await ui.settle(); held.resolve([row(1)]) }
    else held.reject({ isAxiosError: true, response: { status: 403 } })
    await ui.settle(); assert.equal(ui.downloads.length, 0)
    if (mode !== 'denied') assert.equal(signal.aborted, true)
    else { assert.equal(ui.lost(), 1); assert.deepEqual(clone(ui.selection), [[]]) }
  }
})

test('English and Spanish export choices, fields, limits and missing-data wording stay complete', () => {
  const locales = ['en', 'es'].map(language => require(`../apps/dashboard/src/locale/${language}/professionals.json`).contact_export)
  assert.deepEqual(Object.keys(locales[0]).sort(), Object.keys(locales[1]).sort())
  assert.deepEqual(Object.keys(locales[0].fields).sort(), Object.keys(locales[1].fields).sort())
  assert.deepEqual(Object.keys(locales[0].errors).sort(), Object.keys(locales[1].errors).sort())
  for (const copy of locales) assert.ok(copy.filtered_scope && copy.selected_scope && copy.missing_contact && copy.help)
})
