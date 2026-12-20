export type AreaUnit = 'm2' | 'sqft'
export type SearchDimensions = { baths: string; minArea: string; maxArea: string; areaUnit: AreaUnit }
export const emptySearchDimensions = (): SearchDimensions => ({ baths: '', minArea: '', maxArea: '', areaUnit: 'm2' })
export const DIMENSION_KEYS = ['baths', 'min_area', 'max_area', 'area_unit'] as const

// Match the deployed Realtor controls: compare eight-place decimal strings exactly.
function decimal(value: string, maximum: bigint): bigint | null {
  if (!/^[0-9]{1,10}(?:\.[0-9]{1,8})?$/.test(value)) return null
  const [whole, fraction = ''] = value.split('.')
  const scaled = BigInt(whole) * BigInt(100000000) + BigInt(fraction.padEnd(8, '0'))
  return scaled <= maximum ? scaled : null
}
export function validSearchDimensions(value: SearchDimensions): boolean {
  const baths = decimal(value.baths, BigInt('9950000000'))
  const low = decimal(value.minArea, BigInt('200000000000000000')), high = decimal(value.maxArea, BigInt('200000000000000000'))
  return (value.baths === '' || baths !== null && baths % BigInt(50000000) === BigInt(0))
    && (value.minArea === '' || low !== null) && (value.maxArea === '' || high !== null)
    && (low === null || high === null || low <= high) && ['m2', 'sqft'].includes(value.areaUnit)
}
export function readSearchDimensions(params: URLSearchParams): { dimensions: SearchDimensions; dimensionsInvalid: boolean } {
  const raw = Object.fromEntries(DIMENSION_KEYS.map(key => [key, params.get(key)]))
  const dimensions: SearchDimensions = { baths: (raw.baths ?? '').slice(0, 32), minArea: (raw.min_area ?? '').slice(0, 32),
    maxArea: (raw.max_area ?? '').slice(0, 32), areaUnit: raw.area_unit === 'sqft' ? 'sqft' : 'm2' }
  const invalidWire = DIMENSION_KEYS.some(key => params.getAll(key).length > 1 || raw[key] !== null
    && (raw[key]!.length > 32 || raw[key] === ''))
    || raw.area_unit !== null && !['m2', 'sqft'].includes(raw.area_unit)
  return { dimensions, dimensionsInvalid: invalidWire || !validSearchDimensions(dimensions) }
}
export function dimensionApiParams(value: Partial<SearchDimensions>) {
  const dimensions = { ...emptySearchDimensions(), ...value }
  if (!validSearchDimensions(dimensions)) throw new Error('Invalid bathroom or living-area filters')
  return {
    ...(dimensions.baths !== '' ? { baths: dimensions.baths } : {}),
    ...(dimensions.minArea !== '' ? { min_area: dimensions.minArea } : {}),
    ...(dimensions.maxArea !== '' ? { max_area: dimensions.maxArea } : {}),
    ...(dimensions.minArea !== '' || dimensions.maxArea !== '' || dimensions.areaUnit !== 'm2' ? { area_unit: dimensions.areaUnit } : {}),
  }
}
export function writeSearchDimensions(params: URLSearchParams, dimensions: SearchDimensions): void {
  const values = dimensionApiParams(dimensions)
  DIMENSION_KEYS.forEach(key => params.delete(key))
  Object.entries(values).forEach(([key, value]) => params.set(key, value))
}
