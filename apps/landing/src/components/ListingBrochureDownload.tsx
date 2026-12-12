"use client";

import { Download } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { fetchListingById } from '../api/listings'
import { propertyDealContext } from '../lib/propertyDeal'

export function ListingBrochureDownload({ listingId }: { listingId: string }) {
  const { t, i18n } = useTranslation('property_deal')
  const [working, setWorking] = useState(false)
  const [error, setError] = useState(false)
  const [kind, setKind] = useState<'basic' | 'detailed'>('basic')
  const active = useRef<AbortController | null>(null)
  const alive = useRef(true)
  useEffect(() => { alive.current = true; return () => { alive.current = false; active.current?.abort() } }, [listingId])

  async function download() {
    if (active.current) return
    const controller = new AbortController()
    active.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 120_000)
    const locale = i18n.language.startsWith('es') ? 'es' : 'en'
    const translate = i18n.getFixedT(locale, 'property_deal')
    setWorking(true)
    setError(false)
    try {
      // Repeat the public detail read so a withdrawn or updated listing is
      // never exported from an earlier client render.
      const listing = await fetchListingById(listingId, controller.signal)
      if (controller.signal.aborted) return
      const context = propertyDealContext(listingId, listing)
      if (!context) throw new Error('Listing brochure unavailable')
      const brochure = await import('../lib/propertyPdf')
      const bytes = await brochure.createPropertyPdf(context, kind, locale, translate, controller.signal)
      if (!controller.signal.aborted && alive.current) brochure.savePropertyPdf(bytes, context.facts.id, kind, locale)
    } catch {
      if (alive.current) setError(true)
    } finally {
      window.clearTimeout(timeout)
      active.current = null
      if (alive.current) setWorking(false)
    }
  }

  return <div className="mt-3">
    <label className="block text-xs font-semibold text-ink2">
      {t('pdf.type')}
      <select data-testid="property-pdf-format" value={kind} disabled={working} onChange={event => setKind(event.target.value as 'basic' | 'detailed')}
        className="mt-1 min-h-11 w-full rounded-lg border border-line bg-white px-3 text-sm">
        <option value="basic">{t('pdf.basic')}</option><option value="detailed">{t('pdf.detailed')}</option>
      </select>
    </label>
    <button data-testid="property-pdf-download" type="button" onClick={download} disabled={working} aria-busy={working}
      className="mt-2 flex min-h-11 w-full items-center justify-center gap-2 rounded-full border border-line px-3 py-2 text-sm font-semibold text-sea hover:bg-paper2 disabled:opacity-60">
      <Download size={15} aria-hidden="true" />
      {t(working ? 'pdf.preparing' : 'pdf.download')}
    </button>
    {working && <button type="button" className="mt-2 min-h-10 text-sm underline" onClick={() => active.current?.abort()}>{t('cancel')}</button>}
    {error && <p role="alert" className="mt-2 text-sm text-ink2">{t('pdf.error')}</p>}
  </div>
}
