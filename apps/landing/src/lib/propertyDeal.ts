import { listingBrochureFacts } from './listingBrochure'
import { publicSharePhoto } from '../../../../packages/sharing/manual'
import { roiAmortization, type RoiYear } from './roiCalculator'

export type DealScenario = 'rent' | 'vacation' | 'flip'
export type DealCurrency = 'USD' | 'DOP'
export const DEAL_FIELDS = [
  'purchasePrice', 'monthlyRent', 'nightlyRate', 'occupancyPct', 'vacationOccupancyPct', 'hoaPerMonth', 'associationPerMonth',
  'annualTax', 'annualInsurance', 'annualMaintenance', 'managementPct', 'utilitiesPerMonth',
  'closingCosts', 'renovation', 'otherInitialCosts', 'loanAmount', 'interestRatePct', 'loanTermYears',
  'holdingMonths', 'resalePrice', 'sellingCosts', 'otherHoldingCosts',
  'rentGrowthPct', 'appreciationPct', 'taxExemptYears', 'hardExtraPct',
] as const
export type DealField = typeof DEAL_FIELDS[number]
export type DealInput = { value: number | null; source: 'listing' | 'user' | 'missing'; confirmed: boolean }
export type DealFinancing = 'cash' | 'mortgage' | 'hard' | 'seller'
export type DealWorksheet = { listingId: string; scenario: DealScenario; currency: DealCurrency | null; financing: DealFinancing | null; inputs: Record<DealField, DealInput> }
export type DealContext = {
  facts: NonNullable<ReturnType<typeof listingBrochureFacts>>
  updatedAt: string | null
  numbers: Record<string, number | null>
  photos: string[]
  unavailablePhotos: number
  features: string[]
  description: string | null
  descriptionEs: string | null
  construction: string | null
  flags: Record<string, boolean | null>
  details: Record<string, string | string[] | null>
  variablePrice: boolean
  discountType: 'fixed' | 'pct' | null
}

/** Empty, malformed and missing values never become a zero-cost assumption. */
export function dealNumber(value: unknown): number | null {
  if (typeof value !== 'number' && typeof value !== 'string') return null
  if (typeof value === 'string' && !/^-?(?:0|[1-9]\d{0,11})(?:\.\d{1,4})?$/.test(value)) return null
  const number = Number(value)
  return Number.isFinite(number) && Math.abs(number) <= 1_000_000_000_000 ? number : null
}

function publicText(value: unknown, maximum: number): string | null {
  if (typeof value !== 'string' || value.length > maximum || /[@<>]|https?:|www\.|\+?\d(?:[ ().-]*\d){7}/i.test(value)) return null
  return value.normalize('NFC').replace(/[\u0000-\u001f\u007f-\u009f]/g, ' ').replace(/\s+/g, ' ').trim() || null
}

function publicDescription(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 12000) return null
  // Export literal prose, never active HTML. Contact-like text is still excluded by publicText.
  const prose = value.replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&quot;/gi, '"').replace(/&#39;/g, "'")
  return publicText(prose, 12000)
}

/** Whitelist only the same freshly read, active public listing. Never use card values or account data. */
export function propertyDealContext(id: string, input: unknown): DealContext | null {
  const facts = listingBrochureFacts(id, input)
  if (!facts || !input || typeof input !== 'object') return null
  const row = input as Record<string, unknown>
  const numbers: Record<string, number | null> = {}
  for (const key of ['price', 'price_per_month', 'price_per_day', 'hoa_fee', 'association_fee', 'roi',
    'bedrooms', 'bathrooms', 'area_sqft', 'lot_size_sqft', 'year_built', 'deal_discount_value']) numbers[key] = dealNumber(row[key])
  const candidates = Array.isArray(row.images) ? row.images : []
  const photos = [...new Set(candidates.filter(publicSharePhoto))]
  const construction = publicText(row.construction_status, 80)
  const status = construction?.toLowerCase().replace(/[\s-]+/g, '_')
  const flags: Record<string, boolean | null> = {}
  for (const key of ['seller_financing', 'tax_exempt', 'hoa', 'gated_community', 'is_deal']) flags[key] = typeof row[key] === 'boolean' ? row[key] : null
  const details: Record<string, string | string[] | null> = {}
  for (const key of ['utilities', 'deposit_policy', 'tag']) details[key] = publicText(row[key], 1200)
  for (const key of ['included_utilities', 'tags']) details[key] = Array.isArray(row[key]) ? (row[key] as unknown[]).flatMap(item => { const label = publicText(item, 180); return label ? [label] : [] }) : []
  for (const key of ['video_links']) details[key] = Array.isArray(row[key]) ? (row[key] as unknown[]).filter(publicSharePhoto) : []
  details.tour_3d_url = publicSharePhoto(row.tour_3d_url) ? row.tour_3d_url : null
  details.maps_url = row.location_precision === 'exact' && publicSharePhoto(row.maps_url) ? row.maps_url : null
  details.public_location = row.location_precision === 'exact' ? publicText(row.location, 250) : facts.area
  return {
    facts, numbers, photos, unavailablePhotos: candidates.length - photos.length, flags, details, construction,
    updatedAt: typeof row.updated_at === 'string' && Number.isFinite(Date.parse(row.updated_at)) ? row.updated_at : null,
    features: Array.isArray(row.features) ? row.features.flatMap(item => { const text = publicText(item, 180); return text ? [text] : [] }) : [],
    // Exact-location consent is required before a free-form description is copied into a portable report.
    description: row.location_precision === 'exact' ? publicDescription(row.description) : null,
    descriptionEs: row.location_precision === 'exact' ? publicDescription(row.description_es) : null,
    variablePrice: status === 'pre_construction' || status === 'under_construction',
    discountType: row.deal_discount_type === 'fixed' || row.deal_discount_type === 'pct' ? row.deal_discount_type : null,
  }
}

export function propertyDealFingerprint(context: DealContext): string { return JSON.stringify(context) }
export function propertyAnalysisUrl(id: string): string {
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id)) throw new Error('Invalid property')
  return '/calculator/?listing=' + encodeURIComponent(id.toLowerCase())
}

export function createDealWorksheet(context: DealContext): DealWorksheet {
  const inputs = Object.fromEntries(DEAL_FIELDS.map(key => [key, { value: null, source: 'missing', confirmed: false }])) as Record<DealField, DealInput>
  const put = (key: DealField, value: number | null, confirmed = true) => {
    if (value !== null && value >= 0) inputs[key] = { value, source: 'listing', confirmed }
  }
  if (context.facts.transaction !== 'rent') put('purchasePrice', context.numbers.price, !context.variablePrice)
  // Explicit cadence is retained even for a property marketed for sale; a generic asking price is never rent.
  put('monthlyRent', context.numbers.price_per_month)
  put('nightlyRate', context.numbers.price_per_day)
  // The stored amounts lack a fee-period field. Import the number, require explicit monthly confirmation.
  put('hoaPerMonth', context.numbers.hoa_fee, false)
  put('associationPerMonth', context.numbers.association_fee, false)
  return { listingId: context.facts.id, scenario: 'rent', currency: context.facts.currency, financing: null, inputs }
}

export function changeDealFinancing(state: DealWorksheet, financing: DealFinancing): DealWorksheet {
  const next = { ...state, financing }
  return financing === 'cash' ? updateDealInput(next, 'loanAmount', 0)
    : state.financing === 'cash' ? updateDealInput(next, 'loanAmount', null) : next
}

export function applyDealPercentage(state: DealWorksheet, target: 'loanAmount' | 'closingCosts' | 'resalePrice', percent: unknown): DealWorksheet {
  const pct = dealNumber(percent), price = state.inputs.purchasePrice.value
  if (pct === null || price === null || price <= 0 || pct < (target === 'resalePrice' ? -50 : 0) || pct > (target === 'resalePrice' ? 200 : 100)) return state
  return updateDealInput(state, target, target === 'loanAmount' ? price * (1 - pct / 100) : target === 'resalePrice' ? price * (1 + pct / 100) : price * pct / 100)
}

export function changeDealCurrency(state: DealWorksheet, currency: DealCurrency): DealWorksheet {
  if (state.currency === currency) return state
  const inputs = { ...state.inputs }
  for (const key of DEAL_FIELDS) {
    if (!['occupancyPct', 'vacationOccupancyPct', 'managementPct', 'interestRatePct', 'loanTermYears', 'holdingMonths', 'rentGrowthPct', 'appreciationPct', 'taxExemptYears', 'hardExtraPct'].includes(key)) {
      inputs[key] = { value: null, source: 'missing', confirmed: false }
    }
  }
  return { ...state, currency, inputs }
}

export function updateDealInput(state: DealWorksheet, key: DealField, value: unknown): DealWorksheet {
  const number = dealNumber(value)
  return { ...state, inputs: { ...state.inputs, [key]: { value: number, source: number === null ? 'missing' : 'user', confirmed: number !== null } } }
}

export function refreshDealWorksheet(state: DealWorksheet, context: DealContext): DealWorksheet {
  if (state.listingId !== context.facts.id) throw new Error('Property context changed')
  let fresh = createDealWorksheet(context)
  if (state.currency && state.currency !== fresh.currency) fresh = changeDealCurrency(fresh, state.currency)
  fresh.scenario = state.scenario
  fresh.financing = state.financing
  for (const key of DEAL_FIELDS) if (state.inputs[key].source === 'user') fresh.inputs[key] = { ...state.inputs[key] }
  return fresh
}

export function validDealInput(key: DealField, input: DealInput): boolean {
  const value = input.value
  if (value === null || !input.confirmed || !Number.isFinite(value) || value < (key === 'rentGrowthPct' || key === 'appreciationPct' ? -50 : 0) || value > 1_000_000_000_000) return false
  if (['purchasePrice', 'resalePrice'].includes(key) && value <= 0) return false
  if (['occupancyPct', 'vacationOccupancyPct', 'managementPct', 'interestRatePct', 'hardExtraPct', 'rentGrowthPct', 'appreciationPct'].includes(key) && value > 100) return false
  if (key === 'taxExemptYears' && (value > 15 || !Number.isInteger(value))) return false
  if (key === 'loanAmount' && value > 10_000_000_000) return false
  if (key === 'loanTermYears' && (value < 1 || value > 50 || !Number.isInteger(value))) return false
  if (key === 'holdingMonths' && (value < 1 || value > 120 || !Number.isInteger(value))) return false
  return true
}

export function requiredDealFields(state: DealWorksheet): DealField[] {
  const keys: DealField[] = ['purchasePrice', 'closingCosts', 'renovation', 'otherInitialCosts', 'loanAmount',
    'hoaPerMonth', 'associationPerMonth', 'annualInsurance', 'annualMaintenance', 'utilitiesPerMonth', 'taxExemptYears']
  const exemptYears = state.inputs.taxExemptYears.value, months = state.inputs.holdingMonths.value
  if (exemptYears === null || (state.scenario === 'flip' ? months === null || months > exemptYears * 12 : exemptYears < 1)) keys.push('annualTax')
  if (state.inputs.loanAmount.value !== 0) keys.push('interestRatePct', 'loanTermYears')
  if (state.financing === 'hard' && state.inputs.loanAmount.value !== 0) keys.push('hardExtraPct')
  if (state.scenario === 'flip') keys.push('holdingMonths', 'resalePrice', 'sellingCosts', 'otherHoldingCosts')
  else keys.push(state.scenario === 'vacation' ? 'nightlyRate' : 'monthlyRent', state.scenario === 'vacation' ? 'vacationOccupancyPct' : 'occupancyPct', 'managementPct')
  return keys
}

export type DealResult = {
  initialCash: number; loan: number; monthlyDebt: number; annualGross: number | null; annualOperating: number
  annualNoi: number | null; annualDebt: number; annualCashFlow: number | null; cashOnCash: number | null
  grossYield: number | null; capRate: number | null; holdingOperating: number | null; holdingInterest: number | null
  resale: number | null; sellingCosts: number | null; remainingLoan: number | null; saleCashAfterPayoff: number | null
  profit: number | null; returnOnCash: number | null
  tenYearCashAndAppreciation: number | null
  simplePaybackYears: number | null; principalPaid: number | null; holdingDebtPayments: number | null; effectiveInterestPct: number
}
export type DealCalculation = { missing: (DealField | 'currency' | 'financing')[]; result: DealResult | null; projection: RoiYear[]; projectionMissing: DealField[] }
export function propertyDealMetricKeys(scenario: DealScenario): (keyof DealResult)[] {
  const common: (keyof DealResult)[] = ['initialCash', 'loan', 'monthlyDebt', 'effectiveInterestPct']
  return scenario === 'flip' ? [...common, 'resale', 'sellingCosts', 'holdingOperating', 'holdingInterest', 'principalPaid', 'holdingDebtPayments', 'remainingLoan', 'saleCashAfterPayoff', 'profit', 'returnOnCash']
    : [...common, 'annualGross', 'annualOperating', 'annualNoi', 'annualDebt', 'annualCashFlow', 'cashOnCash', 'grossYield', 'capRate', 'simplePaybackYears', 'tenYearCashAndAppreciation']
}

/** Arithmetic only. Tax, growth, occupancy, financing and zero-cost assumptions are never guessed. */
export function calculatePropertyDeal(state: DealWorksheet): DealCalculation {
  const missing: (DealField | 'currency' | 'financing')[] = requiredDealFields(state).filter(key => !validDealInput(key, state.inputs[key]))
  if (!state.currency) missing.unshift('currency')
  if (!state.financing) missing.unshift('financing')
  const empty = (fields: (DealField | 'currency' | 'financing')[]): DealCalculation => ({ missing: fields, result: null, projection: [], projectionMissing: [] })
  if (missing.length) return empty(missing)
  const n = (key: DealField) => state.inputs[key].value!
  const loan = n('loanAmount'), price = n('purchasePrice')
  if (loan > price + n('closingCosts') + n('renovation') + n('otherInitialCosts') || state.financing === 'cash' && loan !== 0
    || state.financing !== 'cash' && loan === 0) return empty(['loanAmount'])
  const initialCash = price + n('closingCosts') + n('renovation') + n('otherInitialCosts') - loan
  const effectiveRate = loan === 0 ? 0 : n('interestRatePct') + (state.financing === 'hard' ? n('hardExtraPct') : 0)
  if (effectiveRate > 100) return empty(['interestRatePct'])
  // Reuse the established amortization engine; a cash purchase has no loan schedule to assume.
  const amortization = loan === 0 ? null : roiAmortization(loan, effectiveRate / 100, n('loanTermYears'), state.scenario === 'flip' ? n('holdingMonths') : 0)
  const monthlyDebt = amortization?.payment ?? 0
  const fixedBeforeTax = n('annualInsurance') + n('annualMaintenance') + 12 * (n('hoaPerMonth') + n('associationPerMonth') + n('utilitiesPerMonth'))
  const fixedFor = (year: number) => fixedBeforeTax + (year > n('taxExemptYears') ? n('annualTax') : 0)
  const flip = state.scenario === 'flip'
  const annualGross = flip ? null : (state.scenario === 'vacation' ? n('nightlyRate') * 365 * n('vacationOccupancyPct') / 100 : n('monthlyRent') * 12 * n('occupancyPct') / 100)
  const annualOperating = fixedFor(1) + (annualGross === null ? 0 : annualGross * n('managementPct') / 100)
  const annualDebt = monthlyDebt * 12
  const annualNoi = annualGross === null ? null : annualGross - annualOperating
  const annualCashFlow = annualNoi === null ? null : annualNoi - annualDebt
  const months = flip ? n('holdingMonths') : 0
  const remainingLoan = amortization?.remaining ?? 0
  const holdingInterest = amortization?.interestPaid ?? 0
  const taxableMonths = Math.max(0, months - n('taxExemptYears') * 12)
  const holdingOperating = fixedBeforeTax * months / 12 + (taxableMonths > 0 ? n('annualTax') * taxableMonths / 12 : 0) + (flip ? n('otherHoldingCosts') : 0)
  const profit = flip ? n('resalePrice') - price - n('closingCosts') - n('renovation') - n('otherInitialCosts') - n('sellingCosts') - holdingOperating - holdingInterest : null
  const projectionMissing: DealField[] = flip ? [] : (['rentGrowthPct', 'appreciationPct'] as DealField[]).filter(key => !validDealInput(key, state.inputs[key]))
  if (!flip && n('taxExemptYears') < 10 && !validDealInput('annualTax', state.inputs.annualTax)) projectionMissing.push('annualTax')
  const projection: RoiYear[] = []
  let tenYearCashAndAppreciation: number | null = null
  if (!flip && !projectionMissing.length && annualGross !== null) {
    let cumulative = 0
    for (let y = 1; y <= 10; y++) {
      const income = annualGross * (1 + n('rentGrowthPct') / 100) ** (y - 1)
      const expense = fixedFor(y) + income * n('managementPct') / 100 + (loan > 0 && y <= n('loanTermYears') ? annualDebt : 0)
      const net = income - expense
      if (y <= 5) projection.push({ y, rent: income, exp: expense, net })
      cumulative += net
    }
    tenYearCashAndAppreciation = cumulative + price * (1 + n('appreciationPct') / 100) ** 10 - price
  }
  const result: DealResult = {
    initialCash, loan, monthlyDebt, annualGross, annualOperating, annualNoi, annualDebt, annualCashFlow,
    cashOnCash: annualCashFlow !== null && initialCash > 0 ? annualCashFlow / initialCash * 100 : null,
    grossYield: annualGross === null ? null : annualGross / price * 100, capRate: annualNoi === null ? null : annualNoi / price * 100,
    holdingOperating: flip ? holdingOperating : null, holdingInterest: flip ? holdingInterest : null,
    resale: flip ? n('resalePrice') : null, sellingCosts: flip ? n('sellingCosts') : null, remainingLoan: flip ? remainingLoan : null,
    saleCashAfterPayoff: flip ? n('resalePrice') - n('sellingCosts') - remainingLoan : null,
    profit, returnOnCash: profit !== null && initialCash > 0 ? profit / initialCash * 100 : null, tenYearCashAndAppreciation,
    simplePaybackYears: annualCashFlow !== null && annualCashFlow > 0 && initialCash > 0 ? initialCash / annualCashFlow : null,
    principalPaid: flip ? amortization?.principalPaid ?? 0 : null,
    holdingDebtPayments: flip ? amortization?.payments ?? 0 : null, effectiveInterestPct: effectiveRate,
  }
  if (Object.values(result).some(value => value !== null && !Number.isFinite(value))) return empty(['purchasePrice'])
  return { missing: [], result, projection, projectionMissing }
}

export function propertyDealComparisons(state: DealWorksheet) {
  return (['rent', 'vacation', 'flip'] as const).map(scenario => ({ scenario, ...calculatePropertyDeal({ ...state, scenario }) }))
}

export function propertyFinancingComparisons(state: DealWorksheet) {
  const price = state.inputs.purchasePrice.value
  const cash = changeDealFinancing(state, 'cash')
  const leveraged = price === null ? changeDealFinancing(state, 'mortgage') : updateDealInput(changeDealFinancing(state, 'mortgage'), 'loanAmount', price * 0.8)
  const exempt = updateDealInput(state, 'taxExemptYears', Math.max(1, state.inputs.taxExemptYears.value ?? 0))
  return [
    { key: 'current', ...calculatePropertyDeal(state) }, { key: 'cash', ...calculatePropertyDeal(cash) },
    { key: 'leverage', ...calculatePropertyDeal(leveraged) }, { key: 'exempt', ...calculatePropertyDeal(exempt) },
  ]
}
