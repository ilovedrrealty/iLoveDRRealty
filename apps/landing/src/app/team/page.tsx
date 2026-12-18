import type { Metadata } from 'next'
import Team from '../../views/Team'
import { publicMetadata } from '../../lib/seo'

export const metadata: Metadata = publicMetadata({
  title: 'Our Bilingual Real Estate Team in Cabarete, DR',
  description: 'Meet the bilingual agents and advisors at I Love DR Realty, based in Cabarete and serving buyers across the Dominican Republic.',
  path: '/team/',
})

export default function Page() {
  return <Team />
}
