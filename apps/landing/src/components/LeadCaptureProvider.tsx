'use client'
import { useState, useEffect, useRef } from 'react'
import { usePathname } from 'next/navigation'
import LeadCaptureModal from './LeadCaptureModal'
import PublicAssistantPanel from './PublicAssistantPanel'
import { useAssistantContactState } from './AssistantContactReview'
import { PublicAssistantContact } from '../lib/publicAssistantContact'
import type { PublicCitation } from '../api/publicAssistant'

const STORAGE_KEY = 'lead_modal_dismissed'
const AUTO_DELAY_MS = 8000
const EXCLUDED_PATHS = new Set(['/login', '/signup', '/verify', '/forgot-password', '/reset-password', '/get-started', '/professionals'])

/**
 * next.config sets `trailingSlash: true`, so usePathname() yields "/login/" —
 * strip it before matching, or the auth pages never hit EXCLUDED_PATHS and the
 * modal opens on top of the login form.
 */
const normalizePath = (p: string) => (p.length > 1 && p.endsWith('/') ? p.slice(0, -1) : p)

export default function LeadCaptureProvider({ children, assistantEnabled = false }: { children: React.ReactNode; assistantEnabled?: boolean }) {
  const [open, setOpen] = useState(false)
  const [initialTab, setInitialTab] = useState<'buyer' | 'seller' | 'renter'>('buyer')
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const pathname = usePathname()
  const [controller] = useState(() => new PublicAssistantContact())
  const contactState = useAssistantContactState(controller)
  const [assistantRequest, setAssistantRequest] = useState<{ property: PublicCitation | null } | null>(null)
  useEffect(() => {
    controller.restorePending()
    return controller.retire
  }, [controller])
  useEffect(() => {
    const show = (event: Event) => {
      const intent = (event as CustomEvent<{ intent?: string }>).detail?.intent
      if (intent !== 'buyer' && intent !== 'seller' && intent !== 'renter') return
      if (timerRef.current) clearTimeout(timerRef.current)
      const current = controller.getSnapshot()
      if (current.attempted) {
        setAssistantRequest(value => value ?? { property: null })
      } else setAssistantRequest(null)
      setInitialTab(intent)
      setOpen(true)
    }
    window.addEventListener('ildr:open-lead-capture', show)
    return () => window.removeEventListener('ildr:open-lead-capture', show)
  }, [assistantEnabled, controller])

  useEffect(() => {
    if (assistantRequest) {
      controller.retire(); setOpen(false)
      if (!controller.getSnapshot().attempted) setAssistantRequest(null)
    }
    if (EXCLUDED_PATHS.has(normalizePath(pathname))) { controller.retire(); setOpen(false); return }
    // The first-party launcher replaces automatic lead prompts when selected.
    // Explicit existing inquiry CTAs still open the ordinary contact form.
    if (assistantEnabled) return
    if (controller.getSnapshot().attempted) return
    try { if (sessionStorage.getItem(STORAGE_KEY)) return } catch { /* A blocked dismissal store must not break the page. */ }
    const engagementSelector = 'form,input,select,textarea,[role="dialog"][aria-modal="true"]'
    const focusedAtStart = document.activeElement
    let engaged = focusedAtStart instanceof Element && Boolean(focusedAtStart.closest(engagementSelector))
    const rememberEngagement = (event: FocusEvent) => {
      if (event.target instanceof Element && event.target.closest(engagementSelector)) engaged = true
    }
    document.addEventListener('focusin', rememberEngagement, true)
    timerRef.current = setTimeout(() => {
      timerRef.current = null
      const dialogOpen = Array.from(document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]'))
        .some(element => element.getClientRects().length > 0
          && !['hidden', 'collapse'].includes(window.getComputedStyle(element).visibility))
      const focused = document.activeElement
      if (engaged || dialogOpen || (focused instanceof Element && focused.closest(engagementSelector))) return
      setOpen(true)
    }, AUTO_DELAY_MS)
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
      document.removeEventListener('focusin', rememberEngagement, true)
    }
  }, [pathname, assistantEnabled, controller])

  function handleClose() {
    if (assistantRequest) { controller.retire(); if (!controller.getSnapshot().attempted) setAssistantRequest(null) }
    try { sessionStorage.setItem(STORAGE_KEY, '1') } catch { /* Closing is independent of storage. */ }
    setOpen(false)
  }

  function openAssistantContact(property: PublicCitation | null) {
    if (timerRef.current) clearTimeout(timerRef.current)
    controller.startContact()
    if (!controller.getSnapshot().attempted) setAssistantRequest({ property })
    else setAssistantRequest(value => value ?? { property: null })
    setInitialTab('buyer'); setOpen(true)
  }

  return (
    <>
      {children}
      <LeadCaptureModal open={open} onClose={handleClose} initialTab={initialTab}
        assistant={assistantRequest ? { controller, state: contactState, property: assistantRequest.property } : undefined}
        onClearProperty={() => setAssistantRequest({ property: null })} />
      {assistantEnabled && !EXCLUDED_PATHS.has(normalizePath(pathname)) ? <PublicAssistantPanel controller={controller}
        onOpen={() => { if (timerRef.current) clearTimeout(timerRef.current); controller.retire(); setOpen(false) }}
        onContact={openAssistantContact} /> : null}

    </>
  )
}
