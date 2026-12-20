import { InternalAssistantError, internalQuestionBody } from '../api/internalAssistant'
import type { InternalAssistantLocale, InternalAssistantSession, InternalAssistantTurn } from '../api/internalAssistant'

export interface InternalAssistantScope { userId: string; role: string; workspace: string }
export interface InternalAssistantWire {
  session(signal: AbortSignal): Promise<InternalAssistantSession>
  turn(session: InternalAssistantSession, locale: InternalAssistantLocale, message: string, signal: AbortSignal): Promise<InternalAssistantTurn>
}
export type InternalAssistantStage = 'closed' | 'connecting' | 'idle' | 'working' | 'answer' | 'unavailable' | 'access-changed' | 'canceled' | 'busy' | 'invalid'
export interface InternalAssistantState {
  scope: string
  open: boolean
  stage: InternalAssistantStage
  draft: string
  question: string
  result: InternalAssistantTurn | null
}
export const internalAssistantScopeKey = (scope: InternalAssistantScope) => JSON.stringify([scope.userId, scope.role, scope.workspace])

/** One memory-only turn owner. Scope and lifetime retirement precede all awaits. */
export class InternalAssistantController {
  private generation = 0
  private active: AbortController | null = null
  private listeners = new Set<() => void>()
  private scope: InternalAssistantScope
  private state: InternalAssistantState
  constructor(private readonly wire: InternalAssistantWire, scope: InternalAssistantScope) {
    this.scope = Object.freeze({ ...scope })
    this.state = this.empty('closed', false)
  }
  getSnapshot = () => this.state
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener) }
  private empty(stage: InternalAssistantStage, open = true): InternalAssistantState {
    return Object.freeze({ scope: internalAssistantScopeKey(this.scope), open, stage, draft: '', question: '', result: null })
  }
  private update(value: InternalAssistantState) {
    this.state = Object.freeze(value); this.listeners.forEach(listener => listener())
  }
  private begin(stage: InternalAssistantStage, open = true) {
    this.generation += 1; this.active?.abort(); this.active = null
    this.update(this.empty(stage, open))
    return this.generation
  }
  private current(generation: number, key: string, signal: AbortSignal) {
    return generation === this.generation && key === internalAssistantScopeKey(this.scope) && !signal.aborted && this.state.open
  }
  private identity(session: InternalAssistantSession) {
    return session.user_id === this.scope.userId && session.role === this.scope.role
      && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(this.scope.userId)
      && ['buyer', 'owner', 'realtor', 'admin'].includes(this.scope.role)
  }
  private finishError(error: unknown, generation: number, key: string, signal: AbortSignal) {
    if (!this.current(generation, key, signal)) return
    const issue = error instanceof InternalAssistantError ? error.code : 'unavailable'
    this.begin(issue === 'access-changed' ? 'access-changed' : issue === 'busy' ? 'busy'
      : issue === 'invalid' ? 'invalid' : issue === 'canceled' ? 'canceled' : 'unavailable')
  }
  rebind(scope: InternalAssistantScope) {
    if (internalAssistantScopeKey(scope) === internalAssistantScopeKey(this.scope)) return
    this.scope = Object.freeze({ ...scope }); this.begin('closed', false)
  }
  close = () => { this.begin('closed', false) }
  cancel = () => { this.begin('canceled') }
  newQuestion = () => { this.begin('idle') }
  dispose = () => { this.close(); this.listeners.clear() }
  edit = (draft: string) => {
    if (!this.state.open || ['connecting', 'working', 'access-changed', 'unavailable'].includes(this.state.stage)) return
    this.begin('idle'); this.update({ ...this.state, draft })
  }
  open = async () => {
    const generation = this.begin('connecting'), key = internalAssistantScopeKey(this.scope)
    const active = new AbortController(); this.active = active
    try {
      const session = await this.wire.session(active.signal)
      if (!this.current(generation, key, active.signal)) return
      if (!this.identity(session)) { this.begin('access-changed'); return }
      if (!session.model_enabled) { this.begin('unavailable'); return }
      this.update(this.empty('idle'))
    } catch (error) { this.finishError(error, generation, key, active.signal) }
    finally { if (this.active === active) this.active = null }
  }
  submit = async (locale: InternalAssistantLocale) => {
    if (!this.state.open || ['connecting', 'working', 'access-changed', 'unavailable'].includes(this.state.stage)) return
    const question = this.state.draft
    try { internalQuestionBody(locale, question) }
    catch { this.update({ ...this.state, stage: 'invalid', question: '', result: null }); return }
    const generation = this.begin('working'), key = internalAssistantScopeKey(this.scope)
    this.update({ ...this.state, question: question.trim() })
    const active = new AbortController(); this.active = active
    try {
      const session = await this.wire.session(active.signal)
      if (!this.current(generation, key, active.signal)) return
      if (!this.identity(session)) { this.begin('access-changed'); return }
      if (!session.model_enabled) { this.begin('unavailable'); return }
      const result = await this.wire.turn(session, locale, question.trim(), active.signal)
      if (!this.current(generation, key, active.signal)) return
      // A same-role cookie/account swap or renewed JWT must not release a prior
      // identity's answer under cached dashboard props, even across other tabs.
      const finalSession = await this.wire.session(active.signal)
      if (!this.current(generation, key, active.signal)) return
      if (!this.identity(finalSession) || finalSession.csrf_token !== session.csrf_token) {
        this.begin('access-changed'); return
      }
      if (!finalSession.model_enabled) { this.begin('unavailable'); return }
      this.update({ ...this.state, stage: 'answer', result })
    } catch (error) { this.finishError(error, generation, key, active.signal) }
    finally { if (this.active === active) this.active = null }
  }
}

/** Browser lifetime adapter; no auth or transcript is read from browser storage. */
export function bindInternalAssistantLifecycle(controller: InternalAssistantController,
  browser: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  page: Pick<Document, 'addEventListener' | 'removeEventListener' | 'hidden'>) {
  let resume = false, disposed = false, queued = false
  const close = () => { resume = false; controller.close() }
  const hide = () => { resume ||= controller.getSnapshot().open; controller.close() }
  const returned = () => {
    resume ||= controller.getSnapshot().open
    controller.close() // Synchronous privacy retirement precedes any new await.
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      if (!disposed && !page.hidden && resume) { resume = false; void controller.open() }
    })
  }
  const visibility = () => { if (page.hidden) hide(); else returned() }
  const listeners = [['ildr:before-dashboard-navigation', close], ['popstate', close], ['blur', hide], ['pagehide', hide],
    ['focus', returned], ['pageshow', returned], ['storage', returned]] as const
  listeners.forEach(([name, listener]) => browser.addEventListener(name, listener))
  page.addEventListener('visibilitychange', visibility)
  return {
    close,
    dispose: () => {
      disposed = true; resume = false; controller.dispose()
      listeners.forEach(([name, listener]) => browser.removeEventListener(name, listener))
      page.removeEventListener('visibilitychange', visibility)
    },
  }
}
