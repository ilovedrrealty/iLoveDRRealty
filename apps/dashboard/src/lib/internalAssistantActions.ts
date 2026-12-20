import { actionUUID, decodePropertyActionReceipt, normalizePropertyIntent, PropertyActionError, receiptMatchesIntent, samePropertyPreview } from '../api/internalAssistantActions'
import type { PropertyAction, PropertyActionReceipt, PropertyIntent } from '../api/internalAssistantActions'
import type { InternalAssistantSession } from '../api/internalAssistant'
import { internalAssistantScopeKey } from './internalAssistant'
import type { InternalAssistantScope } from './internalAssistant'
import { ActionContinuityConflict } from './internalActionContinuity'
import type { ActionContinuityStore } from './internalActionContinuity'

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
  executionPossible: boolean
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

/** Private facts stay in memory; opaque continuity prevents a fresh-key replay. */
export class InternalPropertyActionsController {
  private scope: InternalAssistantScope
  private state: ActionViewState
  private active: AbortController | null = null
  private generation = 0
  private retired = false
  private listeners = new Set<() => void>()
  constructor(private readonly wire: PropertyActionWire, scope: InternalAssistantScope, private readonly continuity: ActionContinuityStore,
    private readonly uuid: () => string = () => crypto.randomUUID()) {
    this.scope = Object.freeze({ ...scope }); this.state = this.restored()
  }
  private empty(stage: ActionStage = 'idle', requestId: string | null = null): ActionViewState {
    return Object.freeze({ scope: internalAssistantScopeKey(this.scope), stage, requestId,
      draft: emptyDraft(), receipt: null, confirmation: '', executionPossible: false })
  }
  private restored(): ActionViewState {
    if (this.scope.role !== 'admin') return this.empty()
    try {
      const prior = this.continuity.read(this.scope.userId)
      return prior ? Object.freeze({ ...this.empty('unknown', prior.request_id), executionPossible: prior.phase === 'execution-possible' }) : this.empty()
    } catch { return this.empty('unavailable') }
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
    this.stop(); this.scope = Object.freeze({ ...scope }); this.retired = false; this.update(this.restored())
  }
  hide = () => {
    this.stop()
    this.update({ ...this.empty(this.retired ? 'retired' : this.state.requestId ? 'unknown' : 'idle', this.state.requestId),
      executionPossible: this.state.executionPossible })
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
    // Only a never-executed preview-only reference may be discarded. Pending
    // recovery is a point-in-time read, not proof an earlier execute is gone.
    if (!this.admin() || busy(this.state.stage) || this.state.executionPossible || this.state.stage === 'access-changed') return
    if (this.state.requestId) {
      try {
        const saved = this.continuity.read(this.scope.userId)
        if (saved?.phase === 'execution-possible') { this.update({ ...this.empty('unknown', saved.request_id), executionPossible: true }); return }
        if (this.state.stage === 'unknown' && saved?.phase !== 'preview-only') return
        this.continuity.clear(this.scope.userId, this.state.requestId)
      } catch (error) { this.continuityError(error); return }
    }
    this.stop(); this.update(this.empty())
  }
  private continuityError(error: unknown) {
    this.stop()
    if (error instanceof ActionContinuityConflict) this.update({ ...this.empty('unknown', error.record.request_id),
      executionPossible: error.record.phase === 'execution-possible' })
    else this.update({ ...this.empty(this.state.requestId ? 'unknown' : 'unavailable', this.state.requestId),
      executionPossible: this.state.executionPossible })
  }
  confirmText = (value: string) => {
    if (this.admin() && this.state.stage === 'ready') this.update({ ...this.state, confirmation: value })
  }
  private async run(kind: 'preview' | 'execute' | 'status', requestId: string, intent?: PropertyIntent) {
    if (!this.admin() || busy(this.state.stage)) return
    const previous = this.state.receipt, confirmation = this.state.confirmation
    let executionPossible = this.state.executionPossible || kind !== 'preview'
    try {
      const prior = this.continuity.read(this.scope.userId)
      // A first manual lookup is read-only. Do not durably claim an arbitrary
      // mistyped/nonexistent reference before the server verifies it exists.
      if (kind !== 'status') {
        const saved = this.continuity.claim(this.scope.userId, requestId, executionPossible ? 'execution-possible' : 'preview-only')
        executionPossible = saved.phase === 'execution-possible'
      } else if (prior && prior.request_id !== requestId) throw new ActionContinuityConflict(prior)
    } catch (error) { this.continuityError(error); return }
    this.stop(); const generation = this.generation, key = internalAssistantScopeKey(this.scope)
    const active = new AbortController(); this.active = active
    const stage = kind === 'preview' ? 'previewing' : kind === 'execute' ? 'executing' : 'checking'
    this.update({ ...this.empty(stage, requestId), executionPossible, ...(kind === 'preview' ? { draft: this.state.draft } : {}) })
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
      if (receipt.state === 'pending') {
        try {
          const saved = this.continuity.claim(this.scope.userId, requestId, executionPossible ? 'execution-possible' : 'preview-only')
          executionPossible = saved.phase === 'execution-possible'
        } catch (error) { this.continuityError(error); return }
      } else {
        try { this.continuity.clear(this.scope.userId, requestId) }
        catch (error) { this.continuityError(error); return }
        executionPossible = false
      }
      this.update({ ...this.empty(receipt.state === 'pending' ? 'ready' : receipt.state, requestId), receipt, executionPossible })
    } catch (error) {
      if (!this.current(generation, key, active.signal)) return
      const issue = error && typeof error === 'object' && 'code' in error ? error.code : 'unavailable'
      if (issue === 'access-changed') this.update({ ...this.empty('access-changed', requestId), executionPossible })
      else if (kind === 'preview' && !executionPossible && (!dispatched || ['disabled', 'invalid', 'busy'].includes(issue as string))) {
        const draft = this.state.draft
        try { this.continuity.clear(this.scope.userId, requestId) }
        catch (error) { this.continuityError(error); return }
        this.update({ ...this.empty(issue === 'invalid' ? 'invalid' : 'unavailable'), draft })
      } else this.update({ ...this.empty('unknown', requestId), executionPossible })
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
