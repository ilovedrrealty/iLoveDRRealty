import { DEAL_FIELDS, validDealInput, type DealCurrency, type DealField, type DealFinancing, type DealScenario, type DealWorksheet } from './propertyDeal'

const ID = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i
const MAX_TOKEN = 8000
type SharedDeal = { v: 2; listing: string; locale: 'en' | 'es'; currency: DealCurrency | null; scenario: DealScenario; financing: DealFinancing | null; values: Record<DealField, number | null>; confirmed: DealField[] }

function payload(state: DealWorksheet, locale: 'en' | 'es'): SharedDeal {
  if (!ID.test(state.listingId) || !['en', 'es'].includes(locale) || !['rent', 'vacation', 'flip'].includes(state.scenario)
    || state.currency !== null && !['USD', 'DOP'].includes(state.currency)
    || state.financing !== null && !['cash', 'mortgage', 'hard', 'seller'].includes(state.financing)
    || Object.keys(state.inputs).sort().join('|') !== [...DEAL_FIELDS].sort().join('|')) throw new Error('Invalid property scenario')
  const values = {} as Record<DealField, number | null>, confirmed: DealField[] = []
  for (const key of DEAL_FIELDS) {
    const input = state.inputs[key]
    if (typeof input.confirmed !== 'boolean' || input.value !== null && !validDealInput(key, { ...input, confirmed: true })) throw new Error('Invalid property scenario')
    if (input.value === null && input.confirmed) throw new Error('Invalid property scenario')
    values[key] = input.value
    if (input.confirmed) confirmed.push(key)
  }
  return { v: 2, listing: state.listingId.toLowerCase(), locale, currency: state.currency, scenario: state.scenario, financing: state.financing, values, confirmed }
}

export function propertyDealShareUrl(state: DealWorksheet, locale: 'en' | 'es'): string {
  const value = payload(state, locale)
  const token = btoa(JSON.stringify(value)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
  if (token.length > MAX_TOKEN) throw new Error('Property scenario link is too large')
  return 'https://ilovedrrealty.com/calculator/?listing=' + value.listing + '#deal=' + token
}

/** URL values are shared assumptions. They can never certify a currently published property fact. */
export function readPropertyDealFragment(hash: string, requestedId: string): { state: DealWorksheet | null; locale: 'en' | 'es' | null; invalid: boolean } {
  const invalid = { state: null, locale: null, invalid: true } as const
  if (!hash.startsWith('#deal=')) return { state: null, locale: null, invalid: false }
  const token = hash.slice(6)
  if (!ID.test(requestedId) || !token || token.length > MAX_TOKEN || !/^[A-Za-z0-9_-]+$/.test(token)) return invalid
  try {
    const raw = JSON.parse(atob(token.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - token.length % 4) % 4)))
    if (!raw || typeof raw !== 'object' || Array.isArray(raw) || raw.v !== 2 || raw.listing !== requestedId.toLowerCase()
      || Object.keys(raw).sort().join('|') !== ['v', 'listing', 'locale', 'currency', 'scenario', 'financing', 'values', 'confirmed'].sort().join('|')
      || !raw.values || typeof raw.values !== 'object' || Array.isArray(raw.values)
      || Object.keys(raw.values).sort().join('|') !== [...DEAL_FIELDS].sort().join('|')
      || !Array.isArray(raw.confirmed) || new Set(raw.confirmed).size !== raw.confirmed.length
      || raw.confirmed.some((key: unknown) => typeof key !== 'string' || !(DEAL_FIELDS as readonly string[]).includes(key))) return invalid
    const state: DealWorksheet = { listingId: raw.listing, currency: raw.currency, scenario: raw.scenario, financing: raw.financing,
      inputs: Object.fromEntries(DEAL_FIELDS.map(key => [key, { value: raw.values[key], source: raw.values[key] === null ? 'missing' : 'user', confirmed: raw.confirmed.includes(key) }])) as DealWorksheet['inputs'] }
    const canonical = propertyDealShareUrl(state, raw.locale)
    if (canonical.slice(canonical.indexOf('#')) !== hash) return invalid
    return { state, locale: raw.locale, invalid: false }
  } catch { return invalid }
}
