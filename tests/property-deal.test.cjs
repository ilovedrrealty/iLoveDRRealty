const assert = require('node:assert/strict')
const { test } = require('node:test')
const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')
const { PDFDocument } = require('pdf-lib')
const { inflateSync } = require('node:zlib')
const root = path.join(__dirname, '..'), cache = new Map()
function load(file) {
  const absolute = path.resolve(root, file)
  if (cache.has(absolute)) return cache.get(absolute).exports
  const module = { exports: {} }; cache.set(absolute, module)
  const code = ts.transpileModule(fs.readFileSync(absolute, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020 } }).outputText
  new Function('module', 'exports', 'require', code)(module, module.exports, name => name.startsWith('.') ? load(path.relative(root, path.resolve(path.dirname(absolute), name + '.ts'))) : require(name))
  return module.exports
}
const deal = load('apps/landing/src/lib/propertyDeal.ts'), roi = load('apps/landing/src/lib/roiCalculator.ts')
const id = '18e0b859-d0d9-4e38-bbe0-448d332735b2', other = '18e0b859-d0d9-4e38-bbe0-448d332735b3'
const listing = changes => ({ id, status: 'active', type: 'villa', transaction: 'both', title: 'Villa Mar Azul', location: 'Sosúa', location_precision: 'area',
  price: '100000.00', currency: 'USD', price_per_month: '1000.00', price_per_day: '90.00', hoa_fee: '0', association_fee: null, roi: '12.5',
  bedrooms: 3, bathrooms: '2.5', area_sqft: 2000, lot_size_sqft: 4000, year_built: 2020, images: [], features: [], ...changes })
const context = changes => deal.propertyDealContext(id, listing(changes))
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.max(0.000001, Math.abs(expected) * 1e-10), `${actual} != ${expected}`)

test('rejected public photo responses cancel their unconsumed body before any reader or decoder is acquired', async () => {
  const image = load('packages/sharing/shareImage.ts')
  const priorFetch = globalThis.fetch, priorBitmap = globalThis.createImageBitmap
  let fetches = 0, decodes = 0
  try {
    globalThis.createImageBitmap = async () => { decodes++; throw new Error('A rejected response must not be decoded') }
    for (const variant of [
      { status: 404, type: 'image/jpeg', length: 1 },
      { status: 200, type: 'text/html', length: 1 },
      { status: 200, type: 'image/jpeg', length: 8 * 1024 * 1024 + 1 },
    ]) {
      let cancelled = 0, readers = 0
      const stream = new ReadableStream({ start(controller) { controller.enqueue(new Uint8Array([0])) }, cancel() { cancelled++ } })
      const response = new Response(stream, { status: variant.status,
        headers: { 'content-type': variant.type, 'content-length': String(variant.length) } })
      const originalReader = response.body.getReader.bind(response.body)
      response.body.getReader = (...args) => { readers++; return originalReader(...args) }
      const controller = new AbortController()
      globalThis.fetch = async (url, options) => {
        fetches++
        assert.equal(url, 'https://images.example.com/synthetic-public.jpg')
        assert.equal(options.signal, controller.signal)
        assert.equal(options.credentials, 'omit'); assert.equal(options.redirect, 'error'); assert.equal(options.cache, 'no-store')
        return response
      }
      try {
        await assert.rejects(image.publicPhoto('https://images.example.com/synthetic-public.jpg', controller.signal), /Unavailable public photo/)
        assert.equal(cancelled, 1, 'Rejected status/type/advertised size must release the response body')
        assert.equal(readers, 0, 'Do not consume a rejected body')
        assert.equal(decodes, 0)
        assert.equal(stream.locked, false)
        assert.equal(controller.signal.aborted, false, 'Body cleanup does not abort the caller\'s remaining work')
      } finally { if (!stream.locked) await stream.cancel().catch(() => undefined) }
    }
    assert.equal(fetches, 3)
  } finally {
    globalThis.fetch = priorFetch
    if (priorBitmap === undefined) delete globalThis.createImageBitmap
    else globalThis.createImageBitmap = priorBitmap
  }
})

function complete(scenario = 'rent', financing = 'mortgage') {
  let state = deal.createDealWorksheet(context())
  state = { ...state, scenario }
  state = deal.changeDealFinancing(state, financing)
  const values = { purchasePrice: 100000, monthlyRent: 1000, nightlyRate: 90, occupancyPct: 80, vacationOccupancyPct: 60,
    closingCosts: 5000, renovation: 10000, otherInitialCosts: 0, loanAmount: financing === 'cash' ? 0 : 75000, interestRatePct: 6.5, loanTermYears: 25,
    hoaPerMonth: 0, associationPerMonth: 0, annualTax: 1000, annualInsurance: 500, annualMaintenance: 1500, utilitiesPerMonth: 0, managementPct: 10,
    holdingMonths: 8, resalePrice: 132000, sellingCosts: 3960, otherHoldingCosts: 0, rentGrowthPct: 3, appreciationPct: 5, taxExemptYears: 0, hardExtraPct: 4 }
  for (const [key, value] of Object.entries(values)) state = deal.updateDealInput(state, key, value)
  return state
}
function legacy(state) {
  const v = key => state.inputs[key].value, price = v('purchasePrice')
  return { ...roi.ROI_DEFAULTS, currency: 'USD', scenario: state.scenario, financing: state.financing, price,
    downPct: (price - v('loanAmount')) / price * 100, closingPct: v('closingCosts') / price * 100, reno: v('renovation') + v('otherInitialCosts'),
    rate: v('interestRatePct'), term: v('loanTermYears'), rent: state.scenario === 'vacation' ? v('nightlyRate') * 365 / 12 : v('monthlyRent'),
    occupancy: v(state.scenario === 'vacation' ? 'vacationOccupancyPct' : 'occupancyPct'), rentGrowth: v('rentGrowthPct'),
    propTaxPct: v('annualTax') / price * 100, mgmtPct: v('managementPct'), maintPct: v('annualMaintenance') / price * 100,
    insPct: v('annualInsurance') / price * 100, confoturYrs: v('taxExemptYears'), appRate: v('appreciationPct'),
    flipHoldingMonths: v('holdingMonths'), flipResalePct: (v('resalePrice') / price - 1) * 100, flipSellingPct: v('sellingCosts') / v('resalePrice') * 100 }
}

test('property identity, public projection and explicit monetary cadence are preserved', () => {
  assert.equal(deal.propertyDealContext(other, listing()), null)
  assert.equal(context({ status: 'archived' }), null)
  const native = context({ currency: 'DOP', price: '27000', submitted_by_email: 'PRIVATE', co_listing_notes: 'PRIVATE' })
  assert.equal(native.facts.currency, 'DOP')
  assert.equal(deal.createDealWorksheet(native).inputs.purchasePrice.value, 27000)
  assert.ok(!JSON.stringify(native).includes('PRIVATE'))
  assert.equal(deal.createDealWorksheet(context({ transaction: 'rent', price_per_month: null })).inputs.purchasePrice.value, null)
  assert.equal(deal.createDealWorksheet(context({ transaction: 'rent', price_per_month: null })).inputs.monthlyRent.value, null)
  assert.equal(deal.createDealWorksheet(context({ transaction: 'sale', price_per_month: '1200' })).inputs.monthlyRent.value, 1200)
  const variable = deal.createDealWorksheet(context({ construction_status: 'pre-construction' }))
  assert.equal(variable.inputs.purchasePrice.value, 100000); assert.equal(variable.inputs.purchasePrice.confirmed, false)
  assert.ok(deal.calculatePropertyDeal(variable).missing.includes('purchasePrice'))
  assert.equal(deal.createDealWorksheet(context()).inputs.occupancyPct.value, null)
  assert.equal(deal.createDealWorksheet(context()).inputs.annualTax.value, null)
})

test('clearing inputs means missing, while a deliberately entered zero remains a usable assumption', () => {
  const state = complete()
  assert.equal(deal.updateDealInput(state, 'annualMaintenance', '').inputs.annualMaintenance.value, null)
  assert.equal(deal.updateDealInput(state, 'annualMaintenance', null).inputs.annualMaintenance.value, null)
  assert.equal(deal.updateDealInput(state, 'annualMaintenance', 0).inputs.annualMaintenance.value, 0)
  assert.ok(deal.calculatePropertyDeal(deal.updateDealInput(state, 'annualMaintenance', '')).missing.includes('annualMaintenance'))
  assert.ok(deal.calculatePropertyDeal(deal.updateDealInput(state, 'annualMaintenance', 0)).result)
  assert.equal(deal.dealNumber(false), null); assert.equal(deal.dealNumber('1e6'), null)
})

test('fee periods need confirmation and currency changes never silently convert or relabel money', () => {
  const imported = deal.createDealWorksheet(context({ hoa_fee: '50', association_fee: '100' }))
  assert.equal(imported.inputs.hoaPerMonth.value, 50)
  assert.equal(imported.inputs.hoaPerMonth.confirmed, false)
  assert.ok(deal.calculatePropertyDeal(imported).missing.includes('hoaPerMonth'))
  const changed = deal.changeDealCurrency(complete(), 'DOP')
  assert.equal(changed.currency, 'DOP'); assert.equal(changed.inputs.purchasePrice.value, null)
  assert.equal(changed.inputs.monthlyRent.value, null); assert.equal(changed.inputs.occupancyPct.value, 80)
  const native = { ...complete(), currency: 'DOP' }
  close(deal.calculatePropertyDeal(native).result.initialCash, 40000)
  assert.equal(native.currency, 'DOP')
})

test('cash deals have conditional dependencies and do not need a fabricated interest rate or term', () => {
  let state = complete('rent', 'cash')
  state = deal.updateDealInput(deal.updateDealInput(state, 'interestRatePct', ''), 'loanTermYears', '')
  const model = deal.calculatePropertyDeal(state)
  assert.ok(model.result); assert.equal(model.result.monthlyDebt, 0)
  assert.ok(!model.missing.includes('interestRatePct')); assert.ok(!model.missing.includes('loanTermYears'))
  const unknown = deal.calculatePropertyDeal(deal.createDealWorksheet(context()))
  assert.equal(unknown.result, null); assert.ok(unknown.missing.includes('financing'))
})

test('complete long-term and daily-rate property models retain existing finance/projection arithmetic', () => {
  for (const scenario of ['rent', 'vacation']) for (const financing of ['cash', 'mortgage', 'hard', 'seller']) {
    const state = complete(scenario, financing), actual = deal.calculatePropertyDeal(state), prior = roi.calculateRoi(legacy(state))
    assert.ok(actual.result)
    for (const [next, old] of [['initialCash', 'initialCash'], ['monthlyDebt', 'monthlyMortgage'], ['annualGross', 'annualIncome'],
      ['annualOperating', 'annualOperatingExpense'], ['annualCashFlow', 'annualCashFlow'], ['cashOnCash', 'cashOnCash'],
      ['capRate', 'capRate'], ['simplePaybackYears', 'breakeven'], ['tenYearCashAndAppreciation', 'tenYearCashAndValue']]) close(actual.result[next], prior[old])
    for (let i = 0; i < 5; i++) for (const key of ['rent', 'exp', 'net']) close(actual.projection[i][key], prior.years[i][key])
  }
})

test('flip profit and loan payoff retain existing arithmetic, and additional operating costs reduce profit', () => {
  for (const financing of ['cash', 'mortgage', 'hard', 'seller']) {
    let state = complete('flip', financing)
    state = deal.updateDealInput(deal.updateDealInput(state, 'annualInsurance', 0), 'annualMaintenance', 0)
    const actual = deal.calculatePropertyDeal(state).result, prior = roi.calculateRoi(legacy(state))
    for (const [next, old] of [['profit', 'flipProfit'], ['holdingInterest', 'holdingInterest'], ['remainingLoan', 'remainingLoan'],
      ['saleCashAfterPayoff', 'saleCashAfterPayoff'], ['principalPaid', 'principalPaid'], ['holdingDebtPayments', 'holdingCash']]) {
      if (next === 'holdingDebtPayments') close(actual[next] + prior.holdingTax, prior[old]); else close(actual[next], prior[old])
    }
    const extra = deal.calculatePropertyDeal(deal.updateDealInput(state, 'hoaPerMonth', 100)).result
    close(extra.profit, actual.profit - 800)
  }
})

test('growth, tax-exemption and comparison assumptions remain explicit with dependency-specific missing output', () => {
  let state = complete()
  state = deal.updateDealInput(state, 'appreciationPct', '')
  const output = deal.calculatePropertyDeal(state)
  assert.ok(output.result); assert.equal(output.result.tenYearCashAndAppreciation, null)
  assert.deepEqual(output.projectionMissing, ['appreciationPct'])
  assert.equal(output.projection.length, 0)
  assert.equal(deal.propertyFinancingComparisons(state).length, 4)
  assert.equal(deal.propertyDealComparisons(state).length, 3)
  const exempt = deal.calculatePropertyDeal(deal.updateDealInput(complete(), 'taxExemptYears', 2))
  close(exempt.result.annualOperating, deal.calculatePropertyDeal(complete()).result.annualOperating - 1000)
})

test('refresh replaces listing-sourced figures, preserves deliberate overrides and rejects another property', () => {
  let state = deal.createDealWorksheet(context())
  state = deal.updateDealInput(state, 'annualMaintenance', 2000)
  const refreshed = deal.refreshDealWorksheet(state, context({ price: '200000' }))
  assert.equal(refreshed.inputs.purchasePrice.value, 200000)
  assert.equal(refreshed.inputs.annualMaintenance.value, 2000)
  assert.throws(() => deal.refreshDealWorksheet(state, { ...context(), facts: { ...context().facts, id: other } }), /context changed/)
  assert.equal(deal.propertyAnalysisUrl(id), '/calculator/?listing=' + id)
  const hidden = context({ location_precision: 'hidden', description: 'Hidden exact address', description_es: 'Hidden Spanish address' })
  assert.equal(hidden.description, null); assert.equal(hidden.descriptionEs, null); assert.equal(hidden.facts.title, null)
})

test('property-bound shared scenarios preserve zero/missing and restore only labeled assumptions for the same listing', () => {
  const share = load('apps/landing/src/lib/propertyDealShare.ts')
  const state = deal.createDealWorksheet(context())
  const url = new URL(share.propertyDealShareUrl(state, 'es'))
  const restored = share.readPropertyDealFragment(url.hash, id)
  assert.equal(url.searchParams.get('listing'), id); assert.equal(restored.invalid, false); assert.equal(restored.locale, 'es')
  assert.equal(restored.state.inputs.purchasePrice.source, 'user')
  assert.equal(restored.state.inputs.hoaPerMonth.value, 0); assert.equal(restored.state.inputs.hoaPerMonth.confirmed, false)
  assert.equal(restored.state.inputs.annualTax.value, null)
  assert.equal(share.readPropertyDealFragment(url.hash, other).invalid, true)
  assert.equal(share.readPropertyDealFragment('#deal=not-a-valid-token', id).invalid, true)
  assert.equal(share.readPropertyDealFragment('#roi=legacy', id).state, null)
  assert.ok(!url.hash.includes('PRIVATE'))
})

test('both PDF formats retain current identity and can report incomplete assumptions without invented returns', async () => {
  const pdf = load('apps/landing/src/lib/propertyPdf.ts'), current = context()
  for (const locale of ['en', 'es']) {
    const dictionary = JSON.parse(fs.readFileSync(path.join(root, 'apps/landing/src/locales', locale, 'property_deal.json'), 'utf8'))
    const translate = key => { const value = key.split('.').reduce((item, part) => item?.[part], dictionary); assert.equal(typeof value, 'string', key); return value }
    for (const kind of ['basic', 'detailed']) {
      const bytes = await pdf.createPropertyPdf(current, kind, locale, translate, new AbortController().signal)
      const document = await PDFDocument.load(bytes)
      assert.ok(document.getPageCount() > 0)
      assert.ok(document.getTitle().includes('Villa Mar Azul'))
      const commands = document.getPages().flatMap(page => page.node.Contents().asArray().map(ref => inflateSync(document.context.lookup(ref).getContents()).toString('ascii'))).join('\n')
      const prose = [...commands.matchAll(/<([A-F0-9]+)> Tj/g)].map(match => Buffer.from(match[1], 'hex').toString('latin1')).join('\n')
      assert.ok(prose.includes(current.facts.url))
      assert.ok(!prose.includes('500,000') && !prose.includes('3,500'))
      if (kind === 'detailed') assert.ok(prose.includes(translate('missing_title')))
    }
    await assert.rejects(pdf.createPropertyPdf(current, 'detailed', locale, translate, new AbortController().signal, { ...complete(), listingId: other }), /unavailable/)
  }
})
