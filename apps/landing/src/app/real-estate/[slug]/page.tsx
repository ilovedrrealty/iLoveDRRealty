import type { Metadata } from 'next'
import LocationGuide from '../../../components/LocationGuide'
import { locationBySlug, LOCATION_PAGES } from '../../../data/locationPages'
import { fetchLocationListings } from '../../../lib/locationListings'
import { breadcrumbJsonLd, publicMetadata } from '../../../lib/seo'
import { notFound } from 'next/navigation'

// Current public inventory is read per request; do not prerender an unavailable snapshot.
export const dynamic = 'force-dynamic'

export const dynamicParams = false

export function generateStaticParams() {
  return LOCATION_PAGES.map(page => ({ slug: page.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params
  const page = locationBySlug(slug)
  if (!page) return {}
  return publicMetadata({
    title: page.en.title,
    description: page.en.description,
    path: `/real-estate/${page.slug}/`,
    locale: 'en_US',
    languages: {
      en: `/real-estate/${page.slug}/`,
      es: `/es/bienes-raices/${page.slug}/`,
      'x-default': `/real-estate/${page.slug}/`,
    },
  })
}

function jsonLd(slug: string, faqs: { q: string; a: string }[]) {
  const page = locationBySlug(slug)
  if (!page) return []
  return [
    breadcrumbJsonLd([
      { name: 'Home', path: '/' },
      { name: 'Local guides', path: '/local-guides/' },
      { name: page.en.placeName, path: `/real-estate/${page.slug}/` },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: faqs.map(faq => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: { '@type': 'Answer', text: faq.a },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Place',
      name: page.en.placeName,
      ...(page.en.containedIn ? { containedInPlace: { '@type': 'Place', name: page.en.containedIn } } : {}),
    },
  ]
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const page = locationBySlug(slug)
  if (!page) notFound()
  const listings = await fetchLocationListings(page.locations)
  return (
    <>
      {jsonLd(slug, page.en.faqs).map((schema, index) => (
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
      ))}
      <LocationGuide slug={page.slug} lang="en" copy={page.en} listings={listings} />
    </>
  )
}
