import type { Metadata } from 'next'
import Calculator from '../../views/Calculator'
import { publicMetadata } from '../../lib/seo'

export const metadata: Metadata = publicMetadata({
  title: 'Dominican Republic Real Estate ROI Calculator',
  description: 'Model Dominican Republic property returns with conservative, moderate and optimistic scenarios and 5-year projections.',
  path: '/calculator/',
})

const appSchema = {
  '@context': 'https://schema.org',
  '@type': 'WebApplication',
  name: 'Dominican Republic Real Estate ROI Calculator',
  applicationCategory: 'FinanceApplication',
  operatingSystem: 'Web',
  url: 'https://ilovedrrealty.com/calculator/',
}

export default function Page() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(appSchema) }} />
      <Calculator />
      <section className="mx-auto max-w-310 px-4 py-12 sm:px-7">
        <h2 className="text-2xl font-semibold text-ink">How the calculator works</h2>
        <p className="mt-3 max-w-3xl leading-relaxed text-ink2">Enter the price, financing and income assumptions you want to test. The tool compares the rental scenario you select with all-cash, higher-leverage and tax-relief cases, and it draws a 5-year cash flow projection from those inputs. Results are illustrations, not a promised return.</p>
      </section>
    </>
  )
}
