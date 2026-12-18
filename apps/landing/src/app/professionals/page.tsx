import type { Metadata } from 'next'
import { Suspense } from 'react'
import Professionals from '../../views/Professionals'

import { publicMetadata } from '../../lib/seo'

export const metadata: Metadata = publicMetadata({
  title: 'DR Professionals Directory: Property Services',
  description: 'Join the DR Professionals network for Dominican Republic property services. Learn how to create a profile and sign in to search approved professionals.',
  path: '/professionals/',
})

export default function Page() {
  return <Suspense><Professionals /></Suspense>
}
