import type { Metadata } from 'next'
import Link from 'next/link'
import PropertyDetail from '../../../views/PropertyDetail'
import { listingsForStaticExport } from '../../../lib/listingExport'
import { addressRegionFor, listingHeading, listingMetaDescription, listingMetaTitle, listingNoindex, listingSupportCopy } from '../../../lib/listingSeo'
import { breadcrumbJsonLd } from '../../../lib/seo'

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
  images: string[]
  share_image_url: string | null
  bedrooms: number | null
  bathrooms: number | null
  area_sqft: number | null
  tag: string | null
  tags: string[]
  updated_at: string | null
}

async function getListing(id: string): Promise<RawListing | null> {
  try {
    const res = await fetch(`${API_URL}/listings/${id}`)
    if (!res.ok) return null
    return res.json() as Promise<RawListing>
  } catch {
    return null
  }
}

function marketingPrice(listing: RawListing) {
  const construction = listing.construction_status?.trim().toLowerCase().replace(/[\s-]+/g, '_')
  const price = Number(listing.price)
  if (construction === 'pre_construction' || construction === 'under_construction' || !Number.isFinite(price) || price <= 0) return null
  const currency = listing.currency?.toUpperCase() === 'DOP' ? 'DOP' : 'USD'
  return { price, currency }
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
  const listing = await getListing(id)
  if (!listing) return { title: 'Property Listing | I Love DR Realty' }

  const title = listingMetaTitle(listing)
  const description = listingMetaDescription(listing)

  const rawImage =
    listing.share_image_url ?? listing.images?.[0] ?? 'https://ilovedrrealty.com/iLoveDRRealty_Dark.png'
  // Cache-bust the branded image so a re-generated version isn't stuck behind
  // a stale scrape cache at the same URL — the raw fallback photo doesn't change.
  const image =
    listing.share_image_url && listing.updated_at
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
      images: [{ url: image, width: 1200, height: 630, alt: `${listing.type || 'Property'} in ${listing.location}, Dominican Republic` }],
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
  const terms = listing && marketingPrice(listing)
  const heading = listing ? listingHeading(listing.title) : ''
  const crumbs = listing
    ? breadcrumbJsonLd([
        { name: 'Home', path: '/' },
        { name: 'Search', path: '/search/' },
        { name: listing.location || 'Dominican Republic', path: `/search/?location=${encodeURIComponent(listing.location || '')}` },
        { name: heading || listing.title },
      ])
    : null
  const support = listing ? listingSupportCopy(listing.description) : []

  const jsonLd = listing
    ? {
        '@context': 'https://schema.org',
        '@type': listing.transaction === 'rent' ? 'Accommodation' : 'Product',
        name: heading || listing.title,
        description: (listing.description ?? '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim(),
        image: listing.images ?? [],
        url: `https://ilovedrrealty.com/listing/${id}/`,
        // Unit availability is sourced at runtime and is never asserted by the static shell.
        ...(terms ? { offers: {
          '@type': 'Offer',
          price: terms.price,
          priceCurrency: terms.currency,
        } } : {}),
        address: {
          '@type': 'PostalAddress',
          addressLocality: listing.location,
          ...(addressRegionFor(listing.location) ? { addressRegion: addressRegionFor(listing.location) } : {}),
          addressCountry: 'DO',
        },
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
              <li aria-hidden="true">/</li>
              <li><Link href={`/search/?location=${encodeURIComponent(listing.location)}`} className="underline">{listing.location}</Link></li>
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
