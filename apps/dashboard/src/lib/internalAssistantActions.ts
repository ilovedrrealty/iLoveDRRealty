import { actionUUID, decodePropertyActionReceipt, normalizePropertyIntent, PropertyActionError, receiptMatchesIntent, samePropertyPreview } from '../api/internalAssistantActions'
import type { PropertyAction, PropertyActionReceipt, PropertyIntent } from '../api/internalAssistantActions'
import type { InternalAssistantSession } from '../api/internalAssistant'
import { internalAssistantScopeKey } from './internalAssistant'
import type { InternalAssistantScope } from './internalAssistant'

export interface ActionDraft { action: PropertyAction; target: string; fields: Readonly<Record<string, string>> }
export interface PropertyActionWire {
  session(signal: AbortSignal): Promise<InternalAssistantSession>
  preview(session: InternalAssistantSession, requestId: string, intent: PropertyIntent, signal: AbortSignal): Promise<PropertyActionReceipt>
  execute(session: InternalAssistantSession, receipt: PropertyActionReceipt, confirmation: string, signal: AbortSignal): Promise<PropertyActionReceipt>
  status(session: InternalAssistantSession, requestId: string, signal: AbortSignal): Promise<PropertyActionReceipt>
}
export type ActionStage = 'idle' | 'previewing' | 'ready' | 'executing' | 'checking' | 'unknown' | 'executed'
  | 'expired' | 'refused' | 'unavailable' | 'access-changed' | 'invalid' | 'retired'
export interface ActionViewState {
  scope: string; stage: ActionStage; draft: ActionDraft; requestId: string | null
  receipt: PropertyActionReceipt | null; confirmation: string
}
const emptyDraft = (action: PropertyAction = 'listing.create_draft'): ActionDraft => {
  const fields: Record<string, string> = {}
  if (action === 'listing.create_draft') Object.assign(fields, { type: 'villa', transaction: 'sale', currency: 'USD' })
  return Object.freeze({ action, target: '', fields: Object.freeze(fields) })
}
const busy = (stage: ActionStage) => ['previewing', 'executing', 'checking'].includes(stage)
export function draftIntent(draft: ActionDraft): PropertyIntent {
  const payload: Record<string, string | number> = {}
  for (const [key, raw] of Object.entries(draft.fields)) {
    if (!raw.trim()) continue
    if (['bedrooms', 'bathrooms', 'area_sqft', 'lot_size_sqft'].includes(key)) {
      if (!/^[0-9]+(?:\.[05])?$/.test(raw.trim())) throw new PropertyActionError('invalid')
      payload[key] = Number(raw.trim())
    } else payload[key] = raw.trim()
  }
  return normalizePropertyIntent({ action: draft.action, ...(draft.action === 'listing.create_draft' ? {} : { target_id: draft.target.trim() }), payload })
}

/** Memory-only action owner. No automatic execute/replay; status resolves doubt. */
export class InternalPropertyActionsController {
  private scope: InternalAssistantScope
  private state: ActionViewState
  private active: AbortController | null = null
  private generation = 0
  private retired = false
  private listeners = new Set<() => void>()
  constructor(private readonly wire: PropertyActionWire, scope: InternalAssistantScope,
    private readonly uuid: () => string = () => crypto.randomUUID()) {
    this.scope = Object.freeze({ ...scope }); this.state = this.empty()
  }
  private empty(stage: ActionStage = 'idle', requestId: string | null = null): ActionViewState {
    return Object.freeze({ scope: internalAssistantScopeKey(this.scope), stage, requestId,
      draft: emptyDraft(), receipt: null, confirmation: '' })
  }
  getSnapshot = () => this.state
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener) }
  private update(state: ActionViewState) { this.state = Object.freeze(state); this.listeners.forEach(fn => fn()) }
  private stop() { this.generation++; this.active?.abort(); this.active = null }
  private admin() { return !this.retired && this.scope.role === 'admin' && actionUUID(this.scope.userId) }
  private current(generation: number, key: string, signal: AbortSignal) {
    return this.admin() && generation === this.generation && key === internalAssistantScopeKey(this.scope) && !signal.aborted
  }
  private identity(session: InternalAssistantSession) { return session.role === 'admin' && session.user_id === this.scope.userId }
  /** Explicit mount/scope effect only; navigation retirement cannot self-revive. */
  activate(scope: InternalAssistantScope) {
    this.stop(); this.scope = Object.freeze({ ...scope }); this.retired = false; this.update(this.empty())
  }
  hide = () => {
    this.stop()
    this.update(this.empty(this.retired ? 'retired' : this.state.requestId ? 'unknown' : 'idle', this.state.requestId))
  }
  retire = () => { this.retired = true; this.hide() }
  dispose = () => { this.retire(); this.listeners.clear() }
  edit = (key: string, value: string) => {
    if (!this.admin() || busy(this.state.stage) || this.state.requestId || this.state.stage === 'access-changed') return
    if (key === 'target') this.update({ ...this.state, stage: 'idle', draft: Object.freeze({ ...this.state.draft, target: value }) })
    else this.update({ ...this.state, stage: 'idle', draft: Object.freeze({ ...this.state.draft,
      fields: Object.freeze({ ...this.state.draft.fields, [key]: value }) }) })
  }
  choose = (action: PropertyAction) => {
    if (!this.admin() || busy(this.state.stage) || this.state.requestId || this.state.stage === 'access-changed') return
    if (!['listing.create_draft', 'listing.edit', 'listing.archive'].includes(action)) return
    this.stop(); this.update({ ...this.empty(), draft: emptyDraft(action) })
  }
  newIntent = () => {
    // A known pending preview has never dispatched execution. An unknown or
    // in-flight result must be checked, never replaced by a fresh request UUID.
    if (!this.admin() || busy(this.state.stage) || ['unknown', 'access-changed'].includes(this.state.stage)) return
    this.stop(); this.update(this.empty())
  }
  confirmText = (value: string) => {
    if (this.admin() && this.state.stage === 'ready') this.update({ ...this.state, confirmation: value })
  }
  private async run(kind: 'preview' | 'execute' | 'status', requestId: string, intent?: PropertyIntent) {
    if (!this.admin() || busy(this.state.stage)) return
    const previous = this.state.receipt, confirmation = this.state.confirmation
    this.stop(); const generation = this.generation, key = internalAssistantScopeKey(this.scope)
    const active = new AbortController(); this.active = active
    const stage = kind === 'preview' ? 'previewing' : kind === 'execute' ? 'executing' : 'checking'
    this.update({ ...this.empty(stage, requestId), ...(kind === 'preview' ? { draft: this.state.draft } : {}) })
    let dispatched = false
    try {
      const session = await this.wire.session(active.signal)
      if (!this.current(generation, key, active.signal)) return
      if (!this.identity(session)) throw new PropertyActionError('access-changed')
      dispatched = true
      const raw = kind === 'preview' ? await this.wire.preview(session, requestId, intent!, active.signal)
        : kind === 'execute' ? await this.wire.execute(session, previous!, confirmation, active.signal)
        : await this.wire.status(session, requestId, active.signal)
      if (!this.current(generation, key, active.signal)) return
      const receipt = decodePropertyActionReceipt(raw)
      if (receipt.request_id !== requestId || kind === 'preview' && (!intent || !receiptMatchesIntent(receipt, intent))
          || kind === 'execute' && (!previous || !samePropertyPreview(receipt, previous))) throw new PropertyActionError('protocol')
      // Verify the actual account and token again before releasing private
      // preview/results under cached dashboard identity props.
      const finalSession = await this.wire.session(active.signal)
      if (!this.current(generation, key, active.signal)) return
      if (!this.identity(finalSession) || finalSession.csrf_token !== session.csrf_token) throw new PropertyActionError('access-changed')
      this.update({ ...this.empty(receipt.state === 'pending' ? 'ready' : receipt.state, requestId), receipt })
    } catch (error) {
      if (!this.current(generation, key, active.signal)) return
      const issue = error && typeof error === 'object' && 'code' in error ? error.code : 'unavailable'
      if (issue === 'access-changed') this.update(this.empty('access-changed', requestId))
      else if (kind === 'preview' && (!dispatched || ['disabled', 'invalid', 'busy'].includes(issue as string))) {
        const draft = this.state.draft
        this.update({ ...this.empty(issue === 'invalid' ? 'invalid' : 'unavailable'), draft })
      } else this.update(this.empty('unknown', requestId))
    } finally { if (this.active === active) this.active = null }
  }
  preview = async () => {
    if (!this.admin() || busy(this.state.stage) || this.state.requestId || this.state.stage === 'access-changed') return
    let intent: PropertyIntent, requestId: string
    try { intent = draftIntent(this.state.draft); requestId = this.uuid(); if (!actionUUID(requestId)) throw new Error() }
    catch { this.update({ ...this.state, stage: 'invalid' }); return }
    await this.run('preview', requestId, intent)
  }
  execute = async () => {
    if (!this.admin() || this.state.stage !== 'ready' || !this.state.receipt
      || this.state.confirmation !== this.state.receipt.preview.confirmation) return
    await this.run('execute', this.state.receipt.request_id)
  }
  recover = async (requestId: string) => {
    if (!this.admin() || busy(this.state.stage) || this.state.stage === 'access-changed') return
    const value = requestId.trim()
    if (!actionUUID(value) || this.state.requestId && value !== this.state.requestId) {
      if (!this.state.requestId) this.update(this.empty('invalid'))
      return
    }
    await this.run('status', value)
  }
}

export function bindPropertyActionLifecycle(controller: InternalPropertyActionsController,
  browser: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  page: Pick<Document, 'addEventListener' | 'removeEventListener'>) {
  // No automatic revalidation callback can revive an old account or repeat a
  // write. Returning users explicitly request status with fresh actual auth.
  const listeners = [['ildr:before-dashboard-navigation', controller.retire], ['popstate', controller.retire],
    ['blur', controller.hide], ['pagehide', controller.hide], ['focus', controller.hide],
    ['pageshow', controller.hide], ['storage', controller.hide]] as const
  listeners.forEach(([name, fn]) => browser.addEventListener(name, fn))
  page.addEventListener('visibilitychange', controller.hide)
  return () => { controller.dispose(); listeners.forEach(([name, fn]) => browser.removeEventListener(name, fn))
    page.removeEventListener('visibilitychange', controller.hide) }
}
