'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import Link from 'next/link'
import { useTranslation } from 'react-i18next'
import { X, Home, TrendingUp, KeyRound } from 'lucide-react'
import { PhoneInput } from 'react-international-phone'
import { isValidPhoneNumber } from 'libphonenumber-js'
import 'react-international-phone/style.css'
import { submitContactLead, type LeadSubmissionAttempt } from '../api/inquiries'
import AssistantContactReview, { RecordedContactRequest } from './AssistantContactReview'
import type { PublicCitation } from '../api/publicAssistant'
import type { AssistantContactState, PublicAssistantContact } from '../lib/publicAssistantContact'

const STORAGE_KEY = 'lead_modal_dismissed'

interface LeadCaptureModalProps {
  open: boolean
  onClose: () => void
  initialTab?: 'buyer' | 'seller' | 'renter'
  assistant?: { controller: PublicAssistantContact; state: AssistantContactState; property: PublicCitation | null }
  onClearProperty?: () => void
}

export default function LeadCaptureModal({ open, onClose, initialTab = 'buyer', assistant, onClearProperty }: LeadCaptureModalProps) {
  const { t, i18n } = useTranslation('lead_capture')
  const { t: assistantText } = useTranslation('public_assistant')
  const [tab, setTab] = useState<'buyer' | 'seller' | 'renter'>('buyer')
  const [form, setForm] = useState({ name: '', email: '', phone: '', message: '' })
  const [sending, setSending] = useState(false)
  const [ordinaryStage, setOrdinaryStage] = useState<'idle' | 'pending' | 'unknown' | 'recorded'>('idle')
  const ordinaryStageRef = useRef(ordinaryStage)
  const [error, setError] = useState('')
  const [dialCode, setDialCode] = useState('1')
  const [consent, setConsent] = useState(false)
  const submitting = useRef(false)
  const attempt = useRef<LeadSubmissionAttempt>({})
  const action = useRef(0)
  const dialog = useRef<HTMLDivElement>(null)
  const source = useRef({ open, controller: assistant?.controller ?? null, property: assistant?.property?.listing_id ?? null, generation: 0 })
  if (source.current.open !== open || source.current.controller !== (assistant?.controller ?? null)
      || source.current.property !== (assistant?.property?.listing_id ?? null)) {
    source.current = { open, controller: assistant?.controller ?? null, property: assistant?.property?.listing_id ?? null, generation: source.current.generation + 1 }
  }
  const ordinaryLocked = ordinaryStage !== 'idle'
  function ordinary(value: typeof ordinaryStage) { ordinaryStageRef.current = value; setOrdinaryStage(value) }
  useEffect(() => () => { source.current.generation += 1; source.current.open = false }, [])
  useEffect(() => {
    const controller = assistant?.controller
    if (!controller) return
    return () => {
      controller.retire()
      // Preparing a review cannot execute a lead. Release only that transient
      // source's busy state; an ordinary pending/unknown attempt stays locked.
      if (ordinaryStageRef.current === 'idle') {
        action.current += 1; submitting.current = false
        if (source.current.open) setSending(false)
      }
    }
  }, [assistant?.controller, assistant?.property?.listing_id])
  useEffect(() => {
    if (open) {
      setTab(initialTab)
      if (ordinaryStageRef.current === 'idle' && !submitting.current) setSending(false)
    }
  }, [open, initialTab])
  useEffect(() => {
    if (!assistant || assistant.state.attempted || ordinaryStageRef.current !== 'idle') return
    assistant.controller.retire()
    setForm({ name: '', email: '', phone: '', message: '' }); setConsent(false); setError('')
  }, [i18n.language, assistant?.controller, assistant?.property?.listing_id])
  useEffect(() => {
    if (!open || !assistant) return
    const before = document.activeElement
    dialog.current?.querySelector<HTMLElement>('button, input')?.focus()
    const key = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); handleClose(); return }
      if (event.key !== 'Tab') return
      const controls = Array.from(dialog.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], input:not([disabled]), textarea:not([disabled])') ?? [])
      const first = controls[0], last = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    document.addEventListener('keydown', key)
    return () => { document.removeEventListener('keydown', key); if (before instanceof HTMLElement) before.focus() }
  }, [open, Boolean(assistant)])

  function editAssistant() { assistant?.controller.edit() }

  function handleClose() {
    source.current.generation += 1; source.current.open = false
    assistant?.controller.retire()
    if (ordinaryStageRef.current === 'recorded') { ordinary('idle'); attempt.current = {} }
    if (ordinaryStageRef.current === 'idle') {
      action.current += 1; submitting.current = false; setSending(false)
      if (assistant) { setForm({ name: '', email: '', phone: '', message: '' }); setConsent(false); setError('') }
    }
    onClose()
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (submitting.current || ordinaryStageRef.current !== 'idle' || !source.current.open
        || source.current.controller !== (assistant?.controller ?? null)
        || source.current.property !== (assistant?.property?.listing_id ?? null)) return
    setError('')
    if (!form.name.trim()) { setError(t('error_name')); return }
    const digits = form.phone.replace(/\D/g, '')
    const phone = digits && digits !== dialCode ? form.phone : undefined
    if (!phone && !form.email.trim()) { setError(t('error_contact')); return }
    if (phone && !isValidPhoneNumber(phone)) { setError(t('error_phone')); return }
    if (!consent) { setError(t('error_consent')); return }
    submitting.current = true
    setSending(true)
    const operation = ++action.current, owner = source.current.generation, originalAttempt = attempt.current
    const current = () => action.current === operation && source.current.generation === owner && source.current.open
    try {
      if (assistant) {
        await assistant.controller.prepare(i18n.language.startsWith('es') ? 'es' : 'en', {
          intent: assistant.property ? 'property_inquiry' : tab === 'seller' ? 'sell' : tab === 'renter' ? 'rent' : 'buy',
          name: form.name.trim(), email: form.email.trim() || null, phone: phone || null,
          message: form.message.trim() || null, property_id: assistant.property?.listing_id ?? null, contact_consent: true,
        })
        return
      }
      ordinary('pending')
      const receipt = await submitContactLead({
        tab, interest: tab === 'buyer' ? 'Buying a property' : tab === 'renter' ? 'Renting a property' : 'Selling a property',
        name: form.name.trim(),
        email: form.email.trim(),
        phone,
        message: form.message || undefined,
        form: 'lead_popup', locale: i18n.language.startsWith('es') ? 'es' : 'en',
        contactConsent: consent, attempt: attempt.current,
      })
      if (!receipt || !/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(receipt.id) || typeof receipt.status !== 'string') throw new Error('Unconfirmed receipt')
      if (attempt.current !== originalAttempt || action.current !== operation) return
      // This resolves the original request, never a newer form's success state.
      ordinary('recorded')
      if (current()) setForm({ name: '', email: '', phone: '', message: '' })
      try { sessionStorage.setItem(STORAGE_KEY, '1') } catch { /* accepted inquiry stays successful */ }
    } catch {
      if (!assistant && attempt.current === originalAttempt && action.current === operation) ordinary('unknown')
      else if (current()) setError(t('error_submit'))
    } finally {
      if (action.current === operation) { submitting.current = false; if (current() || ordinaryStageRef.current !== 'idle') setSending(false) }
    }
  }

  if (!open) return null

  return (
    // Tidio uses z-index 999999999; the inquiry must remain clickable above it.
    <div className="fixed inset-0 flex items-end sm:items-center justify-center p-4" style={{ zIndex: 1000000000 }}>
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={handleClose}
      />

      {/* Modal */}
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="lead-capture-title"
        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-md rounded-2xl shadow-2xl overflow-y-auto"
        style={{ background: '#fff' }}
      >
        {/* Close */}
        <button
          onClick={handleClose}
          aria-label={t('close')}
          className="absolute top-4 right-4 w-7 h-7 rounded-full flex items-center justify-center border-0 cursor-pointer transition-colors z-10"
          style={{ background: '#f1f5f9', color: '#64748b' }}
        >
          <X size={14} />
        </button>

        {/* Header */}
        <div className="px-6 pt-6 pb-4" style={{ background: '#00102e' }}>
          <div className="text-[11px] font-bold tracking-[.12em] uppercase mb-2" style={{ color: '#e10f1f' }}>
            I Love DR Realty
          </div>
          <h2 id="lead-capture-title" className="text-[20px] font-extrabold text-white tracking-tight leading-snug mb-1">
            {assistant && !ordinaryLocked ? assistantText('contact_heading') : t('heading')}
          </h2>
          <p className="text-[13px]" style={{ color: 'rgba(255,255,255,.6)' }}>
            {assistant && !ordinaryLocked ? assistantText('contact_intro') : t('subheading')}
          </p>

          {/* Tabs */}
          {!ordinaryLocked && !assistant?.property && !assistant?.state.attempted ? <div className="flex flex-wrap gap-2 mt-4">
            {(['buyer', 'seller', 'renter'] as const).map(tab_key => (
              <button
                key={tab_key}
                onClick={() => { editAssistant(); setTab(tab_key) }}
                aria-pressed={tab === tab_key}
                className="flex items-center gap-1.5 px-3.5 py-1.75 rounded-full text-[12.5px] font-bold border-0 cursor-pointer transition-all"
                style={{
                  background: tab === tab_key ? '#e10f1f' : 'rgba(255,255,255,.1)',
                  color: tab === tab_key ? 'white' : 'rgba(255,255,255,.6)',
                }}
              >
                {tab_key === 'buyer' ? <Home size={13} /> : tab_key === 'renter' ? <KeyRound size={13} /> : <TrendingUp size={13} />}
                {tab_key === 'buyer' ? t('tab_buying') : tab_key === 'renter' ? t('tab_renting') : t('tab_selling')}
              </button>
            ))}
          </div> : null}
        </div>

        {/* Body */}
        <div className="px-6 py-5">
          {ordinaryStage === 'pending' || ordinaryStage === 'unknown' ? <div className="space-y-3"><p role={ordinaryStage === 'pending' ? 'status' : 'alert'}>{assistantText(ordinaryStage === 'pending' ? 'ordinary_pending' : 'manual_recovery')}</p><a className="underline" href="/contact/">{assistantText('contact_team')}</a></div>
          : ordinaryStage === 'recorded' ? <RecordedContactRequest />
          : assistant && assistant.state.stage !== 'idle' ? <AssistantContactReview controller={assistant.controller} property={assistant.property} onEdit={editAssistant} /> : (
            <form onSubmit={handleSubmit} className="flex flex-col gap-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  maxLength={200}
                  aria-label={t('ph_name')}
                  placeholder={t('ph_name')}
                  value={form.name}
                  onChange={e => { editAssistant(); setForm(f => ({ ...f, name: e.target.value })) }}
                  className="w-full text-[13px] border border-line rounded-xl px-3 py-2.5 font-sans outline-none focus:border-current"
                  style={{ '--tw-border-opacity': 1 } as React.CSSProperties}
                />
                <input
                  type="email"
                  maxLength={254}
                  aria-label={t('ph_email')}
                  placeholder={t('ph_email')}
                  value={form.email}
                  onChange={e => { editAssistant(); setForm(f => ({ ...f, email: e.target.value })) }}
                  className="w-full text-[13px] border border-line rounded-xl px-3 py-2.5 font-sans outline-none"
                />
              </div>
              <PhoneInput
                defaultCountry="us"
                placeholder={t('ph_phone')}
                value={form.phone}
                onChange={(phone, meta) => { editAssistant(); setDialCode(meta.country.dialCode); setForm(f => ({ ...f, phone })) }}
                inputStyle={{ flex: 1, width: '100%', padding: '0.625rem 0.75rem', border: '1px solid #e4ddcf', borderLeft: 'none', borderRadius: '0 0.75rem 0.75rem 0', backgroundColor: '#ffffff', fontFamily: 'inherit', fontSize: '0.8125rem', color: '#00102e', outline: 'none' }}
                countrySelectorStyleProps={{ buttonStyle: { border: '1px solid #e4ddcf', borderRight: 'none', borderRadius: '0.75rem 0 0 0.75rem', backgroundColor: '#f8f8f8', padding: '0 0.5rem', cursor: 'pointer', height: '100%' } }}
              />
              <textarea
                rows={3}
                maxLength={1500}
                aria-label={t('comments_label')}
                placeholder={tab === 'buyer' ? t('ph_buyer_msg') : tab === 'renter' ? t('ph_renter_msg') : t('ph_seller_msg')}
                value={form.message}
                onChange={e => { editAssistant(); setForm(f => ({ ...f, message: e.target.value })) }}
                className="w-full text-[13px] border border-line rounded-xl px-3 py-2.5 font-sans outline-none resize-none"
              />
              <p className="text-xs text-dim">{t('contact_help')}</p>
              {assistant?.property ? <p className="text-sm"><a href={assistant.property.url} className="underline">{assistant.property.label}</a> <button type="button" onClick={() => { editAssistant(); onClearProperty?.() }} className="underline">{assistantText('clear_property')}</button></p> : null}
              <label className="flex items-start gap-2 text-xs leading-relaxed text-ink2"><input type="checkbox" required checked={consent} onChange={event => { editAssistant(); setConsent(event.target.checked) }} className="mt-0.5 shrink-0 accent-coral" /><span>{t('consent')} <Link className="underline" href="/privacy-policy/">{t('privacy_link')}</Link></span></label>
              {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
              {assistant?.state.issue ? <div className="text-sm text-red-700"><p role="alert">{assistantText(assistant.state.issue === 'assistant_disabled' ? 'contact_unavailable' : 'prepare_error')}</p><a href="/contact/" className="underline">{assistantText('contact_team')}</a></div> : null}
              <button
                type="submit"
                disabled={sending}
                className="w-full py-2.5 rounded-full text-[13.5px] font-bold text-white border-0 cursor-pointer disabled:opacity-60 transition-opacity"
                style={{ background: '#e10f1f' }}
              >
                {assistant ? assistantText(sending ? 'preparing' : 'prepare') : sending ? t('sending') : t('submit')}
              </button>
              <p className="text-[11px] text-center text-dim">
                {t('privacy')}
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
