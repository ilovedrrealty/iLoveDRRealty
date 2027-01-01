import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Key, Building2, Clock, CheckCircle, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import toast from 'react-hot-toast'
import { PhoneInput } from 'react-international-phone'
import { isPossiblePhoneNumber } from 'libphonenumber-js'
import 'react-international-phone/style.css'
import { submitUpgradeRequest, getMyUpgradeRequests, type RealtorQuestionnaire } from '../../api/upgradeRequests'
import type { UpgradeRequest } from '../../api/upgradeRequests'
import { submitLead } from '../../api/leads'
import { getMe } from '../../api/auth'
import type { UserInfo } from '../../lib/auth'

// ── Owner lead form ────────────────────────────────────────────────────────────

export function OwnerLeadModal({ onClose, onDone }: { onClose: () => void; onDone?: () => void }) {
  const { t } = useTranslation('buyer')
  const [done, setDone] = useState(false)

  if (done) {
    return (
      <>
        <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="bg-paper rounded-2xl shadow-2xl w-full max-w-md p-7 flex flex-col items-center text-center gap-4">
            <div className="w-14 h-14 rounded-full flex items-center justify-center" style={{ background: '#fff9ed' }}>
              <CheckCircle size={26} style={{ color: '#f0a800' }} />
            </div>
            <div>
              <div className="font-sans text-[19px] font-bold text-ink mb-1">{t('upgrade_page.request_received')}</div>
              <p className="text-[13.5px] text-dim leading-[1.6]">
                {t('upgrade_page.request_received_sub')}
              </p>
            </div>
            <button
              onClick={onClose}
              className="px-6 py-2.5 rounded-xl border border-line text-[13px] font-semibold text-ink2 cursor-pointer hover:bg-line-soft bg-transparent"
            >
              {t('upgrade_page.close')}
            </button>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-paper rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-line">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: '#fff9ed' }}>
                <Key size={17} style={{ color: '#f0a800' }} />
              </div>
              <div>
                <div className="font-sans text-[16px] font-bold text-ink">{t('upgrade_page.owner_modal_title')}</div>
                <div className="text-[11.5px] text-dim">{t('upgrade_page.owner_modal_sub')}</div>
              </div>
            </div>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-line-soft cursor-pointer border-0 bg-transparent">
              <X size={15} className="text-dim" />
            </button>
          </div>
          <div className="px-6 py-5">
            <OwnerLeadForm onBack={onClose} onDone={() => { onDone?.(); setDone(true) }} />
          </div>
        </div>
      </div>
    </>
  )
}

function OwnerLeadForm({ onBack, onDone }: { onBack: () => void; onDone: () => void }) {
  const { t } = useTranslation('buyer')
  const [me, setMe] = useState<{ display_name: string; email: string; phone?: string | null } | null>(null)
  const [form, setForm] = useState({ name: '', email: '', location: '', message: '' })
  const [phone, setPhone] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const submitLock = useRef(false)

  useEffect(() => {
    getMe().then(data => {
      setMe(data)
      setForm(f => ({ ...f, name: data.display_name || '', email: data.email || '' }))
      if (data.phone) setPhone(data.phone)
    }).catch(() => {})
  }, [])

  function set(k: keyof typeof form) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(f => ({ ...f, [k]: e.target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitLock.current) return
    if (!form.name.trim() || !form.email.trim()) return
    if (phone && !isPossiblePhoneNumber(phone)) { toast.error(t('upgrade_page.error')); return }
    submitLock.current = true
    setSubmitting(true)
    try {
      const phoneValue = phone && isPossiblePhoneNumber(phone) ? phone : undefined
      await submitLead({
        type: 'seller_interest',
        name: form.name.trim(),
        email: form.email.trim(),
        phone: phoneValue,
        message: [
          form.location ? `Property location: ${form.location.trim()}` : '',
          form.message.trim(),
        ].filter(Boolean).join('\n\n') || undefined,
      })
      onDone()
    } catch {
      toast.error(t('upgrade_page.error'))
    } finally {
      submitLock.current = false
      setSubmitting(false)
    }
  }

  if (!me) return null

  return (
    <div>
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wide text-dim block mb-1">{t('upgrade_page.form_name')}</label>
            <input
              value={form.name}
              onChange={set('name')}
              required
              className="w-full px-3 py-2.5 rounded-xl border border-line bg-white text-[13px] text-ink outline-none focus:border-gold"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wide text-dim block mb-1">{t('upgrade_page.form_email')}</label>
            <input
              type="email"
              value={form.email}
              onChange={set('email')}
              required
              className="w-full px-3 py-2.5 rounded-xl border border-line bg-white text-[13px] text-ink outline-none focus:border-gold"
            />
          </div>
          <div>
            <label htmlFor="owner-lead-phone" className="text-[11px] font-bold uppercase tracking-wide text-dim block mb-1">{t('upgrade_page.form_phone')} <span className="normal-case font-normal text-dim">{t('upgrade_page.form_phone_optional')}</span></label>
            <PhoneInput
              defaultCountry="do"
              allowMaskOverflow disableDialCodePrefill
              inputProps={{ id: 'owner-lead-phone', autoComplete: 'tel', maxLength: 50 }}
              value={phone}
              onChange={setPhone}
              inputClassName="!w-full !px-3 !py-2.5 !rounded-r-xl !border-line !bg-white !text-[13px] !text-ink !outline-none focus:!border-gold !h-auto"
              countrySelectorStyleProps={{
                buttonClassName: '!border-line !bg-white !rounded-l-xl !h-auto !px-2.5 !py-2.5',
              }}
              style={{ '--react-international-phone-border-radius': '0.75rem' } as React.CSSProperties}
            />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wide text-dim block mb-1">{t('upgrade_page.form_location')} <span className="normal-case font-normal text-dim">{t('upgrade_page.form_phone_optional')}</span></label>
            <input
              value={form.location}
              onChange={set('location')}
              placeholder={t('upgrade_page.form_location_ph')}
              className="w-full px-3 py-2.5 rounded-xl border border-line bg-white text-[13px] text-ink outline-none focus:border-gold placeholder:text-dim"
            />
          </div>
          <div>
            <label className="text-[11px] font-bold uppercase tracking-wide text-dim block mb-1">{t('upgrade_page.form_message')}</label>
            <textarea
              value={form.message}
              onChange={set('message')}
              rows={4}
              placeholder={t('upgrade_page.form_message_ph')}
              className="w-full px-3 py-2.5 rounded-xl border border-line bg-white text-[13px] text-ink outline-none focus:border-gold resize-none placeholder:text-dim"
            />
          </div>
          <button
            type="submit"
            disabled={submitting || !form.name.trim() || !form.email.trim()}
            className="w-full py-2.5 rounded-xl text-[13.5px] font-bold text-white border-0 cursor-pointer disabled:opacity-60"
            style={{ background: '#f0a800' }}
          >
            {submitting ? t('upgrade_page.sending') : t('upgrade_page.send_details')}
          </button>
        </form>
    </div>
  )
}

// ── Realtor questionnaire modal ────────────────────────────────────────────────

export function RealtorModal({ onClose, onDone, onUncertain }: { onClose: () => void; onDone: (req: UpgradeRequest) => void; onUncertain?: () => void }) {
  const { t } = useTranslation('buyer')
  const [form, setForm] = useState<RealtorQuestionnaire & { years_experience_str: string }>({
    license_number: '',
    territory: '',
    years_experience: undefined,
    years_experience_str: '',
    specialties: '',
    bio: '',
  })
  const [submitting, setSubmitting] = useState(false)
  const submitLock = useRef(false)

  function set(k: string) {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm(f => ({ ...f, [k]: e.target.value }))
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (submitLock.current) return
    submitLock.current = true
    setSubmitting(true)
    try {
      const yearsNum = parseInt(form.years_experience_str)
      const req = await submitUpgradeRequest('realtor', {
        license_number: form.license_number?.trim() || undefined,
        territory: form.territory?.trim() || undefined,
        years_experience: isNaN(yearsNum) ? undefined : yearsNum,
        specialties: form.specialties?.trim() || undefined,
        bio: form.bio?.trim() || undefined,
      })
      onDone(req)
    } catch (e: unknown) {
      const response = (e as { response?: { status?: number; data?: { detail?: string } } })?.response
      const msg = response?.data?.detail
      toast.error(msg ?? t('upgrade_page.error'))
      if (!response?.status || response.status >= 500 || response.status === 408) onUncertain?.()
    } finally {
      submitLock.current = false
      setSubmitting(false)
    }
  }

  return (
    <>
      <div className="fixed inset-0 bg-black/40 z-40" onClick={onClose} />
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
        <div className="bg-paper rounded-2xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
          <div className="flex items-center justify-between px-6 pt-6 pb-4 border-b border-line">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0" style={{ background: '#f0faf4' }}>
                <Building2 size={17} style={{ color: '#1f7a3d' }} />
              </div>
              <div>
                <div className="font-sans text-[16px] font-bold text-ink">{t('upgrade_page.realtor_modal_title')}</div>
                <div className="text-[11.5px] text-dim">{t('upgrade_page.realtor_modal_sub')}</div>
              </div>
            </div>
            <button onClick={onClose} className="w-8 h-8 flex items-center justify-center rounded-full hover:bg-line-soft cursor-pointer border-0 bg-transparent">
              <X size={15} className="text-dim" />
            </button>
          </div>

          <form onSubmit={handleSubmit} className="px-6 py-5 space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wide text-dim block mb-1">{t('upgrade_page.license_no')} <span className="normal-case font-normal">{t('upgrade_page.optional')}</span></label>
                <input
                  value={form.license_number}
                  onChange={set('license_number')}
                  placeholder="e.g. DR-2024-001"
                  className="w-full px-3 py-2.5 rounded-xl border border-line bg-white text-[13px] text-ink outline-none focus:border-brand placeholder:text-dim"
                />
              </div>
              <div>
                <label className="text-[11px] font-bold uppercase tracking-wide text-dim block mb-1">{t('upgrade_page.years_exp')}</label>
                <input
                  type="number"
                  min={0}
                  max={60}
                  value={form.years_experience_str}
                  onChange={set('years_experience_str')}
                  placeholder="e.g. 5"
                  className="w-full px-3 py-2.5 rounded-xl border border-line bg-white text-[13px] text-ink outline-none focus:border-brand placeholder:text-dim"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wide text-dim block mb-1">{t('upgrade_page.territory')} <span className="normal-case font-normal">{t('upgrade_page.optional')}</span></label>
              <input
                value={form.territory}
                onChange={set('territory')}
                placeholder="e.g. Punta Cana, Santo Domingo…"
                className="w-full px-3 py-2.5 rounded-xl border border-line bg-white text-[13px] text-ink outline-none focus:border-brand placeholder:text-dim"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wide text-dim block mb-1">{t('upgrade_page.specialties')} <span className="normal-case font-normal">{t('upgrade_page.optional')}</span></label>
              <input
                value={form.specialties}
                onChange={set('specialties')}
                placeholder="e.g. Luxury villas, Vacation rentals, Commercial…"
                className="w-full px-3 py-2.5 rounded-xl border border-line bg-white text-[13px] text-ink outline-none focus:border-brand placeholder:text-dim"
              />
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wide text-dim block mb-1">{t('upgrade_page.bio')} <span className="normal-case font-normal">{t('upgrade_page.optional')}</span></label>
              <textarea
                value={form.bio}
                onChange={set('bio')}
                rows={3}
                placeholder="Tell us about your background and experience…"
                className="w-full px-3 py-2.5 rounded-xl border border-line bg-white text-[13px] text-ink outline-none focus:border-brand resize-none placeholder:text-dim"
              />
            </div>

            <div className="flex gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 py-2.5 rounded-xl border border-line text-[13px] font-semibold text-ink2 cursor-pointer hover:bg-line-soft bg-transparent"
              >
                {t('upgrade_page.cancel')}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl border-0 text-[13.5px] font-bold text-white cursor-pointer disabled:opacity-60"
                style={{ background: '#1f7a3d' }}
              >
                {submitting ? t('upgrade_page.submitting') : t('upgrade_page.submit_application')}
              </button>
            </div>
          </form>
        </div>
      </div>
    </>
  )
}

// ── Main Upgrade page ──────────────────────────────────────────────────────────

export function Upgrade({ user }: { user: UserInfo }) {
  const { t } = useTranslation('common')
  const [params] = useSearchParams()
  const requested = params.get('requested_role')
  const [requests, setRequests] = useState<UpgradeRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [uncertain, setUncertain] = useState(false)
  const [sending, setSending] = useState(false)
  const [realtorOpen, setRealtorOpen] = useState(false)
  const [sellerOpen, setSellerOpen] = useState(false)
  const mounted = useRef(true), serial = useRef(0), locked = useRef(false)
  const actor = useRef(user.id); actor.current = user.id
  async function refresh() {
    const number = ++serial.current, id = user.id
    setLoading(true); setError(false)
    try {
      const rows = await getMyUpgradeRequests()
      if (!mounted.current || actor.current !== id || serial.current !== number) return
      setRequests(rows); setUncertain(false)
    } catch {
      if (mounted.current && actor.current === id && serial.current === number) setError(true)
    } finally {
      if (mounted.current && actor.current === id && serial.current === number) setLoading(false)
    }
  }
  useEffect(() => {
    mounted.current = true; void refresh()
    return () => { mounted.current = false; serial.current++ }
  }, [user.id])
  const pending = requests.find(row => row.status === 'pending')
  const blocked = user.role !== 'buyer' || !!pending || loading || error || sending || uncertain
  async function requestOwner() {
    if (blocked || locked.current) return
    const id = user.id; locked.current = true; setSending(true)
    try {
      await submitUpgradeRequest('owner')
      if (mounted.current && actor.current === id) { setUncertain(true); await refresh() }
    } catch {
      if (mounted.current && actor.current === id) { setUncertain(true); setError(true) }
    } finally {
      locked.current = false
      if (mounted.current && actor.current === id) setSending(false)
    }
  }
  return <section data-access-requests className="max-w-2xl space-y-5">
    <h2 className="text-lg font-bold text-ink">{t('onboarding.access_heading')}</h2>
    <p className="text-sm text-ink2">{t('onboarding.access_explanation')}</p>
    {loading ? <p role="status">{t('onboarding.loading')}</p> : null}
    {error ? <div role="alert" className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm"><p>{t(uncertain ? 'onboarding.request_uncertain' : 'onboarding.request_unavailable')}</p><button type="button" className="mt-2 min-h-11 font-semibold underline" disabled={loading} onClick={() => void refresh()}>{t('onboarding.check_requests')}</button></div> : null}
    {requests.length ? <ul className="space-y-3">{requests.map(row => <li data-access-request={row.requested_role} data-request-status={row.status} key={row.id} className="rounded-xl border border-line p-4">
      <h3 className="font-semibold">{t(`onboarding.types.${row.requested_role}`)}</h3>
      <p>{t(`onboarding.request_status.${row.status}`)}</p>
      {row.status === 'rejected' && row.rejection_reason ? <p className="mt-2 whitespace-pre-wrap text-sm text-ink2">{row.rejection_reason}</p> : null}
    </li>)}</ul> : null}
    {!loading && !error && !requests.length ? <p>{t('onboarding.no_requests')}</p> : null}
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="rounded-xl border border-line bg-paper p-5" data-request-choice="owner" data-selected={requested === 'owner'}>
        <h3 className="font-bold">{t('onboarding.types.owner')}</h3>
        <p className="mt-2 text-sm text-ink2">{t('onboarding.owner_request_help')}</p>
        <button type="button" disabled={blocked} onClick={() => void requestOwner()} className="mt-3 min-h-11 rounded-lg bg-sea px-4 font-semibold text-white disabled:opacity-50">{t('onboarding.request_owner')}</button>
      </div>
      <div className="rounded-xl border border-line bg-paper p-5" data-request-choice="realtor" data-selected={requested === 'realtor'}>
        <h3 className="font-bold">{t('onboarding.types.realtor')}</h3>
        <p className="mt-2 text-sm text-ink2">{t('onboarding.realtor_request_help')}</p>
        <button type="button" disabled={blocked} onClick={() => setRealtorOpen(true)} className="mt-3 min-h-11 rounded-lg bg-sea px-4 font-semibold text-white disabled:opacity-50">{t('onboarding.request_realtor')}</button>
      </div>
    </div>
    {user.role !== 'buyer' ? <p className="text-sm text-ink2">{t('onboarding.current_access_kept')}</p> : null}
    {pending ? <p className="text-sm text-ink2">{t('onboarding.one_pending')}</p> : null}
    <div className="border-t border-line pt-4"><p className="text-sm text-ink2">{t('onboarding.seller_help')}</p><button type="button" onClick={() => setSellerOpen(true)} className="min-h-11 font-semibold text-sea underline">{t('onboarding.seller_contact')}</button></div>
    {sellerOpen ? <OwnerLeadModal onClose={() => setSellerOpen(false)} /> : null}
    {realtorOpen ? <RealtorModal onClose={() => setRealtorOpen(false)} onUncertain={() => { setRealtorOpen(false); setUncertain(true); setError(true) }} onDone={() => { setRealtorOpen(false); setUncertain(true); void refresh() }} /> : null}
  </section>
}
