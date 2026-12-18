import type { Metadata } from 'next'
import Link from 'next/link'
import Landing from '../views/Landing'
import { CabareteAreaLinks } from '../components/CabareteAreaGuide'
import { LOCATION_GUIDE_LINKS } from '../data/locationPages'
import { publicMetadata } from '../lib/seo'

const title = 'Dominican Republic Real Estate for Sale | I Love DR Realty'
const description = 'Verified Dominican Republic homes, condos, villas and land for sale. Bilingual team based in Cabarete, ROI calculator and buyer guides.'

export const metadata: Metadata = {
  ...publicMetadata({
    title,
    description,
    path: '/',
    languages: { en: '/', es: '/es/bienes-raices-republica-dominicana/', 'x-default': '/' },
  }),
  openGraph: {
    title,
    description,
    url: 'https://ilovedrrealty.com/',
    siteName: 'I Love DR Realty',
    locale: 'en_US',
    type: 'website',
    images: [{ url: 'https://ilovedrrealty.com/iLoveDRRealty_Dark.png', width: 1200, height: 630, alt: 'I Love DR Realty' }],
  },
}

const agentSchema = {
  '@context': 'https://schema.org',
  '@type': 'RealEstateAgent',
  name: 'I Love DR Realty',
  url: 'https://ilovedrrealty.com',
  logo: 'https://ilovedrrealty.com/iLoveDRRealty_Icon.png',
  description: 'Real estate assistance for buyers, sellers and renters in Cabarete and the Dominican Republic.',
  telephone: '+18096108094',
  email: 'ilovedrrealty@gmail.com',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Cabarete',
    addressRegion: 'Puerto Plata',
    addressCountry: 'DO',
  },
  areaServed: ['Cabarete', 'Sosúa', 'Puerto Plata', 'Samaná', 'Las Terrenas', 'Santiago', 'Punta Cana'].map(name => ({ '@type': 'City', name })),
  knowsLanguage: ['en', 'es'],
}

const faqs = [
  {
    q: 'Can foreigners buy property in the Dominican Republic?',
    a: 'Americans can generally acquire Dominican real estate, subject to applicable law and the rights attached to the particular parcel. Law 16-95 establishes national treatment for foreign investment, subject to its exceptions. Have independent counsel verify title before you commit funds.',
    href: '/article/can-americans-buy/',
  },
  {
    q: 'What are closing costs?',
    a: 'The general transfer charge is 3%. Use the actual tax basis and written quotes for attorney, notary and registration. A worked example in the closing costs guide is a budgeting aid, not the amount due on your purchase.',
    href: '/article/closing-costs-dr/',
  },
  {
    q: 'Which area is best to invest?',
    a: 'No single area fits every buyer. The Punta Cana rental guide shows how to separate measured occupancy and costs from assumptions, and the ROI calculator compares scenarios before you choose a coast or a city.',
    href: '/article/punta-cana-airbnb-roi/',
  },
]

export default function Page() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(agentSchema)
            .replace(/</g, '\\u003c')
            .replace(/>/g, '\\u003e')
            .replace(/&/g, '\\u0026'),
        }}
      />
      <Landing />
      <section className="mx-auto max-w-310 space-y-4 px-4 py-12 sm:px-6">
        <h2 className="text-2xl font-semibold text-ink">Dominican Republic real estate questions</h2>
        {faqs.map(faq => (
          <div key={faq.q}>
            <h3 className="text-lg font-semibold text-ink">{faq.q}</h3>
            <p className="mt-1 leading-relaxed text-ink2">{faq.a} <Link href={faq.href} className="font-semibold text-sea underline">Read the guide</Link></p>
          </div>
        ))}
        <ul className="flex flex-wrap gap-x-4 gap-y-2 pt-2">
          {LOCATION_GUIDE_LINKS.en.map(link => <li key={link.href}><Link href={link.href} className="font-semibold text-sea underline">{link.label}</Link></li>)}
          <li><Link href="/buying/" className="font-semibold text-sea underline">Buying guide</Link></li>
          <li><Link href="/calculator/" className="font-semibold text-sea underline">ROI calculator</Link></li>
          <li><Link href="/es/bienes-raices-republica-dominicana/" hrefLang="es" className="font-semibold text-sea underline">Español</Link></li>
        </ul>
      </section>
      <CabareteAreaLinks />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: faqs.map(faq => ({ '@type': 'Question', name: faq.q, acceptedAnswer: { '@type': 'Answer', text: faq.a } })),
      }).replace(/</g, '\\u003c') }} />
    </>
  )
}
