'use client'
import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { PublicCitation } from '../api/publicAssistant'
import { PublicAssistantContact } from '../lib/publicAssistantContact'

export function useAssistantContactState(controller: PublicAssistantContact) {
  const [state, setState] = useState(controller.getSnapshot)
  useEffect(() => {
    const update = () => setState(controller.getSnapshot())
    const unsubscribe = controller.subscribe(update); update()
    return unsubscribe
  }, [controller])
  return state
}

export function RecordedContactRequest() {
  const { t } = useTranslation('public_assistant')
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => { heading.current?.focus() }, [])
  return <div role="status" className="space-y-3"><h3 ref={heading} tabIndex={-1} className="font-bold">{t('recorded')}</h3>
    <p>{t('delivery_unknown')}</p><p>{t('next_steps')}</p>
    <div className="flex flex-wrap gap-4 text-sm"><a className="underline" href="/search/">{t('explore_properties')}</a><a className="underline" href="/contact/">{t('contact_team')}</a></div>
  </div>
}

export default function AssistantContactReview({ controller, property, onEdit }: { controller: PublicAssistantContact; property: PublicCitation | null; onEdit: () => void }) {
  const { t } = useTranslation('public_assistant')
  const state = useAssistantContactState(controller)
  const [confirmed, setConfirmed] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const prepared = state.prepared
  useEffect(() => { setConfirmed(false) }, [prepared?.confirmation_token, state.stage])
  useEffect(() => { heading.current?.focus() }, [prepared?.confirmation_token])
  useEffect(() => {
    if (!prepared || !['review', 'uncertain'].includes(state.stage)) return
    const timer = setTimeout(controller.expire, Math.max(0, Math.min(600001, prepared.expires_at * 1000 - Date.now() + 1)))
    return () => clearTimeout(timer)
  }, [controller, prepared, state.stage])
  if (state.stage === 'preparing') return <p role="status">{t('preparing')}</p>
  if (state.stage === 'recorded') return <RecordedContactRequest />
  if (state.stage === 'recovery' || state.stage === 'expired' && state.attempted) return <div className="space-y-3"><p role="alert">{t('manual_recovery')}</p><a className="underline" href="/contact/">{t('contact_team')}</a></div>
  if (!prepared) return null
  return <div className="space-y-4 break-words">
    <h3 ref={heading} tabIndex={-1} className="font-bold">{t('review_heading')}</h3>
    <p className="text-sm">{t('review_language', { language: prepared.review.locale === 'es' ? 'Español' : 'English' })}</p>
    <dl className="space-y-2 text-sm">
      <div><dt className="font-semibold">{t('request_type')}</dt><dd>{t('intent_' + prepared.review.intent)}</dd></div>
      <div><dt className="font-semibold">{t('name')}</dt><dd>{prepared.review.name}</dd></div>
      {prepared.review.email ? <div><dt className="font-semibold">{t('email')}</dt><dd>{prepared.review.email}</dd></div> : null}
      {prepared.review.phone ? <div><dt className="font-semibold">{t('phone')}</dt><dd>{prepared.review.phone}</dd></div> : null}
      {prepared.review.message ? <div><dt className="font-semibold">{t('message')}</dt><dd className="whitespace-pre-wrap">{prepared.review.message}</dd></div> : null}
      {prepared.review.property_id && property?.listing_id === prepared.review.property_id ? <div><dt className="font-semibold">{t('property')}</dt><dd><a className="underline" href={property.url}>{property.label}</a></dd></div> : null}
    </dl>
    <p className="text-sm whitespace-pre-wrap">{prepared.review.consent_text}</p>
    {state.stage === 'uncertain' ? <p role="alert" className="text-sm">{t('unknown')}</p> : null}
    {state.issue === 'storage_unavailable' ? <p role="alert" className="text-sm">{t('storage_unavailable')}</p> : null}
    {state.stage === 'expired' ? <p role="alert" className="text-sm">{t('review_expired')}</p> : <>
      <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} disabled={state.stage === 'confirming'} onChange={event => setConfirmed(event.target.checked)} className="mt-1 shrink-0" /><span>{t('explicit_confirmation')}</span></label>
      <button type="button" disabled={!confirmed || state.stage === 'confirming'} onClick={() => { void controller.confirm(confirmed) }} className="w-full rounded-full bg-coral px-4 py-3 text-white disabled:opacity-50">{state.stage === 'confirming' ? t('confirming') : state.stage === 'uncertain' ? t('retry_same') : t('confirm')}</button>
      <p className="text-xs">{t('delivery_unknown')}</p>
    </>}
    {!state.attempted ? <button type="button" onClick={onEdit} className="underline">{t('edit')}</button> : null}
  </div>
}
