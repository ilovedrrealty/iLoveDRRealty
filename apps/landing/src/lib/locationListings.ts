import { listingHeading } from './listingSeo'

export type LocationCard = {
  id: string
  title: string
  location: string
  type: string
  beds: number | null
  priceLabel: string | null
  image: string | null
}

const ID = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function priceLabel(item: Record<string, unknown>): string | null {
  const construction = typeof item.construction_status === 'string'
    ? item.construction_status.trim().toLowerCase().replace(/[\s-]+/g, '_')
    : ''
  const price = Number(item.price)
  if (construction === 'pre_construction' || construction === 'under_construction' || !Number.isFinite(price) || price <= 0) return null
  const currency = typeof item.currency === 'string' && item.currency.toUpperCase() === 'DOP' ? 'RD$' : 'US$'
  const rent = item.transaction === 'rent'
  const digits = Number.isInteger(price) ? 0 : 2
  return `${currency}${price.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })}${rent ? '/mo' : ''}`
}

/** First 12 live listings for a location guide. Null means the count is unknown, so the page must not invent one. */
export async function fetchLocationListings(locations: string[]): Promise<{ total: number; items: LocationCard[] } | null> {
  const api = process.env.NEXT_PUBLIC_API_URL?.trim()
  if (!api || locations.length === 0) return null
  let target: URL
  try {
    target = new URL(`${api.replace(/\/$/, '')}/listings`)
  } catch {
    return null
  }
  target.searchParams.set('page', '1')
  target.searchParams.set('page_size', '12')
  target.searchParams.set('include_aggregates', 'false')
  for (const location of locations) target.searchParams.append('locations', location)
  try {
    const res = await fetch(target, { cache: 'force-cache' })
    if (!res.ok) return null
    const data: unknown = await res.json()
    if (!record(data) || !Array.isArray(data.items) || typeof data.total !== 'number' || data.total < 0) return null
    const items: LocationCard[] = []
    for (const raw of data.items) {
      if (!record(raw) || typeof raw.id !== 'string' || !ID.test(raw.id)) continue
      const title = typeof raw.title === 'string' ? listingHeading(raw.title) : ''
      if (!title) continue
      const images = Array.isArray(raw.images) ? raw.images.filter((image): image is string => typeof image === 'string' && image.startsWith('https://')) : []
      items.push({
        id: raw.id.toLowerCase(),
        title,
        location: typeof raw.location === 'string' ? raw.location : locations[0],
        type: typeof raw.type === 'string' && raw.type.trim() ? raw.type : 'Property',
        beds: typeof raw.bedrooms === 'number' && raw.bedrooms > 0 ? raw.bedrooms : null,
        priceLabel: priceLabel(raw),
        image: images[0] ?? null,
      })
    }
    return { total: data.total, items: items.slice(0, 12) }
  } catch {
    return null
  }
}
