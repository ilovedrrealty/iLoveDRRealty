import type { Metadata } from 'next'
import Link from 'next/link'
import Buying from '../../views/Buying'
import { LOCATION_GUIDE_LINKS } from '../../data/locationPages'
import { publicMetadata } from '../../lib/seo'

export const metadata: Metadata = publicMetadata({
  title: 'Buying Property in the Dominican Republic | 2026 Guide',
  description: 'How to buy property in the Dominican Republic: the process, legal steps, closing costs and why local bilingual guidance matters.',
  path: '/buying/',
})

export default function Page() {
  return (
    <>
      <Buying />
      <section className="mx-auto max-w-275 space-y-8 px-4 py-12 sm:px-7">
        <div className="max-w-3xl space-y-3">
          <h2 className="text-2xl font-semibold text-ink">Can foreigners buy property in the Dominican Republic?</h2>
          <p className="leading-relaxed text-ink2">Americans can generally acquire Dominican real estate, subject to applicable law and the rights attached to the particular parcel. Law 16-95 establishes national treatment for foreign investment, subject to its exceptions, so a US citizen or other foreigner should still have independent counsel confirm the title. <Link href="/article/can-americans-buy/" className="font-semibold text-sea underline">Read the foreign buyer guide</Link>.</p>
        </div>
        <div className="max-w-3xl space-y-3">
          <h2 className="text-2xl font-semibold text-ink">Closing costs at a glance</h2>
          <p className="leading-relaxed text-ink2">The general transfer charge is 3%. Confirm the assessed basis, attorney and notary quotes, and any approved relief before you budget a purchase. <Link href="/article/closing-costs-dr/" className="font-semibold text-sea underline">See the closing costs breakdown</Link> and <Link href="/calculator/" className="font-semibold text-sea underline">run the ROI calculator</Link>.</p>
        </div>
        <ul className="flex flex-wrap gap-x-4 gap-y-2">
          {LOCATION_GUIDE_LINKS.en.map(link => <li key={link.href}><Link href={link.href} className="font-semibold text-sea underline">{link.label}</Link></li>)}
          <li><Link href="/es/bienes-raices-republica-dominicana/" hrefLang="es" className="font-semibold text-sea underline">Español</Link></li>
        </ul>
      </section>
    </>
  )
}
