import Link from 'next/link'
import { LOCATION_ARTICLES, LOCATION_PAGES, type LocationLocale } from '../data/locationPages'
import type { LocationCard } from '../lib/locationListings'

const WHATSAPP = 'https://wa.me/18096108094'

export default function LocationGuide({
  slug,
  lang,
  copy,
  listings,
}: {
  slug: string
  lang: 'en' | 'es'
  copy: LocationLocale
  listings: { total: number; items: LocationCard[] } | null
}) {
  const count = listings && listings.total > 0 ? listings.total : null
  const items = listings && listings.items.length > 0 ? listings.items : []
  const prefix = count ? `${count.toLocaleString(lang === 'es' ? 'es-DO' : 'en-US')} ` : ''
  const available = copy.available.replace('{n}', prefix)
  const page = LOCATION_PAGES.find(item => item.slug === slug)
  const other = LOCATION_PAGES.filter(item => item.slug !== slug)
  const articles = LOCATION_ARTICLES[lang]
  const search = `/search/?${new URLSearchParams((page?.locations ?? []).map(location => ['location', location])).toString()}`
  return (
    <main className="bg-paper text-ink" lang={lang}>
      <article className="mx-auto max-w-310 space-y-12 px-4 py-12 sm:px-6 sm:py-16">
        <header className="max-w-3xl space-y-5">
          <p className="text-sm font-semibold uppercase tracking-[.14em] text-sea">{copy.placeName}</p>
          <h1 className="text-4xl font-bold leading-tight sm:text-5xl">{copy.h1}</h1>
          <p className="text-base leading-relaxed text-ink2">{copy.intro}</p>
          <form action="/search/" method="get" className="flex flex-wrap items-center gap-3">
            {(LOCATION_PAGES.find(page => page.slug === slug)?.locations ?? []).map(location => (
              <input key={location} type="hidden" name="location" value={location} />
            ))}
            <button type="submit" className="inline-flex min-h-11 items-center rounded-full bg-coral px-5 py-3 text-sm font-semibold text-white">
              {lang === 'es' ? 'Buscar en esta zona' : 'Search this area'}
            </button>
            <Link href={lang === 'es' ? `/real-estate/${slug}/` : `/es/bienes-raices/${slug}/`} hrefLang={lang === 'es' ? 'en' : 'es'} className="font-semibold text-sea underline">
              {lang === 'es' ? 'Read in English' : 'Leer en español'}
            </Link>
          </form>
        </header>

        <section className="space-y-5">
          <h2 className="text-2xl font-semibold">{copy.availableHeading}</h2>
          <p className="max-w-3xl leading-relaxed text-ink2">{available}</p>
          {items.length > 0 ? (
            <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((item, index) => (
                <li key={item.id} className="overflow-hidden rounded-2xl border border-line bg-white">
                  <Link href={`/listing/${item.id}/`} className="block h-full">
                    {item.image ? (
                      <img src={item.image} alt={`${item.type}${item.location ? ` in ${item.location}` : ''}, Dominican Republic, photo ${index + 1}`} className="h-40 w-full object-cover" />
                    ) : null}
                    <div className="space-y-1 p-4">
                      <h3 className="text-lg font-semibold leading-snug">{item.title}</h3>
                      <p className="text-sm text-ink2">{item.location ?? (lang === 'es' ? 'Ubicaci\u00f3n no publicada' : 'Location not published')}</p>
                      <p className="text-sm font-semibold text-ink">{[item.priceLabel, item.beds ? (lang === 'es' ? `${item.beds} hab.` : `${item.beds} bd`) : null].filter(Boolean).join(' · ')}</p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <div className="max-w-3xl space-y-4 rounded-2xl border border-line bg-white p-6">
              <h3 className="text-xl font-semibold">{lang === 'es' ? 'Pide una búsqueda a tu medida' : 'Request a match'}</h3>
              <p className="leading-relaxed text-ink2">
                {lang === 'es'
                  ? 'No mostramos una lista vacía. Cuéntanos qué buscas y el equipo hará el seguimiento.'
                  : 'We are not showing an empty list. Tell us what you want and the team will follow up.'}
              </p>
              <div className="flex flex-wrap gap-3">
                <Link href="/get-started/" className="inline-flex min-h-11 items-center rounded-full bg-coral px-5 py-3 text-sm font-semibold text-white">{lang === 'es' ? 'Empezar' : 'Get started'}</Link>
                <a href={WHATSAPP} className="inline-flex min-h-11 items-center rounded-full border border-line px-5 py-3 text-sm font-semibold">WhatsApp</a>
              </div>
            </div>
          )}
          <p><Link href={search} className="font-semibold text-sea underline">{lang === 'es' ? 'Abrir la búsqueda de esta zona' : 'Open the full search for this area'}</Link></p>
        </section>

        {copy.sections.map(section => (
          <section key={section.heading} className="max-w-3xl space-y-3">
            <h2 className="text-2xl font-semibold">{section.heading}</h2>
            {section.paragraphs.map(paragraph => <p key={paragraph.slice(0, 48)} className="leading-relaxed text-ink2">{paragraph}</p>)}
          </section>
        ))}

        <section className="max-w-3xl space-y-3">
          <h2 className="text-2xl font-semibold">{lang === 'es' ? 'Guías relacionadas' : 'Guides and tools'}</h2>
          <ul className="space-y-2">
            {articles.map(link => <li key={link.href}><Link href={link.href} className="font-semibold text-sea underline">{link.label}</Link></li>)}
          </ul>
        </section>

        <section className="max-w-3xl space-y-4">
          <h2 className="text-2xl font-semibold">{lang === 'es' ? 'Preguntas frecuentes' : `${copy.placeName} real estate FAQ`}</h2>
          {copy.faqs.map(faq => (
            <div key={faq.q}>
              <h3 className="text-lg font-semibold">{faq.q}</h3>
              <p className="mt-1 leading-relaxed text-ink2">{faq.a}</p>
            </div>
          ))}
        </section>

        <section className="max-w-3xl space-y-3">
          <h2 className="text-2xl font-semibold">{lang === 'es' ? 'Otras zonas' : 'Other areas'}</h2>
          <ul className="flex flex-wrap gap-x-4 gap-y-2">
            {other.map(page => (
              <li key={page.slug}><Link href={lang === 'es' ? `/es/bienes-raices/${page.slug}/` : `/real-estate/${page.slug}/`} className="font-semibold text-sea underline">{lang === 'es' ? page.es.placeName : page.en.placeName}</Link></li>
            ))}
            <li><Link href="/local-guides/" className="font-semibold text-sea underline">{lang === 'es' ? 'Guías locales' : 'Local guides'}</Link></li>
          </ul>
        </section>

        <section className="max-w-3xl space-y-4 rounded-2xl bg-ink px-6 py-8 text-white">
          <h2 className="text-2xl font-semibold">{lang === 'es' ? '¿Hablamos?' : 'Ready to talk?'}</h2>
          <p className="leading-relaxed text-white/80">{copy.cta}</p>
          <div className="flex flex-wrap gap-3">
            <a href={WHATSAPP} className="inline-flex min-h-11 items-center rounded-full bg-white px-5 py-3 text-sm font-semibold text-ink">WhatsApp</a>
            <Link href="/get-started/" className="inline-flex min-h-11 items-center rounded-full border border-white/40 px-5 py-3 text-sm font-semibold">{lang === 'es' ? 'Empezar' : 'Get started'}</Link>
          </div>
        </section>
      </article>
    </main>
  )
}
