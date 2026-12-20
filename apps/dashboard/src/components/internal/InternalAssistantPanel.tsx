import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { Loader2, MessageCircle, Send, X } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { internalAssistantAPI, internalCitationHref } from '../../api/internalAssistant'
import { bindInternalAssistantLifecycle, InternalAssistantController, internalAssistantScopeKey } from '../../lib/internalAssistant'
import type { InternalAssistantScope } from '../../lib/internalAssistant'
import { internalPropertyActionsAPI } from '../../api/internalAssistantActions'
import { bindPropertyActionLifecycle, InternalPropertyActionsController } from '../../lib/internalAssistantActions'
import InternalPropertyActions from './InternalPropertyActions'
import { browserActionContinuity } from '../../lib/internalActionContinuity'

const PROPERTY_ACTIONS_ENABLED = import.meta.env.VITE_INTERNAL_ASSISTANT_ACTIONS_ENABLED === 'true'

export default function InternalAssistantPanel(scope: InternalAssistantScope) {
  const { t, i18n } = useTranslation('internal_assistant')
  const locale = i18n.resolvedLanguage?.startsWith('es') ? 'es' : 'en'
  const [controller] = useState(() => new InternalAssistantController(internalAssistantAPI, scope))
  const [actions] = useState(() => new InternalPropertyActionsController(internalPropertyActionsAPI, scope,
    browserActionContinuity(() => {
      if (!PROPERTY_ACTIONS_ENABLED) throw new Error('Actions unavailable')
      return window.localStorage
    })))
  const actionSnapshot = useSyncExternalStore(actions.subscribe, actions.getSnapshot, actions.getSnapshot)
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  const current = snapshot.scope === internalAssistantScopeKey(scope)
  const state = current ? (actionSnapshot.stage === 'access-changed'
    ? { ...snapshot, stage: 'access-changed' as const, draft: '', question: '', result: null } : snapshot)
    : { ...snapshot, open: false, draft: '', question: '', result: null }
  const titleId = useId(), panelId = useId(), inputId = useId()
  const launcher = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLTextAreaElement>(null)
  const lifecycle = useRef<ReturnType<typeof bindInternalAssistantLifecycle> | null>(null)
  const close = () => {
    actions.hide()
    if (lifecycle.current) lifecycle.current.close(); else controller.close()
    launcher.current?.focus()
  }

  useLayoutEffect(() => {
    controller.rebind(scope)
    const binding = bindInternalAssistantLifecycle(controller, window, document)
    lifecycle.current = binding
    return () => {
      binding.dispose()
      if (lifecycle.current === binding) lifecycle.current = null
    }
  }, [controller, scope.userId, scope.role, scope.workspace])

  useLayoutEffect(() => {
    actions.activate(scope)
    return bindPropertyActionLifecycle(actions, window, document)
  }, [actions, scope.userId, scope.role, scope.workspace])

  useLayoutEffect(() => {
    if (snapshot.stage === 'access-changed') actions.retire()
  }, [actions, snapshot.stage])
  useLayoutEffect(() => {
    if (actionSnapshot.stage === 'access-changed') controller.cancel()
  }, [controller, actionSnapshot.stage])

  useLayoutEffect(() => {
    if (state.open && state.stage === 'idle') input.current?.focus()
  }, [state.open, state.stage])

  const waiting = state.stage === 'connecting' || state.stage === 'working'
  const blocked = state.stage === 'access-changed' || state.stage === 'unavailable'
  return <>
    <button ref={launcher} type="button" onClick={() => { if (state.open) close(); else void controller.open() }}
      aria-expanded={state.open} aria-controls={panelId} title={t('open')}
      className="flex items-center gap-1.5 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-semibold text-ink2 cursor-pointer">
      <MessageCircle size={15} aria-hidden="true" /><span className="hidden sm:inline">{t('title')}</span>
      <span className="sr-only sm:hidden">{t('open')}</span>
    </button>
    {state.open ? <section id={panelId} role="dialog" aria-modal="false" aria-labelledby={titleId}
      onKeyDown={event => { if (event.key === 'Escape') { event.preventDefault(); close() } }}
      className="fixed top-17 left-3 right-3 z-50 flex max-h-[calc(100dvh_-_5rem)] flex-col rounded-2xl border border-line bg-white shadow-xl sm:left-auto sm:right-6 sm:w-[28rem]">
      <header className="flex items-center justify-between gap-3 border-b border-line px-4 py-3">
        <h2 id={titleId} className="m-0 text-sm font-semibold text-ink">{t('title')}</h2>
        <button type="button" onClick={close} aria-label={t('close')} className="rounded-lg border-0 bg-transparent p-1.5 text-ink2 cursor-pointer"><X size={18} /></button>
      </header>
      <div className="min-h-0 overflow-y-auto px-4 py-3 text-sm text-ink2">
        <p className="mt-0 text-xs leading-relaxed">{t('intro')}</p>
        {waiting ? <p role="status" className="flex items-center gap-2"><Loader2 size={15} className="animate-spin" aria-hidden="true" />{t(`states.${state.stage}`)}</p> : null}
        {!waiting && state.stage !== 'answer' ? <p role="status">{t(`states.${state.stage}`)}</p> : null}
        {state.question ? <p className="whitespace-pre-wrap break-words rounded-lg bg-slate-50 p-3">{state.question}</p> : null}
        {state.result ? <div aria-live="polite">
          <p className="whitespace-pre-wrap break-words">{state.result.answer}</p>
          {state.result.citations.length ? <nav aria-label={t('sources')}>
            <ul className="m-0 list-none space-y-2 p-0">{state.result.citations.map(citation => <li key={citation.surface + ':' + citation.path}>
              <a href={internalCitationHref(citation)} onClick={close} className="font-medium text-sea underline break-words">{citation.label}</a>
            </li>)}</ul>
          </nav> : null}
          <p className="mb-0 text-xs text-ink2">{t('information')}</p>
        </div> : null}
        {state.stage === 'access-changed' ? <button type="button" onClick={() => window.location.reload()} className="rounded-lg border border-line bg-white px-3 py-2 font-medium cursor-pointer">{t('refresh')}</button> : null}
        {state.stage === 'unavailable' ? <button type="button" onClick={() => void controller.open()} className="rounded-lg border border-line bg-white px-3 py-2 font-medium cursor-pointer">{t('try_again')}</button> : null}
        {PROPERTY_ACTIONS_ENABLED && scope.role === 'admin' && actionSnapshot.scope === internalAssistantScopeKey(scope)
          && state.stage !== 'access-changed' ? <InternalPropertyActions controller={actions} state={actionSnapshot} scope={scope}
            onPickerAccessChanged={() => { actions.retire(); controller.close() }} /> : null}
      </div>
      {!blocked ? <form onSubmit={event => { event.preventDefault(); actions.hide(); void controller.submit(locale) }} className="border-t border-line p-4">
        <label htmlFor={inputId} className="mb-1.5 block text-xs font-semibold text-ink2">{t('question')}</label>
        <textarea ref={input} id={inputId} value={state.draft} onChange={event => controller.edit(event.target.value)}
          disabled={waiting} maxLength={1500} rows={3} placeholder={t('placeholder')}
          className="w-full resize-y rounded-lg border border-line bg-white px-3 py-2 text-sm text-ink disabled:opacity-60" />
        <div className="mt-2 flex items-center justify-between gap-2">
          {waiting ? <button type="button" onClick={controller.cancel} className="rounded-lg border border-line bg-white px-3 py-2 text-xs font-medium cursor-pointer">{t('cancel')}</button>
            : <button type="button" onClick={controller.newQuestion} className="rounded-lg border border-line bg-white px-3 py-2 text-xs font-medium cursor-pointer">{t('new_question')}</button>}
          <button type="submit" disabled={waiting || !state.draft.trim()} className="flex items-center gap-1.5 rounded-lg border-0 bg-sea px-3 py-2 text-xs font-semibold text-white cursor-pointer disabled:cursor-default disabled:opacity-50"><Send size={13} aria-hidden="true" />{t('ask')}</button>
        </div>
      </form> : null}
    </section> : null}
  </>
}
