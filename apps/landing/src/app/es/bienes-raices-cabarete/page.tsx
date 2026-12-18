import type { Metadata } from 'next'
import CabareteAreaGuide from '../../../components/CabareteAreaGuide'
import EsLangSync from '../../../components/EsLangSync'

export const metadata: Metadata = {
  title: 'Bienes raíces en Cabarete: venta y alquiler',
  description: 'Explora casas, villas, apartamentos y terrenos en Cabarete, Puerto Plata. Compra, vende o alquila con orientación de I Love DR Realty.',
  alternates: {
    canonical: '/es/bienes-raices/cabarete/',
    languages: { en: '/real-estate/cabarete/', es: '/es/bienes-raices/cabarete/', 'x-default': '/real-estate/cabarete/' },
  },
  openGraph: {
    title: 'Bienes raíces en Cabarete: venta y alquiler',
    description: 'Propiedades en venta y alquiler en Cabarete, República Dominicana, con atención en español e inglés.',
    url: 'https://ilovedrrealty.com/es/bienes-raices-cabarete/',
    locale: 'es_DO',
  },
}

export default function Page() { return <><EsLangSync /><CabareteAreaGuide language="es" /></> }
