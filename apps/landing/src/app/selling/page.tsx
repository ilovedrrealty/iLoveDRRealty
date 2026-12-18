import type { Metadata } from 'next'
import Selling from '../../views/Selling'
import { publicMetadata } from '../../lib/seo'

export const metadata: Metadata = publicMetadata({
  title: 'Sell Your Property in the Dominican Republic | I Love DR',
  description: 'List your Dominican Republic home, condo, villa or land with a bilingual team that handles paperwork and reaches buyers worldwide.',
  path: '/selling/',
})

export default function Page() {
  return <Selling />
}
