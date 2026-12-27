import { dimensionApiParams, type AreaUnit } from '../data/searchDimensions'
import { factApiParams, type SearchFacts } from '../data/searchFacts'
import client from './axios'
import { AREA_MATCH, AREA_ASSOCIATION_VERSION, type AreaMatch } from '../lib/canonicalAreas'
import type { Listing } from '../data/listings'
import type { ListingMapData, MapBounds } from '../data/searchMap'
import type { ListingRoomTour } from '../data/listingRoomTour'

export interface ApiDealListing {
  id: string
  title: string
  description: string | null
  location: string
  price: number
  bedrooms: number | null
  bathrooms: number | null
  area_sqft: number | null
  features: string[]
  images: string[]
  is_deal: boolean
  deal_discount_value: number | null
  deal_discount_type: string
  roi: number | null
}

interface ApiListing {
  id: string
  title: string
  type: string
  transaction: string
  price: number
  location: string
  bedrooms: number | null
  bathrooms: number | null
  area_sqft: number | null
  roi: number | null
  tag: string | null
  features: string[]
  images: string[]
  latitude: number | null
  longitude: number | null
  is_deal: boolean
  deal_discount_value: number | null
  deal_discount_type: string
  created_at: string | null
  currency?: string
  search_price?: number | null
  search_price_currency?: string | null
  search_price_period?: 'month' | 'day' | null
}

export interface ApiListingDetail {
  id: string
  title: string
  description: string | null
  description_es: string | null
  type: string
  transaction: string
  price: number
  currency?: string
  location: string
  bedrooms: number | null
  bathrooms: number | null
  area_sqft: number | null
  lot_size_sqft: number | null
  roi: number | null
  seller_financing: boolean
  hoa: boolean
  hoa_fee: number | null
  tax_exempt: boolean
  gated_community: boolean
  construction_status: string | null
  year_built: number | null
  features: string[]
  maps_url: string | null
  latitude: number | null
  longitude: number | null
  location_precision?: 'exact' | 'area' | 'hidden'
  location_verified?: boolean
  tag: string | null
  tags: string[]
  video_links: string[]
  tour_3d_url: string | null
  utilities: string | null
  included_utilities: string[]
  association_fee: number | null
  deposit_policy: string | null
  images: string[]
  room_photo_tour?: ListingRoomTour | null
  status: string
  submitted_by_name: string | null
  submitted_by_email: string | null
  is_deal: boolean
  deal_discount_value: number | null
  deal_discount_type: string
  price_per_day: number | null
  price_per_month: number | null
  co_listing_agreement_url: string | null
}

const TAG_TONES: Record<string, [string, string]> = {
  Luxury:     ['Luxury',     'gold'],
  Investment: ['Investment', 'coral'],
  'For Rent': ['For Rent',   'green'],
  Commercial: ['Commercial', 'sea'],
  New:        ['New',        'sea'],
}

function toTags(tag: string | null): [string, string][] {
  if (!tag) return []
  return [TAG_TONES[tag] ?? [tag, 'sand']]
}

export async function fetchDealListings(): Promise<ApiDealListing[]> {
  try {
    const res = await client.get<ApiDealListing[]>('/listings/deal')
    return res.data
  } catch {
    return []
  }
}

export async function fetchListingById(id: string, signal?: AbortSignal): Promise<ApiListingDetail> {
  // The API response is no-store. A custom Cache-Control request header would
  // trigger a preflight outside the API's established allowed-header contract.
  const res = await client.get<ApiListingDetail>(`/listings/${id}`, { signal })
  return res.data
}

export async function recordListingView(id: string): Promise<void> {
  await client.post(`/listings/${id}/view`)
}

function mapApiListing(l: ApiListing): Listing {
  const rental = l.transaction === 'rent' || l.search_price_period === 'month' || l.search_price_period === 'day'
  return {
    id: l.id,
    title: l.title,
    region: l.location,
    price: l.search_price_currency ? Number(l.search_price ?? 0) : Number(l.price),
    currency: l.search_price_currency ?? l.currency ?? 'USD',
    pricePeriod: l.search_price_period ?? undefined,
    bd: l.bedrooms ?? 0,
    ba: l.bathrooms ?? 0,
    bathrooms: l.bathrooms,
    areaSqft: l.area_sqft,
    m2: l.area_sqft ? Math.round(l.area_sqft / 10.764) : 0,
    roi: Number(l.roi ?? 0),
    tags: toTags(l.tag),
    type: l.type.charAt(0).toUpperCase() + l.type.slice(1),
    purpose: rental ? 'rent' : 'sale',
    features: l.features ?? [],
    v: 0,
    img: l.images?.[0] ?? '',
    latitude: l.latitude,
    longitude: l.longitude,
    is_deal: l.is_deal,
    deal_discount_value: l.deal_discount_type === 'fixed' && !rental && l.search_price_currency && Number(l.price) > 0 && l.deal_discount_value != null
      ? Number(l.deal_discount_value) * Number(l.search_price ?? 0) / Number(l.price)
      : l.deal_discount_value,
    deal_discount_type: l.deal_discount_type,
    created_at: l.created_at,
  }
}

export interface ListingsQuery extends Partial<SearchFacts> {
  area?: { id: string; parentId: string | null; level: 2 | 3 | 4 }
  areaVersion?: string
  areaMatch?: AreaMatch
  areaAssociationVersion?: string
  page?: number
  pageSize?: number
  purpose?: 'sale' | 'rent' | 'investment'
  type?: string
  types?: string[]
  region?: string
  locations?: string[]
  minPrice?: number
  maxPrice?: number
  beds?: number
  baths?: string
  minArea?: string
  maxArea?: string
  areaUnit?: AreaUnit
  minRoi?: number
  features?: string[]
  sort?: 'new' | 'low' | 'high' | 'roi'
  excludeIds?: string[]
  includeAggregates?: boolean
  priceCurrency?: 'USD' | 'DOP'
  usdToDop?: number
  rentalPeriod?: 'month' | 'day'
  spatial?: string
  signal?: AbortSignal
}

export interface ListingFilterOptions {
  locations: { value: string; count: number }[]
  types: { value: string; count: number }[]
}

export async function fetchListingFilterOptions(): Promise<ListingFilterOptions> {
  const res = await client.get<ListingFilterOptions>('/listings/filter-options')
  return res.data
}

export interface ListingsPage {
  items: Listing[]
  total: number
  page: number
  pageSize: number
  medianPrice: number | null
  avgRoi: number | null
  spatialExcludedUnlocated?: number
}

interface ApiListingPage {
  applied_area?: unknown
  items: ApiListing[]
  total: number
  page: number
  page_size: number
  median_price: number | null
  avg_roi: number | null
  spatial_excluded_unlocated?: number
}

function spatialCoverage(spatial: string | undefined, excluded: unknown): number | undefined {
  if (spatial === undefined) return undefined
  if (typeof excluded === 'number' && Number.isSafeInteger(excluded) && excluded >= 0) return excluded
  throw new Error('The property search API did not apply the requested map area')
}

function verifyAreaRequest(q: ListingsQuery): void {
  const hasMode = q.areaMatch !== undefined || q.areaAssociationVersion !== undefined
  if (!q.area && q.areaVersion === undefined && !hasMode) return
  if (!q.area || typeof q.areaVersion !== 'string' || !q.areaVersion || q.spatial
    || (hasMode && (q.areaMatch !== AREA_MATCH || q.areaAssociationVersion !== AREA_ASSOCIATION_VERSION))) throw new Error('AREA_SCOPE_UNAVAILABLE')
}

/** Area responses must prove the exact scope; old servers cannot silently return national results. */
function verifyAreaScope(q: ListingsQuery, value: unknown): void {
  verifyAreaRequest(q)
  if (!q.area) return
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('AREA_SCOPE_UNAVAILABLE')
  const row = value as Record<string, unknown>
  const keys = q.areaMatch ? 'association_version,id,level,match_mode,parent_id,version' : 'id,level,parent_id,version'
  if (Object.keys(row).sort().join(',') !== keys || row.id !== q.area.id || row.version !== q.areaVersion || row.parent_id !== q.area.parentId || row.level !== q.area.level
    || (q.areaMatch && (row.match_mode !== q.areaMatch || row.association_version !== q.areaAssociationVersion))) throw new Error('AREA_SCOPE_UNAVAILABLE')
}

export async function fetchListings(q: ListingsQuery = {}): Promise<ListingsPage> {
  verifyAreaRequest(q)
  const res = await client.get<ApiListingPage>('/listings', {
    signal: q.signal,
    params: {
      page: q.page,
      page_size: q.pageSize,
      purpose: q.purpose,
      type: q.type,
      types: q.types?.map(type => type.toLowerCase()),
      region: q.region,
      locations: q.locations,
      min_price: q.minPrice,
      max_price: q.maxPrice,
      ...dimensionApiParams({ baths: q.baths ?? '', minArea: q.minArea ?? '', maxArea: q.maxArea ?? '', areaUnit: q.areaUnit ?? 'm2' }),
      ...factApiParams(q),
      beds: q.beds,
      min_roi: q.minRoi,
      features: q.features,
      sort: q.sort,
      exclude_ids: q.excludeIds,
      include_aggregates: q.includeAggregates,
      price_currency: q.priceCurrency,
      usd_to_dop: q.usdToDop,
      rental_period: q.rentalPeriod,
      spatial: q.spatial,
      area_id: q.area?.id,
      area_version: q.areaVersion,
      area_match: q.areaMatch,
      area_association_version: q.areaAssociationVersion,
    },
  })
  verifyAreaScope(q, res.data.applied_area)
  if (q.area && (typeof res.data.total !== 'number' || !Number.isSafeInteger(res.data.total) || res.data.total < 0)) throw new Error('AREA_SCOPE_UNAVAILABLE')
  return {
    items: res.data.items.map(mapApiListing),
    total: res.data.total,
    page: res.data.page,
    pageSize: res.data.page_size,
    medianPrice: res.data.median_price,
    avgRoi: res.data.avg_roi,
    spatialExcludedUnlocated: spatialCoverage(q.spatial ?? q.area?.id, res.data.spatial_excluded_unlocated),
  }
}

/** Reuses the card-search filter contract; map results never inherit its page. */
export async function fetchListingMap(q: ListingsQuery, bounds?: MapBounds | null): Promise<ListingMapData> {
  verifyAreaRequest(q)
  const res = await client.get<ListingMapData & { applied_area?: unknown }>('/listings/map', {
    signal: q.signal,
    params: {
      purpose: q.purpose, type: q.type, types: q.types?.map(type => type.toLowerCase()),
      region: q.region, locations: q.locations, min_price: q.minPrice, max_price: q.maxPrice,
      ...dimensionApiParams({ baths: q.baths ?? '', minArea: q.minArea ?? '', maxArea: q.maxArea ?? '', areaUnit: q.areaUnit ?? 'm2' }),
      ...factApiParams(q),
      beds: q.beds, min_roi: q.minRoi, features: q.features, exclude_ids: q.excludeIds,
      price_currency: q.priceCurrency, usd_to_dop: q.usdToDop, rental_period: q.rentalPeriod, spatial: q.spatial,
      area_id: q.area?.id, area_version: q.areaVersion, area_match: q.areaMatch, area_association_version: q.areaAssociationVersion,
      ...bounds,
    },
  })
  verifyAreaScope(q, res.data.applied_area)
  return {
    ...res.data,
    spatial_excluded_unlocated: spatialCoverage(q.spatial ?? q.area?.id, res.data.spatial_excluded_unlocated),
    items: res.data.items.map(item => ({ ...item, price: item.price == null ? null : Number(item.price) })),
  }
}
