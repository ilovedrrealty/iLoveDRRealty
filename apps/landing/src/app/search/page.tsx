import type { Metadata } from 'next'
import Link from 'next/link'
import { Suspense } from 'react'
import Search from '../../views/Search'
import { LOCATION_GUIDE_LINKS } from '../../data/locationPages'
import { publicMetadata } from '../../lib/seo'

const title = 'Search Dominican Republic Properties for Sale or Rent'
const description = 'Filter verified Dominican Republic listings by location, type, price and purpose: homes, condos, villas and land in Cabarete, Punta Cana and more.'

export const metadata: Metadata = publicMetadata({ title, description, path: '/search/' })

const types = ['Villa', 'Apartment', 'Condo', 'Land', 'Commercial']

export default function Page() {
  return (
    <>
      <section className="mx-auto max-w-310 space-y-4 px-4 pt-8 sm:px-6">
        <h1 className="font-sans text-3xl font-semibold leading-tight text-ink sm:text-5xl">Search Dominican Republic properties for sale and rent</h1>
        <p className="max-w-3xl leading-relaxed text-ink2">
          Search verified homes, condos, villas and land for sale or rent across the Dominican Republic. Filter by location, property type, price and bedrooms, then open a listing our team reviewed before it went live. Prices are subject to change. Cabarete, Sosúa and Puerto Plata are on the north coast. Samaná and Las Terrenas share a peninsula guide. Santiago is the country’s second city, and Punta Cana is the main resort market. Each area guide below opens with that place in mind. Type shortcuts use this same search page, and filtered addresses keep this page as their canonical URL.
        </p>
        <h2 className="text-2xl font-semibold text-ink">Browse by location</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-2">
          {LOCATION_GUIDE_LINKS.en.map(link => <li key={link.href}><Link href={link.href} className="font-semibold text-sea underline">{link.label}</Link></li>)}
        </ul>
        <h2 className="text-2xl font-semibold text-ink">Browse by property type</h2>
        <ul className="flex flex-wrap gap-x-4 gap-y-2">
          {types.map(type => <li key={type}><Link href={`/search/?type=${type}`} className="font-semibold text-sea underline">{type}</Link></li>)}
        </ul>
      </section>
      <Suspense>
        <Search />
      </Suspense>
    </>
  )
}
