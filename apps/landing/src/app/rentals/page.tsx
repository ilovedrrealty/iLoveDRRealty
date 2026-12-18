import type { Metadata } from 'next'
import Rentals from '../../views/Rentals'
import { publicMetadata } from '../../lib/seo'

export const metadata: Metadata = publicMetadata({
  title: 'Dominican Republic Rentals: Apartments, Villas, Homes',
  description: 'Find Dominican Republic rentals by location, type, price and bedrooms. Long-term and vacation options with bilingual local support.',
  path: '/rentals/',
})

export default function Page() {
  return <Rentals />
}
