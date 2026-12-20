/** Listing metadata only. An unset/default false value is not a verified negative. */
export const CONSTRUCTION_STATUSES = ['pre_construction', 'under_construction', 'completed'] as const
export type ConstructionStatus = typeof CONSTRUCTION_STATUSES[number]
export type ListedFact = '' | 'listed'
export interface SearchFacts {
  sellerFinancing: ListedFact
  gatedCommunity: ListedFact
  taxBenefit: ListedFact
  constructionStatus: '' | ConstructionStatus
}
const fields = {
  seller_financing: 'sellerFinancing', gated_community: 'gatedCommunity',
  tax_exempt: 'taxBenefit', construction_status: 'constructionStatus',
} as const
export const emptySearchFacts = (): SearchFacts => ({ sellerFinancing: '', gatedCommunity: '', taxBenefit: '', constructionStatus: '' })

// Canonical English stages: explicit ASCII case folding, ECMAScript whitespace.
// Existing brochure/display normalization and free-text write fields stay unchanged.
export function normalizedConstruction(value: unknown): string {
  return typeof value === 'string' ? value.trim().replace(/[A-Z]/g, letter => letter.toLowerCase()).replace(/[\s-]+/g, '_') : ''
}
export function validSearchFacts(value: unknown): value is SearchFacts {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const facts = value as Record<string, unknown>
  return ['sellerFinancing', 'gatedCommunity', 'taxBenefit'].every(key => facts[key] === '' || facts[key] === 'listed')
    && (facts.constructionStatus === '' || CONSTRUCTION_STATUSES.includes(facts.constructionStatus as ConstructionStatus))
    && normalizedConstruction(facts.constructionStatus) === facts.constructionStatus
}
export function readSearchFacts(params: URLSearchParams): { facts: SearchFacts; factsInvalid: boolean } {
  if ([...params.keys()].some(key => Object.keys(fields).some(parameter => key.startsWith(parameter + '[')))) {
    return { facts: emptySearchFacts(), factsInvalid: true }
  }
  const facts: Record<string, unknown> = { ...emptySearchFacts() }
  for (const [parameter, field] of Object.entries(fields)) {
    const values = params.getAll(parameter)
    if (values.length > 1) return { facts: emptySearchFacts(), factsInvalid: true }
    if (values.length) facts[field] = values[0]
  }
  return validSearchFacts(facts) ? { facts, factsInvalid: false } : { facts: emptySearchFacts(), factsInvalid: true }
}
export function writeSearchFacts(params: URLSearchParams, facts: SearchFacts): void {
  if (!validSearchFacts(facts)) throw new Error('Invalid listed property facts')
  for (const [parameter, field] of Object.entries(fields)) {
    for (const key of [...params.keys()]) {
      if (key === parameter || key.startsWith(parameter + '[')) params.delete(key)
    }
    if (facts[field]) params.set(parameter, facts[field])
  }
}
export function factApiParams(value: Partial<SearchFacts>): Record<string, string> {
  const facts: Record<string, unknown> = { ...emptySearchFacts() }
  for (const field of Object.values(fields)) {
    if (value[field] !== undefined) facts[field] = value[field]
  }
  if (!validSearchFacts(facts)) throw new Error('Invalid listed property facts')
  const params = new URLSearchParams(); writeSearchFacts(params, facts)
  return Object.fromEntries(params)
}
