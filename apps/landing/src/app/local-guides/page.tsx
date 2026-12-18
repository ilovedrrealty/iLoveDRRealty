import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import Editorial from '../../views/Editorial'
import { LOCATION_GUIDE_LINKS } from '../../data/locationPages'
import { publicMetadata } from '../../lib/seo'

export const metadata: Metadata = publicMetadata({
  title: 'Dominican Republic Neighborhood and Area Guides',
  description: 'Area guides for Cabarete, Sosúa, Puerto Plata, Samaná, Las Terrenas, Santiago and Punta Cana: what each is like for buyers and residents.',
  path: '/local-guides/',
})

export default function LocalGuides() {
  return (
    <>
      <header className="mx-auto max-w-270 space-y-3 px-4 pt-10 sm:px-7">
        <h1 className="font-sans text-3xl font-bold tracking-tight text-ink sm:text-5xl">Local guides to buying in the Dominican Republic</h1>
        <nav aria-label="Area guides" className="flex flex-wrap gap-x-4 gap-y-2">
          {LOCATION_GUIDE_LINKS.en.map(link => <Link key={link.href} href={link.href} className="font-semibold text-sea underline">{link.label}</Link>)}
        </nav>
      </header>
      <Suspense fallback={null}><Editorial /></Suspense>
    </>
  )
}
