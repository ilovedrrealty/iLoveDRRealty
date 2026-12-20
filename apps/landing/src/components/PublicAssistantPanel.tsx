'use client'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { MessageCircle, X } from 'lucide-react'
import { AssistantError, publicAssistantAPI, type AssistantLocale, type AssistantTurn, type PublicCitation } from '../api/publicAssistant'
import type { PublicAssistantContact } from '../lib/publicAssistantContact'
import { useAssistantContactState } from './AssistantContactReview'

function otherModalIsVisible() {
  return Array.from(document.querySelectorAll<HTMLElement>('[aria-modal="true"]')).some(element =>
    element.id !== 'public-assistant-panel' && element.getClientRects().length > 0
    && !['hidden', 'collapse'].includes(window.getComputedStyle(element).visibility))
}

export default function PublicAssistantPanel({ controller, onOpen, onContact }: { controller: PublicAssistantContact; onOpen: () => void; onContact: (property: PublicCitation | null) => void }) {
  const { t, i18n } = useTranslation('public_assistant')
  const language: AssistantLocale = i18n.language.startsWith('es') ? 'es' : 'en'
  const [open, setOpen] = useState(false), [question, setQuestion] = useState('')
  const [blockedByDialog, setBlockedByDialog] = useState(false)
  const [answer, setAnswer] = useState<AssistantTurn | null>(null)
  const [status, setStatus] = useState<'idle' | 'loading' | 'error' | 'disabled'>('idle')
  const generation = useRef(0), pending = useRef<AbortController | null>(null)
  const panel = useRef<HTMLDivElement>(null), input = useRef<HTMLTextAreaElement>(null), trigger = useRef<HTMLButtonElement>(null)
  const contact = useAssistantContactState(controller)
  const retireTurn = () => { generation.current += 1; pending.current?.abort(); pending.current = null }
  useEffect(() => {
    const reconcile = () => {
      const blocked = otherModalIsVisible()
      setBlockedByDialog(blocked)
      if (blocked) close(false)
    }
    reconcile()
    const observer = new MutationObserver(reconcile)
    observer.observe(document.body, { childList: true, subtree: true, attributes: true,
      attributeFilter: ['aria-modal', 'role', 'class', 'style', 'hidden', 'open'] })
    window.addEventListener('resize', reconcile)
    return () => { observer.disconnect(); window.removeEventListener('resize', reconcile) }
  }, [])
  useEffect(() => {
    retireTurn(); setQuestion(''); setAnswer(null); setStatus('idle')
    return retireTurn
  }, [language])
  useEffect(() => {
    if (!open) return
    input.current?.focus()
    const key = (event: KeyboardEvent) => {
      if (otherModalIsVisible()) { close(false); return }
      if (event.key === 'Escape') { event.preventDefault(); close(); return }
      if (event.key !== 'Tab') return
      const controls = Array.from(panel.current?.querySelectorAll<HTMLElement>('button:not([disabled]), a[href], textarea:not([disabled])') ?? [])
      const first = controls[0], last = controls[controls.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus() }
    }
    // Yield before existing dialog bubble handlers close and restore focus.
    document.addEventListener('keydown', key, true)
    return () => document.removeEventListener('keydown', key, true)
  }, [open])
  async function ask(event: FormEvent) {
    event.preventDefault()
    if (yieldToDialog()) return
    if (status === 'loading' || !question.trim()) return
    retireTurn()
    const request = new AbortController(), current = generation.current
    pending.current = request; setAnswer(null); setStatus('loading')
    try {
      const session = await controller.session(request.signal)
      if (request.signal.aborted || generation.current !== current || yieldToDialog()) return
      if (!session.model_enabled) throw new AssistantError('assistant_disabled')
      const response = await publicAssistantAPI.turn(session, language, question.trim(), request.signal)
      if (!request.signal.aborted && generation.current === current && !yieldToDialog()) { setAnswer(response); setStatus('idle') }
    } catch (error) {
      if (!request.signal.aborted && generation.current === current) {
        if (error instanceof AssistantError && error.code === 'assistant_session_required') controller.sessionLost()
        setStatus(error instanceof AssistantError && ['assistant_disabled', 'assistant_unavailable', 'manual_recovery'].includes(error.code) ? 'disabled' : 'error')
      }
    } finally { if (pending.current === request) pending.current = null }
  }
  function close(restoreFocus = true) { retireTurn(); setQuestion(''); setAnswer(null); setStatus('idle'); setOpen(false); if (restoreFocus) trigger.current?.focus() }
  function yieldToDialog() {
    if (!otherModalIsVisible()) return false
    setBlockedByDialog(true); close(false); return true
  }
  function requestContact(property: PublicCitation | null) { if (!yieldToDialog()) { close(); onContact(property) } }
  return <>
    {!blockedByDialog ? <button ref={trigger} type="button" aria-expanded={open} aria-controls="public-assistant-panel" onClick={() => { if (yieldToDialog()) return; if (open) close(); else { onOpen(); setOpen(true) } }} className="fixed bottom-5 right-4 z-[999999999] flex max-w-[calc(100vw-2rem)] items-center gap-2 rounded-full bg-coral px-4 py-3 text-white shadow-lg"><MessageCircle size={20} aria-hidden="true" />{t('open')}</button> : null}
    {open && !blockedByDialog ? <><div className="fixed inset-0 z-[999999998] bg-black/20" onClick={() => close()} aria-hidden="true" /><div ref={panel} id="public-assistant-panel" role="dialog" aria-modal="true" aria-labelledby="public-assistant-title" className="fixed bottom-20 right-4 z-[999999999] max-h-[calc(100dvh-7rem)] w-[calc(100vw-2rem)] max-w-md overflow-y-auto rounded-2xl border border-line bg-white p-5 text-ink shadow-2xl">
      <div className="flex items-start justify-between gap-3"><h2 id="public-assistant-title" className="text-lg font-bold">{t('heading')}</h2><button type="button" onClick={() => close()} aria-label={t('close')} className="shrink-0 rounded p-1"><X size={20} /></button></div>
      <p className="my-3 text-sm">{t('intro')}</p>
      <form onSubmit={ask} className="space-y-3">
        <label className="block text-sm font-semibold">{t('question')}<textarea ref={input} value={question} maxLength={1500} onChange={event => { retireTurn(); setQuestion(event.target.value); setAnswer(null); setStatus('idle') }} rows={3} className="mt-1 w-full resize-y rounded-xl border border-line p-3 font-normal" /></label>
        <p className="text-xs">{t('private_hint')}</p>
        <button type="submit" disabled={status === 'loading' || !question.trim()} className="w-full rounded-full bg-coral px-4 py-3 text-white disabled:opacity-50">{status === 'loading' ? t('asking') : t('ask')}</button>
      </form>
      {status === 'loading' ? <p role="status" className="mt-3 text-sm">{t('asking')}</p> : null}
      {status === 'error' || status === 'disabled' ? <p role="alert" className="mt-3 text-sm">{t(status === 'disabled' ? 'unavailable' : 'read_error')}</p> : null}
      {answer ? <section aria-label={t('answer')} className="mt-4 space-y-3 break-words"><p className="whitespace-pre-wrap">{answer.answer}</p><p className="text-xs">{t('availability_note')}</p>
        {answer.citations.length ? <ul className="space-y-3">{answer.citations.map(citation => <li key={citation.listing_id} className="space-y-1"><a href={citation.url} className="block underline">{citation.label}</a><button type="button" onClick={() => requestContact(citation)} className="text-sm underline">{t('ask_property')}</button></li>)}</ul> : <p className="text-sm">{t('no_citations')}</p>}
      </section> : null}
      {contact.attempted ? <p role="status" className="mt-4 text-sm">{t('pending_notice')}</p> : null}
      <button type="button" onClick={() => requestContact(null)} className="mt-5 w-full rounded-full border border-line px-4 py-3 text-sm">{contact.attempted ? t('review_pending') : t('contact_request')}</button>
      <a href="/contact/" className="mt-3 block text-center text-sm underline">{t('contact_team')}</a>
    </div></> : null}
  </>
}
