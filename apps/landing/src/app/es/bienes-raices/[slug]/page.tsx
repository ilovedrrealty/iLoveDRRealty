import type { Metadata } from 'next'
import LocationGuide from '../../../../components/LocationGuide'
import { locationBySlug, LOCATION_PAGES } from '../../../../data/locationPages'
import { fetchLocationListings } from '../../../../lib/locationListings'
import { breadcrumbJsonLd, publicMetadata } from '../../../../lib/seo'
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
    title: page.es.title,
    description: page.es.description,
    path: `/es/bienes-raices/${page.slug}/`,
    locale: 'es_DO',
    languages: {
      en: `/real-estate/${page.slug}/`,
      es: `/es/bienes-raices/${page.slug}/`,
      'x-default': `/real-estate/${page.slug}/`,
    },
  })
}

export default async function Page({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const page = locationBySlug(slug)
  if (!page) notFound()
  const listings = await fetchLocationListings(page.locations)
  const schemas = [
    breadcrumbJsonLd([
      { name: 'Inicio', path: '/' },
      { name: 'Guías locales', path: '/local-guides/' },
      { name: page.es.placeName, path: `/es/bienes-raices/${page.slug}/` },
    ]),
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      inLanguage: 'es',
      mainEntity: page.es.faqs.map(faq => ({
        '@type': 'Question',
        name: faq.q,
        acceptedAnswer: { '@type': 'Answer', text: faq.a },
      })),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Place',
      name: page.es.placeName,
      ...(page.es.containedIn ? { containedInPlace: { '@type': 'Place', name: page.es.containedIn } } : {}),
    },
  ]
  return (
    <>
      {schemas.map((schema, index) => (
        <script key={index} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, '\\u003c') }} />
      ))}
      <LocationGuide slug={page.slug} lang="es" copy={page.es} listings={listings} />
    </>
  )
}
