import type { Metadata } from 'next'
import CabareteAreaGuide from '../../components/CabareteAreaGuide'

export const metadata: Metadata = {
  title: 'Cabarete Real Estate: Homes for Sale & Rent',
  description: 'Find homes, villas, condos, apartments and land in Cabarete, Puerto Plata. Explore buying, selling and rental options with I Love DR Realty.',
  alternates: {
    canonical: '/real-estate/cabarete/',
    languages: { en: '/real-estate/cabarete/', es: '/es/bienes-raices/cabarete/', 'x-default': '/real-estate/cabarete/' },
  },
  openGraph: {
    title: 'Cabarete Real Estate: Homes for Sale & Rent',
    description: 'Explore Cabarete properties for sale and rent and connect with our bilingual real estate team.',
    url: 'https://ilovedrrealty.com/cabarete-real-estate/',
    locale: 'en_US',
  },
}

export default function Page() { return <CabareteAreaGuide language="en" /> }
