import { useEffect, useId, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Share2, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { contactComposeLinks, contactPreview, minimalContactSelection, shareableContact, type ShareContact } from '../../lib/contactShare'
import { getContactSharePreview, type ContactShareSource } from '../../api/contactSharing'

export function ContactSharePreview({ text, empty }: { text: string; empty: string }) {
  return <pre className="min-h-24 whitespace-pre-wrap break-words rounded-xl border border-line bg-white p-4 font-sans text-sm text-ink">{text || empty}</pre>
}

function ShareContactDialog({ contact, source, onClose }: { contact: ShareContact; source?: ContactShareSource; onClose: () => void }) {
  const { t } = useTranslation('contact_share')
  const [selected, setSelected] = useState(minimalContactSelection)
  const [permission, setPermission] = useState(false)
  const [copyResult, setCopyResult] = useState('')
  const [sharing, setSharing] = useState(false)
  const [current, setCurrent] = useState<ShareContact | null>(source ? null : contact)
  const [loadIssue, setLoadIssue] = useState('')
  const [reload, setReload] = useState(0)
  const active = useRef(true), request = useRef<AbortController | null>(null), busy = useRef(false)
  const actionGeneration = useRef(0), pendingPopup = useRef<Window | null>(null)
  const authorization = useRef<{ fields: string; contact: string; permission: boolean } | null>(null)
  const panel = useRef<HTMLDivElement>(null)
  const titleId = useId(), noteId = useId(), previewId = useId()
  const close = useRef(onClose); close.current = onClose
  const safe = shareableContact(current ?? { name: '' })
  const preview = contactPreview(safe, selected, { name: t('name'), email: t('email'), phone: t('phone') })
  const links = current && permission && !sharing ? contactComposeLinks(preview, t('subject')) : null
  authorization.current = { fields: JSON.stringify(selected), contact: JSON.stringify(safe), permission }
  function retireAction() {
    actionGeneration.current += 1; authorization.current = null
    request.current?.abort(); pendingPopup.current?.close(); pendingPopup.current = null
    busy.current = false; setSharing(false)
  }
  useEffect(() => {
    active.current = true
    if (source) {
      const controller = new AbortController(); request.current = controller
      setCurrent(null); setPermission(false); setSelected(minimalContactSelection()); setLoadIssue('')
      getContactSharePreview(source, controller.signal).then(value => {
        if (!controller.signal.aborted && active.current) setCurrent(value)
      }).catch(() => { if (!controller.signal.aborted && active.current) setLoadIssue('review_unavailable') })
    }
    return () => { active.current = false; actionGeneration.current += 1; request.current?.abort(); pendingPopup.current?.close(); pendingPopup.current = null }
  }, [source?.kind, source?.id, reload])
  useEffect(() => {
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'; panel.current?.focus()
    // Capture prevents an underlying profile dialog from also handling this dialog's keys.
    const keydown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' && event.key !== 'Tab') return
      event.stopImmediatePropagation()
      if (event.key === 'Escape') { event.preventDefault(); close.current(); return }
      const controls = [...(panel.current?.querySelectorAll<HTMLElement>('button:not(:disabled), a[href], input:not(:disabled), textarea:not(:disabled)') ?? [])].filter(element => element.getClientRects().length > 0)
      const first = controls[0], last = controls[controls.length - 1]
      if (!first) { event.preventDefault(); panel.current?.focus() }
      else if (!panel.current?.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus() }
      else if (event.shiftKey && (document.activeElement === first || document.activeElement === panel.current)) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', keydown, true)
    return () => { document.removeEventListener('keydown', keydown, true); document.body.style.overflow = overflow; previous?.focus() }
  }, [])
  const change = (key: keyof typeof selected, checked: boolean) => { retireAction(); setSelected(current => ({ ...current, [key]: checked })); setCopyResult('') }
  function beginAction() {
    if (!links || busy.current || !authorization.current?.permission) return null
    const controller = new AbortController(), generation = ++actionGeneration.current
    const snapshot = { ...authorization.current }
    request.current?.abort(); request.current = controller; busy.current = true; setSharing(true)
    return { controller, generation, snapshot }
  }
  type Attempt = NonNullable<ReturnType<typeof beginAction>>
  function currentAction(attempt: Attempt) {
    return active.current && actionGeneration.current === attempt.generation && request.current === attempt.controller
      && !attempt.controller.signal.aborted && authorization.current?.permission === true
      && authorization.current.fields === attempt.snapshot.fields && authorization.current.contact === attempt.snapshot.contact
  }
  function finishAction(attempt: Attempt) {
    if (actionGeneration.current !== attempt.generation) return
    pendingPopup.current = null; busy.current = false; if (active.current) setSharing(false)
  }
  async function verifyCurrent(attempt: Attempt) {
    if (!currentAction(attempt)) return false
    if (!source) return true
    const { controller } = attempt
    try {
      const fresh = await getContactSharePreview(source, controller.signal)
      if (!currentAction(attempt)) return false
      if (JSON.stringify(shareableContact(fresh)) !== JSON.stringify(safe)) {
        retireAction(); setCurrent(fresh); setPermission(false); setSelected(minimalContactSelection()); setCopyResult(t('review_changed'))
        return false
      }
      return true
    } catch {
      if (currentAction(attempt)) { retireAction(); setCurrent(null); setPermission(false); setLoadIssue('review_unavailable') }
      return false
    }
  }
  async function copy() {
    const attempt = beginAction(); if (!attempt) return
    try { if (await verifyCurrent(attempt) && currentAction(attempt)) { await navigator.clipboard.writeText(preview); if (currentAction(attempt)) setCopyResult(t('copied')) } }
    catch { if (currentAction(attempt)) setCopyResult(t('copy_failed')) }
    finally { finishAction(attempt) }
  }
  async function compose(channel: 'email' | 'whatsapp') {
    if (!source) return
    const attempt = beginAction(); if (!attempt || !links) return
    // A blank window reserves the user's click; it receives no contact until current access is verified.
    let popup: Window | null = null
    setSharing(true)
    try {
      popup = channel === 'whatsapp' ? window.open('about:blank', '_blank') : null
      if (popup) { popup.opener = null; pendingPopup.current = popup }
      if (!(await verifyCurrent(attempt)) || !currentAction(attempt)) { popup?.close(); return }
      if (channel === 'email') window.location.assign(links.email)
      else if (popup) popup.location.replace(links.whatsapp)
      else setCopyResult(t('native_failed'))
    } catch { popup?.close(); if (currentAction(attempt)) setCopyResult(t('native_failed')) }
    finally { finishAction(attempt) }
  }
  async function nativeShare() {
    if (typeof navigator.share !== 'function') return
    const attempt = beginAction(); if (!attempt) return
    setCopyResult('')
    try { if (await verifyCurrent(attempt) && currentAction(attempt)) await navigator.share({ text: preview }) }
    catch (error) {
      if (currentAction(attempt) && (error as { name?: string } | null)?.name !== 'AbortError') setCopyResult(t('native_failed'))
    } finally { finishAction(attempt) }
  }
  return createPortal(<div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/70 p-2 sm:p-6" onMouseDown={event => { if (event.target === event.currentTarget) onClose() }}>
    <div ref={panel} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={noteId} tabIndex={-1} className="max-h-[94dvh] w-full min-w-0 max-w-xl overflow-y-auto rounded-2xl bg-paper p-4 sm:p-6 outline-none">
      <div className="flex items-start justify-between gap-4"><h2 id={titleId} className="text-xl font-bold text-ink">{t('title')}</h2><button type="button" onClick={onClose} aria-label={t('close')} className="min-h-11 min-w-11 shrink-0 rounded-lg border border-line grid place-items-center"><X size={20} /></button></div>
      <p id={noteId} className="mt-3 text-sm leading-relaxed text-ink2">{t('explanation')}</p>
      {!current ? <div className="mt-5" role={loadIssue ? 'alert' : 'status'}><p>{t(loadIssue || 'loading')}</p>{loadIssue ? <button type="button" onClick={() => setReload(value => value + 1)} className="min-h-11 underline">{t('retry')}</button> : null}</div> : <>
      <fieldset className="mt-5 space-y-2"><legend className="mb-2 text-sm font-bold text-ink">{t('choose_fields')}</legend>{(['name', 'email', 'phone'] as const).map(key => <label key={key} className="flex min-h-11 items-center gap-3 text-sm text-ink"><input type="checkbox" checked={selected[key]} disabled={!safe[key]} onChange={event => change(key, event.target.checked)} /><span className="min-w-0 break-words">{t(key)}: {safe[key] || t('unavailable')}</span></label>)}</fieldset>
      <label className="mt-3 flex min-h-11 items-start gap-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-950"><input className="mt-1" type="checkbox" checked={permission} onChange={event => { retireAction(); setPermission(event.target.checked); setCopyResult('') }} />{t('permission')}</label>
      <section className="mt-5" aria-labelledby={previewId}><h3 id={previewId} className="mb-2 text-sm font-bold text-ink">{t('preview')}</h3><ContactSharePreview text={preview} empty={t('empty')} /></section>
      <div className="mt-4 flex flex-wrap gap-3">{links ? source ? <><button type="button" onClick={() => void compose('email')} className="inline-flex min-h-11 items-center rounded-xl bg-sea px-4 text-sm font-bold text-white">{t('compose_email')}</button><button type="button" onClick={() => void compose('whatsapp')} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-ink">{t('compose_whatsapp')}</button></> : <><a href={links.email} className="inline-flex min-h-11 items-center rounded-xl bg-sea px-4 text-sm font-bold text-white">{t('compose_email')}</a><a href={links.whatsapp} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-ink">{t('compose_whatsapp')}</a></> : <p className="text-sm text-dim">{t(sharing ? 'checking_access' : !permission ? 'permission_needed' : 'empty')}</p>}<button type="button" disabled={!links} onClick={() => void copy()} className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-ink disabled:opacity-50">{t('copy')}</button>{typeof navigator !== 'undefined' && typeof navigator.share === 'function' ? <button type="button" disabled={!links || sharing} onClick={() => void nativeShare()} className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-ink disabled:opacity-50">{t('native_share')}</button> : null}</div>
      </>}
      {copyResult ? <p role="status" className="mt-3 text-sm text-ink2">{copyResult}</p> : null}<p className="mt-4 text-xs leading-relaxed text-dim">{t('no_delivery_claim')}</p>
    </div>
  </div>, document.body)
}

export function ShareContactButton({ contact, source }: { contact: ShareContact; source?: ContactShareSource }) {
  const { t } = useTranslation('contact_share')
  const [open, setOpen] = useState(false)
  const safe = shareableContact(contact)
  if (!safe.name && !safe.email && !safe.phone) return null
  return <><button type="button" onClick={() => setOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink"><Share2 size={16} aria-hidden="true" />{t('open')}</button>{open ? <ShareContactDialog contact={contact} source={source} onClose={() => setOpen(false)} /> : null}</>
}
