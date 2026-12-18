import { Suspense } from 'react'
import type { Metadata } from 'next'
import GetStarted from '../../views/GetStarted'

import { publicMetadata } from '../../lib/seo'

export const metadata: Metadata = publicMetadata({
  title: 'Buy, Sell or Rent in the Dominican Republic | Get Started',
  description: 'Tell us if you want to buy, sell or rent in the Dominican Republic. Share your contact details and plans and we will follow up.',
  path: '/get-started/',
})

export default function Page() {
  return (
    <>
      <h1 className="mx-auto max-w-5xl px-4 pt-8 text-3xl font-bold tracking-tight text-ink sm:px-7">Buy, sell or rent in the Dominican Republic</h1>
      <Suspense><GetStarted /></Suspense>
    </>
  )
}
