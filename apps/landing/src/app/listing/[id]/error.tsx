'use client'

import Link from 'next/link'
import { useTranslation } from 'react-i18next'

export default function ListingReadError({ reset }: { reset: () => void }) {
  const { t } = useTranslation('property_detail')
  return (
    <section className="mx-auto max-w-310 px-4 py-12 sm:px-6">
      <h1 className="text-3xl font-semibold text-ink">{t('load_error.heading')}</h1>
      <p role="alert" className="mt-4 text-ink2">{t('load_error.description')}</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" onClick={reset} className="min-h-11 rounded-full bg-coral px-5 py-3 font-semibold text-white">{t('load_error.retry')}</button>
        <Link href="/search/" className="inline-flex min-h-11 items-center rounded-full border border-line px-5 py-3 font-semibold text-sea">{t('back')}</Link>
      </div>
    </section>
  )
}
