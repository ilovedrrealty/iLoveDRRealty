export const SALE_PAGE_SIZE = 24
export const SALE_CATALOG_PATH = '/sale-properties?workspace=realtor'
export const canBrowseSales = (accountRole: string) => accountRole === 'realtor' || accountRole === 'admin'
export type SaleFilters = { region: string; type: string; beds: string; baths: string; min_area: string; max_area: string; area_unit: 'm2' | 'sqft'; min_price: string; max_price: string; sort: string; usd_to_dop: string }
export const saleDefaults: SaleFilters = { region: '', type: '', beds: '', baths: '', min_area: '', max_area: '', area_unit: 'm2', min_price: '', max_price: '', sort: 'new', usd_to_dop: '59.5' }
export const saleFilterKeys = Object.keys(saleDefaults) as (keyof SaleFilters)[]
const uuid = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i
/** Decimal URL bounds are compared exactly at eight places, never through a rounded Number. */
function dimensionAmount(value: string, maximum: bigint): bigint | null {
  if (!/^\d{1,10}(?:\.\d{1,8})?$/.test(value)) return null
  const [whole, fraction = ''] = value.split('.')
  const scaled = BigInt(whole) * 100000000n + BigInt(fraction.padEnd(8, '0'))
  return scaled <= maximum ? scaled : null
}

export function validSaleFilters(filters: SaleFilters): boolean {
  const price = (value: string) => !value || /^\d{1,15}(?:\.\d{1,2})?$/.test(value) && Number.isFinite(Number(value))
  const baths = dimensionAmount(filters.baths, 9950000000n)
  const minimumArea = dimensionAmount(filters.min_area, 200000000000000000n), maximumArea = dimensionAmount(filters.max_area, 200000000000000000n)
  return ['region', 'type'].every(key => filters[key as 'region' | 'type'].length <= 80
      && !/[\u0000-\u001f\u007f]/.test(filters[key as 'region' | 'type']))
    && (!filters.beds || /^(?:[0-9]|1[0-9]|20)$/.test(filters.beds))
    && (!filters.baths || baths !== null && baths % 50000000n === 0n)
    && (!filters.min_area || minimumArea !== null) && (!filters.max_area || maximumArea !== null)
    && (minimumArea === null || maximumArea === null || minimumArea <= maximumArea)
    && ['m2', 'sqft'].includes(filters.area_unit)
    && price(filters.min_price) && price(filters.max_price)
    && (!filters.min_price || !filters.max_price || Number(filters.min_price) <= Number(filters.max_price))
    && ['new', 'low', 'high'].includes(filters.sort)
    && /^\d{1,4}(?:\.\d{1,4})?$/.test(filters.usd_to_dop) && Number(filters.usd_to_dop) >= 1 && Number(filters.usd_to_dop) <= 1000
}

export function readSaleQuery(params: URLSearchParams): { filters: SaleFilters; page: number } | null {
  const filters = { ...saleDefaults }
  for (const key of saleFilterKeys) {
    const values = params.getAll(key)
    if (values.length > 1) return null
    if (values.length) {
      const value = values[0].trim()
      if (key === 'area_unit') { if (value !== 'm2' && value !== 'sqft') return null; filters.area_unit = value }
      else filters[key] = value
    }
  }
  const pages = params.getAll('page'), page = pages[0] ?? '1'
  if (pages.length > 1 || !/^[1-9]\d{0,5}$/.test(page) || !validSaleFilters(filters)) return null
  return { filters, page: Number(page) }
}

export function saleQuery(filters: SaleFilters, page = 1): URLSearchParams | null {
  if (!Number.isSafeInteger(page) || page < 1 || page > 999999 || !validSaleFilters(filters)) return null
  const params = new URLSearchParams({ workspace: 'realtor' })
  for (const key of saleFilterKeys) if (filters[key] !== saleDefaults[key]) params.set(key, filters[key])
  if (page > 1) params.set('page', String(page))
  return params
}

/** The existing public detail page provides contact, inquiry and sharing tools. */
export function saleListingPath(id: string): string | null {
  return uuid.test(id) ? `/listing/${id.toLowerCase()}/` : null
}
