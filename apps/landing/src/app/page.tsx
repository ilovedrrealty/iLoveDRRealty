import type { Metadata } from 'next'
import Landing from '../views/Landing'
import { CabareteAreaLinks } from '../components/CabareteAreaGuide'

export const metadata: Metadata = {
  title: 'Cabarete Real Estate: Buy, Sell & Rent in the DR',
  description: 'Explore homes, villas, condos and land for sale or rent in Cabarete, Sosúa and Puerto Plata, Dominican Republic. Connect with our bilingual real estate team.',
  alternates: { canonical: '/' },
  openGraph: {
    title: 'Cabarete Real Estate: Buy, Sell & Rent in the DR',
    description: 'Explore property for sale and rent in Cabarete, Sosúa and Puerto Plata with I Love DR Realty.',
    url: 'https://ilovedrrealty.com/',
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
  areaServed: [
    { '@type': 'Place', name: 'Cabarete, Puerto Plata' },
    { '@type': 'Place', name: 'Sosúa, Puerto Plata' },
    { '@type': 'Country', name: 'Dominican Republic' },
  ],
  knowsLanguage: ['en', 'es'],
}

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
      <CabareteAreaLinks />
    </>
  )
}
