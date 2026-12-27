import type { Metadata } from 'next'
import { Suspense } from 'react'
import ProvinceExplorer from '../../../components/ProvinceExplorer'
import { publicMetadata } from '../../../lib/seo'

export const metadata: Metadata = publicMetadata({
  title: 'Mapa interactivo de República Dominicana | I Love DR Realty',
  description: 'Explora las 31 provincias y el Distrito Nacional. Compara población censal, superficie y densidad con sus fuentes, encuentra búsquedas de propiedades y profesionales, y comparte una provincia.',
  path: '/es/explore/', locale: 'es_DO',
  languages: { en: '/explore/', es: '/es/explore/', 'x-default': '/explore/' },
})

export default function ExploreDominicanRepublicPage() {
  return <Suspense fallback={<p role="status" className="mx-auto max-w-7xl px-6 py-12 text-ink2">Preparando el mapa de provincias…</p>}>
    <ProvinceExplorer locale="es" />
  </Suspense>
}
