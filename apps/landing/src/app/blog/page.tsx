import type { Metadata } from 'next'
import Link from 'next/link'
import Blog from '../../views/Blog'
import { LOCATION_GUIDE_LINKS } from '../../data/locationPages'
import { publicMetadata } from '../../lib/seo'

export const metadata: Metadata = publicMetadata({
  title: 'Dominican Republic Real Estate Guides & Resources',
  description: 'Guides for buying, investing and living in the Dominican Republic: closing costs, foreign buyer rules, rental ROI and local market insights.',
  path: '/blog/',
})

export default function Page() {
  return (
    <>
      <Blog />
      <section className="mx-auto max-w-310 px-4 py-8 sm:px-7">
        <h2 className="text-2xl font-semibold text-ink">Area guides</h2>
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {LOCATION_GUIDE_LINKS.en.map(link => (
            <li key={link.href}><Link href={link.href} className="font-semibold text-sea underline">{link.label}</Link></li>
          ))}
          {LOCATION_GUIDE_LINKS.es.map(link => (
            <li key={link.href}><Link href={link.href} hrefLang="es" className="font-semibold text-sea underline">{link.label}</Link></li>
          ))}
        </ul>
      </section>
    </>
  )
}
