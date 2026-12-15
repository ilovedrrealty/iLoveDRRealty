"use client"
import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { PhoneInput } from 'react-international-phone'
import { isValidPhoneNumber } from 'libphonenumber-js'
import { viewingIdentity, submitViewingRequest } from '../api/viewingRequests'
import { inquiryTracking, preparePropertyInquiry } from '../api/inquiries'
import { ViewingRequestAttempt, ViewingRequestError, viewingDigest, preferredViewingTime, type ViewingPayload } from '../lib/viewingRequest'

type Identity = { kind: 'checking' | 'guest' | 'unavailable' | 'blocked' } | { kind: 'profile'; id: string }
export default function ViewingRequest({ listingId, title, itineraryUrl }: { listingId: string; title: string; itineraryUrl: string | null }) {
  const { t, i18n } = useTranslation('viewing_request')
  const locale = i18n.resolvedLanguage?.startsWith('es') ? 'es' : 'en'
  const [identity, setIdentity] = useState<Identity>({ kind: 'checking' })
  const [open, setOpen] = useState(false), [busy, setBusy] = useState(false)
  const [status, setStatus] = useState(''), [saved, setSaved] = useState(false)
  const [name, setName] = useState(''), [email, setEmail] = useState(''), [phone, setPhone] = useState('')
  const [dialCode, setDialCode] = useState('1')
  const [note, setNote] = useState(''), [consent, setConsent] = useState(false)
  const [mode, setMode] = useState(''), [time, setTime] = useState('')
  const priorScope = useRef<string | null>(null)
  const epoch = useRef(0), writing = useRef(false), mounted = useRef(false), trigger = useRef<HTMLButtonElement>(null)
  const dialog = useRef<HTMLDivElement>(null), nameInput = useRef<HTMLInputElement>(null)
  const id = useId()
  async function refresh() {
    if (!mounted.current) return
    const current = ++epoch.current
    setIdentity({ kind: 'checking' }); setOpen(false); setStatus(''); setSaved(false)
    try {
      const actual = await viewingIdentity()
      if (mounted.current && current === epoch.current) {
        const nextScope = actual ? 'profile:' + actual.id : 'guest'
        if (priorScope.current !== null && priorScope.current !== nextScope) {
          setName(''); setEmail(''); setPhone(''); setNote(''); setConsent(false); setMode(''); setTime('')
        }
        priorScope.current = nextScope
        setIdentity(actual ? { kind: 'profile', id: actual.id } : { kind: 'guest' })
      }
    } catch (error) {
      if (mounted.current && current === epoch.current) setIdentity({ kind: error instanceof ViewingRequestError && error.code === 'access' ? 'blocked' : 'unavailable' })
    }
  }
  useEffect(() => {
    mounted.current = true
    void refresh()
    // Retire the visible actor immediately, even while the old POST settles.
    // Its opaque recovery record stays in its original account scope.
    const recheck = () => { void refresh() }
    window.addEventListener('focus', recheck)
    window.addEventListener('pageshow', recheck)
    window.addEventListener('ildr:auth-changed', recheck)
    return () => { mounted.current = false; epoch.current++; window.removeEventListener('focus', recheck); window.removeEventListener('pageshow', recheck); window.removeEventListener('ildr:auth-changed', recheck) }
  }, [listingId])
  const scope = identity.kind === 'profile' ? 'profile:' + identity.id : identity.kind === 'guest' ? 'guest' : null
  const attempt = useMemo(() => scope ? new ViewingRequestAttempt(scope, listingId, () => window.sessionStorage,
    submitViewingRequest, viewingDigest, () => window.crypto.randomUUID()) : null, [scope, listingId])
  useEffect(() => {
    if (!attempt) return
    try { const prior = attempt.saved(); setSaved(!!prior?.receipt); if (prior && !prior.receipt) setStatus('recover') }
    catch { setStatus('unavailable') }
  }, [attempt])
  useEffect(() => {
    if (!open) return
    nameInput.current?.focus()
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { setOpen(false); trigger.current?.focus() }
      if (event.key === 'Tab') {
        const controls = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),a[href]') ?? [])
        const first = controls[0], last = controls[controls.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
      }
    }
    document.addEventListener('keydown', key); return () => document.removeEventListener('keydown', key)
  }, [open])
  async function submit(event?: FormEvent) {
    event?.preventDefault()
    if (!attempt || writing.current || saved) return
    let payload: ViewingPayload
    try {
      const tracking = { ...inquiryTracking('property_inquiry', locale, 'general', true), page_path: `/listing/${listingId.toLowerCase()}/` }
      if (identity.kind === 'profile') payload = { listing_id: listingId, contact_source: 'profile', profile_user_id: identity.id, tracking }
      else {
        const contact = preparePropertyInquiry({ name, email, phone, message: note, contactConsent: consent }, dialCode, isValidPhoneNumber)
        if (contact.issue) throw new ViewingRequestError('invalid', true)
        payload = { listing_id: listingId, contact_source: 'guest', tracking, name: contact.name,
          ...(contact.email ? { email: contact.email } : {}), ...(contact.phone ? { phone: contact.phone } : {}),
          ...(contact.message ? { note: contact.message } : {}), ...(mode ? { mode: mode as 'in_person' | 'virtual' } : {}),
          ...(time ? { preferred_at: preferredViewingTime(time) } : {}) }
      }
    } catch { setStatus('invalid'); return }
    writing.current = true; setBusy(true); setStatus('')
    const current = epoch.current
    try {
      if (identity.kind === 'profile') {
        const actual = await viewingIdentity()
        if (!mounted.current || current !== epoch.current) return
        if (!actual || actual.id !== identity.id) throw new ViewingRequestError('access')
      }
      await attempt.submit(payload)
      if (mounted.current && current === epoch.current) { setSaved(true); setStatus('received') }
    } catch (error) {
      if (mounted.current && current === epoch.current) setStatus(error instanceof ViewingRequestError ? error.code : 'unknown')
    } finally {
      // Do not unlock a second actor until the actual old request has settled.
      writing.current = false
      if (mounted.current) {
        setBusy(false)
        if (current !== epoch.current) void refresh()
      }
    }
  }
  const blocked = identity.kind === 'checking' || identity.kind === 'unavailable' || identity.kind === 'blocked' || status === 'unavailable' || status === 'access'
  const field = 'w-full min-w-0 rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink'
  return <section className="mt-4 space-y-2">
    <p className="text-xs leading-relaxed text-ink2">{t(identity.kind === 'profile' ? 'profile_consent' : 'intro')}</p>
    <button ref={trigger} type="button" disabled={busy || blocked || saved} onClick={() => { if (identity.kind === 'profile') void submit(); else setOpen(true) }}
      className="flex min-h-11 w-full items-center justify-center rounded-full border border-line px-3 py-2 text-sm font-semibold text-sea disabled:opacity-60">
      {saved ? t('received') : busy || identity.kind === 'checking' ? t('working') : identity.kind === 'profile' ? t('profile_send') : t('open')}
    </button>
    {status && status !== 'received' ? <p role="status" className="text-xs leading-relaxed">{t('states.' + status)}</p> : null}
    {identity.kind === 'unavailable' || identity.kind === 'blocked' || status === 'access' ? <button type="button" onClick={() => void refresh()} className="text-sm underline">{t('refresh')}</button> : null}
    <p className="text-xs leading-relaxed text-ink2">{t('pending')}</p>
    {itineraryUrl ? <a href={itineraryUrl} className="text-xs underline">{t('itinerary')}</a> : null}
    {open ? <div className="fixed inset-0 z-[999999999] flex items-center justify-center bg-black/40 p-4" onClick={event => { if (event.target === event.currentTarget) { setOpen(false); trigger.current?.focus() } }}>
      <div ref={dialog} role="dialog" aria-modal="true" aria-labelledby={id + '-title'} className="max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-2xl bg-white p-5 shadow-xl">
        <div className="flex items-start justify-between gap-3"><h2 id={id + '-title'} className="text-lg font-bold">{t('open')}</h2><button type="button" onClick={() => { setOpen(false); trigger.current?.focus() }} aria-label={t('close')} className="min-h-11 min-w-11">×</button></div>
        <p className="mb-4 break-words font-semibold">{title}</p>
        {saved ? <p role="status">{t('received')} {t('pending')}</p> : <form onSubmit={submit} className="space-y-3">
          <label className="block text-sm">{t('name')}<input ref={nameInput} autoComplete="name" className={field} maxLength={200} required value={name} disabled={busy} onChange={e => setName(e.target.value)} /></label>
          <label className="block text-sm">{t('email')}<input type="email" autoComplete="email" className={field} maxLength={254} value={email} disabled={busy} onChange={e => setEmail(e.target.value)} /></label>
          <label htmlFor={id + '-phone'} className="block text-sm">{t('phone')}<PhoneInput defaultCountry="do" allowMaskOverflow inputProps={{ id: id + '-phone', autoComplete: 'tel' }} value={phone} disabled={busy} onChange={(value, meta) => { setPhone(value); setDialCode(meta.country.dialCode) }} inputStyle={{ width: '100%' }} /></label>
          <p className="text-xs">{t('contact_help')}</p>
          <label className="block text-sm">{t('mode')}<select className={field} value={mode} disabled={busy} onChange={e => setMode(e.target.value)}><option value="">{t('no_preference')}</option><option value="in_person">{t('in_person')}</option><option value="virtual">{t('virtual')}</option></select></label>
          <label className="block text-sm">{t('time')}<input type="datetime-local" className={field} value={time} disabled={busy} onChange={e => setTime(e.target.value)} /></label>
          <label className="block text-sm">{t('note')}<textarea className={field} maxLength={1000} value={note} disabled={busy} onChange={e => setNote(e.target.value)} /></label>
          <label className="flex items-start gap-2 text-xs leading-relaxed"><input type="checkbox" checked={consent} required disabled={busy} onChange={e => setConsent(e.target.checked)} className="mt-1" />{t('consent')}</label>
          {status ? <p role="status" className="text-sm">{t('states.' + status)}</p> : null}
          <p className="text-xs">{t('pending')}</p><button type="submit" disabled={busy} className="min-h-11 w-full rounded-full bg-coral px-4 py-3 font-semibold text-white disabled:opacity-60">{busy ? t('working') : t('send')}</button>
        </form>}
      </div>
    </div> : null}
  </section>
}
