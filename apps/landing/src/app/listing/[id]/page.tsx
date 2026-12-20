import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import PropertyDetail from '../../../views/PropertyDetail'
import { listingsForStaticExport } from '../../../lib/listingExport'
import { addressRegionFor, listingPublicIdentity, listingPublicRates, listingMetaDescription, listingMetaTitle, listingNoindex, listingSupportCopy } from '../../../lib/listingSeo'
import { breadcrumbJsonLd } from '../../../lib/seo'

// Current public inventory is read per request; do not prerender an unavailable snapshot.
export const dynamic = 'force-dynamic'

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8000'

interface RawListing {
  id: string
  title: string
  description: string | null
  type: string
  transaction: string
  price: number | string
  currency?: string | null
  construction_status?: string | null
  location: string
  location_precision?: string | null
  status: string
  price_per_month?: number | string | null
  price_per_day?: number | string | null
  images: string[]
  share_image_url: string | null
  bedrooms: number | null
  bathrooms: number | null
  area_sqft: number | null
  tag: string | null
  tags: string[]
  updated_at: string | null
}

const LISTING_ID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/

async function getListing(id: string): Promise<RawListing | null> {
  if (!LISTING_ID.test(id)) return null
  let res: Response
  try {
    res = await fetch(`${API_URL.replace(/\/$/, '')}/listings/${id}`, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(15000) })
  } catch {
    throw new Error('Current property details could not be loaded')
  }
  if (res.status === 404) return null
  if (!res.ok) throw new Error('Current property details could not be loaded')
  let value: unknown
  try { value = await res.json() } catch { throw new Error('Current property details could not be loaded') }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Current property details could not be loaded')
  const row = value as Record<string, unknown>
  if (row.id !== id || row.status !== 'active') throw new Error('Current property details could not be loaded')
  return row as unknown as RawListing
}

export async function generateStaticParams(): Promise<{ id: string }[]> {
  const listings = await listingsForStaticExport(process.env.NEXT_PUBLIC_API_URL)
  return listings.map(({ id }) => ({ id }))
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>
}): Promise<Metadata> {
  const { id } = await params
  let listing: RawListing | null
  try { listing = await getListing(id) } catch {
    return { title: 'Property temporarily unavailable | I Love DR Realty', robots: { index: false, follow: true } }
  }
  if (!listing) return { title: 'Property unavailable | I Love DR Realty', robots: { index: false, follow: true } }

  const identity = listingPublicIdentity(listing)
  const title = listingMetaTitle(listing)
  const description = listingMetaDescription(listing)

  const rawImage =
    (identity.area ? listing.share_image_url : null) ?? (Array.isArray(listing.images) ? listing.images[0] : null) ?? 'https://ilovedrrealty.com/iLoveDRRealty_Dark.png'
  // Cache-bust the branded image so a re-generated version isn't stuck behind
  // a stale scrape cache at the same URL — the raw fallback photo doesn't change.
  const image =
    identity.area && listing.share_image_url && listing.updated_at
      ? `${rawImage}?v=${new Date(listing.updated_at).getTime()}`
      : rawImage

  return {
    title: { absolute: title },
    description,
    alternates: {
      canonical: `https://ilovedrrealty.com/listing/${id}/`,
    },
    ...(listingNoindex(listing) ? { robots: { index: false as const, follow: true as const } } : {}),
    openGraph: {
      title,
      description,
      images: [{ url: image, width: 1200, height: 630, alt: `${identity.type}${identity.area ? ` in ${identity.area}` : ''}, Dominican Republic` }],
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  }
}

export default async function ListingPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  const listing = await getListing(id)
  if (!listing) notFound()
  const identity = listingPublicIdentity(listing)
  const terms = listingPublicRates(listing).find(rate => rate.basis === 'sale')
  const heading = identity.title
  const crumbs = listing
    ? breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Search', path: '/search/' },
        ...(identity.area ? [{ name: identity.area, path: `/search/?location=${encodeURIComponent(identity.area)}` }] : []),
        { name: heading },
      ])
    : null
  const support = listing ? listingSupportCopy(identity.description) : []

  const jsonLd = listing
    ? {
        '@context': 'https://schema.org',
        '@type': listing.transaction === 'rent' ? 'Accommodation' : 'Product',
        name: heading,
        description: identity.description ?? listingMetaDescription(listing),
        image: Array.isArray(listing.images) ? listing.images : [],
        url: `https://ilovedrrealty.com/listing/${id}/`,
        // Unit availability is sourced at runtime and is never asserted by the static shell.
        ...(terms ? { offers: {
          '@type': 'Offer',
          price: terms.amount,
          priceCurrency: terms.currency,
        } } : {}),
        ...(identity.area ? { address: {
          '@type': 'PostalAddress',
          addressLocality: identity.area,
          ...(addressRegionFor(identity.area) ? { addressRegion: addressRegionFor(identity.area) } : {}),
          addressCountry: 'DO',
        } } : {}),
      }
    : null

  return (
    <>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(jsonLd)
              .replace(/</g, '\\u003c')
              .replace(/>/g, '\\u003e')
              .replace(/&/g, '\\u0026'),
          }}
        />
      )}
      {crumbs && (
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs).replace(/</g, '\\u003c') }} />
      )}
      {listing && heading && (
        <div className="mx-auto max-w-310 px-4 pt-6 sm:px-6">
          <nav aria-label="Breadcrumb" className="mb-3 text-sm text-ink2">
            <ol className="flex flex-wrap gap-x-2 gap-y-1">
              <li><Link href="/" className="underline">Home</Link></li>
              <li aria-hidden="true">/</li>
              <li><Link href="/search/" className="underline">Search</Link></li>
              {identity.area && <><li aria-hidden="true">/</li><li><Link href={`/search/?location=${encodeURIComponent(identity.area)}`} className="underline">{identity.area}</Link></li></>}
              <li aria-hidden="true">/</li>
              <li>{heading}</li>
            </ol>
          </nav>
          <h1 className="font-sans text-[clamp(26px,4vw,40px)] font-bold leading-[1.07] tracking-tight text-ink">{heading}</h1>
          <div className="mt-4 max-w-3xl space-y-3 text-[15px] leading-relaxed text-ink2">
            {support.map(paragraph => <p key={paragraph.slice(0, 40)}>{paragraph}</p>)}
          </div>
        </div>
      )}
      <PropertyDetail id={id} heading={heading || undefined} />
    </>
  )
}
