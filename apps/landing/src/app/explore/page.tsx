import type { Metadata } from 'next'
import { Suspense } from 'react'
import ProvinceExplorer from '../../components/ProvinceExplorer'
import { publicMetadata } from '../../lib/seo'

export const metadata: Metadata = publicMetadata({
  title: 'Dominican Republic Interactive Map | I Love DR Realty',
  description: 'Explore 31 provinces and the National District. Compare sourced census population, area and density, discover local property search and professionals, and share a province.',
  path: '/explore/',
  languages: { en: '/explore/', es: '/es/explore/', 'x-default': '/explore/' },
})

export default function ExploreDominicanRepublicPage() {
  return <Suspense fallback={<p role="status" className="mx-auto max-w-7xl px-6 py-12 text-ink2">Preparing the province map…</p>}>
    <ProvinceExplorer locale="en" />
  </Suspense>
}
