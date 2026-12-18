import type { Metadata } from 'next'
import { Suspense } from 'react'
import Contact from '../../views/Contact'
import { publicMetadata } from '../../lib/seo'

const title = 'Contact I Love DR Realty | Cabarete, Dominican Republic'
const description = 'Reach I Love DR Realty by WhatsApp, email or phone at (809) 610-8094. English and Spanish, replies within 24 hours.'

export const metadata: Metadata = publicMetadata({ title, description, path: '/contact/' })

const contactSchema = {
  '@context': 'https://schema.org',
  '@type': 'RealEstateAgent',
  name: 'I Love DR Realty',
  url: 'https://ilovedrrealty.com/contact/',
  telephone: '+18096108094',
  email: 'ilovedrrealty@gmail.com',
  address: {
    '@type': 'PostalAddress',
    addressLocality: 'Cabarete',
    addressRegion: 'Puerto Plata',
    addressCountry: 'DO',
  },
  contactPoint: {
    '@type': 'ContactPoint',
    telephone: '+18096108094',
    email: 'ilovedrrealty@gmail.com',
    contactType: 'customer support',
    availableLanguage: ['English', 'Spanish'],
    areaServed: 'DO',
  },
}

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(contactSchema) }} />
      <Suspense>
        <Contact />
      </Suspense>
    </>
  )
}
