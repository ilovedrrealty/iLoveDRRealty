import { listingPriceLabel, listingPublicIdentity } from './listingSeo'
import { isRoomTourListingImage } from '../../../../packages/listing-room-tour/index'

export type LocationCard = {
  id: string
  title: string
  location: string | null
  type: string
  beds: number | null
  priceLabel: string | null
  image: string | null
}

const ID = /^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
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
    const res = await fetch(target, { cache: 'no-store', credentials: 'omit' })
    if (!res.ok) return null
    const data: unknown = await res.json()
    if (!record(data) || !Array.isArray(data.items) || typeof data.total !== 'number' || !Number.isSafeInteger(data.total) || data.total < 0) return null
    const items: LocationCard[] = []
    for (const raw of data.items) {
      if (!record(raw) || typeof raw.id !== 'string' || !ID.test(raw.id) || raw.status !== 'active') continue
      const identity = listingPublicIdentity(raw)
      const images = Array.isArray(raw.images) ? raw.images.filter((image): image is string => typeof image === 'string' && isRoomTourListingImage(image)) : []
      items.push({
        id: raw.id.toLowerCase(),
        title: identity.title,
        location: identity.area,
        type: identity.type,
        beds: typeof raw.bedrooms === 'number' && raw.bedrooms > 0 ? raw.bedrooms : null,
        priceLabel: listingPriceLabel(raw),
        image: images[0] ?? null,
      })
    }
    return { total: data.total, items: items.slice(0, 12) }
  } catch {
    return null
  }
}
