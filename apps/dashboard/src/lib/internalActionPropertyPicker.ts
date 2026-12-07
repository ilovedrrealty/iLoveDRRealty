import { decodeInternalSession, InternalAssistantError } from '../api/internalAssistant'
import type { InternalAssistantSession } from '../api/internalAssistant'
import { actionUUID } from '../api/internalAssistantActions'
import { PropertyPickerError, propertySearch } from '../api/internalActionListings'
import type { PropertyChoice, PropertyChoices, PropertySearch, PropertyPickerStatus } from '../api/internalActionListings'
import { internalAssistantScopeKey } from './internalAssistant'
import type { InternalAssistantScope } from './internalAssistant'

export interface PropertyPickerWire {
  session(signal: AbortSignal): Promise<InternalAssistantSession>
  search(session: InternalAssistantSession, search: PropertySearch, signal: AbortSignal): Promise<PropertyChoices>
}
export interface PropertyPickerState {
  readonly scope: string; readonly stage: 'idle' | 'waiting' | 'loading' | 'ready' | 'invalid' | 'unavailable' | 'access-changed' | 'retired'
  readonly query: string; readonly status: PropertyPickerStatus; readonly page: number; readonly total: number
  readonly items: readonly PropertyChoice[]; readonly selected: PropertyChoice | null
}
export interface PickerScheduler { later(fn: () => void): unknown; cancel(handle: unknown): void }
const scheduler: PickerScheduler = { later: fn => setTimeout(fn, 300), cancel: handle => clearTimeout(handle as ReturnType<typeof setTimeout>) }
/** Memory-only labels. Selecting never previews, confirms or executes an action. */
export class InternalActionPropertyPicker {
  private scope: InternalAssistantScope
  private generation = 0
  private active: AbortController | null = null
  private pending: unknown = null
  private retired = false
  private state: PropertyPickerState
  private listeners = new Set<() => void>()
  constructor(private readonly wire: PropertyPickerWire, scope: InternalAssistantScope,
    private readonly selectTarget: (id: string) => void, private readonly clock: PickerScheduler = scheduler,
    private readonly accessChanged: () => void = () => {}) {
    this.scope = Object.freeze({ ...scope }); this.state = this.empty(this.allowed() ? 'idle' : 'access-changed')
  }
  getSnapshot = () => this.state
  subscribe = (fn: () => void) => { this.listeners.add(fn); return () => this.listeners.delete(fn) }
  private allowed() { return this.scope.role === 'admin' && actionUUID(this.scope.userId) }
  private empty(stage: PropertyPickerState['stage']): PropertyPickerState {
    return Object.freeze({ scope: internalAssistantScopeKey(this.scope), stage, query: '', status: 'all', page: 1, total: 0,
      items: Object.freeze([]), selected: null })
  }
  private update(value: PropertyPickerState) { this.state = Object.freeze(value); this.listeners.forEach(fn => fn()) }
  private stop() {
    this.generation++; this.active?.abort(); this.active = null
    if (this.pending !== null) this.clock.cancel(this.pending)
    this.pending = null
  }
  private clear(stage: PropertyPickerState['stage']) {
    this.stop(); this.selectTarget(''); this.update(this.empty(stage))
  }
  activate(scope: InternalAssistantScope) {
    this.stop(); this.scope = Object.freeze({ ...scope }); this.retired = false
    this.selectTarget(''); this.update(this.empty(this.allowed() ? 'idle' : 'access-changed'))
  }
  hide = () => { this.clear(this.retired ? 'retired' : this.allowed() ? 'idle' : 'access-changed') }
  retire = () => { this.retired = true; this.clear('retired') }
  dispose = () => { this.retire(); this.listeners.clear() }
  private usable() { return this.allowed() && !this.retired && this.state.stage !== 'access-changed' }
  private current(generation: number, key: string, signal: AbortSignal) {
    return generation === this.generation && key === internalAssistantScopeKey(this.scope) && !signal.aborted && this.usable()
  }
  private identity(raw: InternalAssistantSession) {
    const value = decodeInternalSession(raw)
    if (!this.allowed() || value.role !== 'admin' || value.user_id !== this.scope.userId) throw new PropertyPickerError('access-changed')
    return value
  }
  change(query: string, status: PropertyPickerStatus = this.state.status) {
    if (!this.usable()) return
    this.stop(); this.selectTarget('')
    this.update({ ...this.empty('idle'), query, status })
    try { propertySearch({ q: query, status, page: 1 }) }
    catch { this.update({ ...this.state, stage: 'invalid' }); return }
    this.update({ ...this.state, stage: 'waiting' })
    this.pending = this.clock.later(() => { this.pending = null; void this.search() })
  }
  browse = () => { if (this.usable()) { const status = this.state.status; this.stop(); this.selectTarget('')
    this.update({ ...this.empty('idle'), status }); void this.search() } }
  page = (page: number) => {
    if (!this.usable() || this.state.stage !== 'ready' || !Number.isInteger(page) || page < 1
      || page > Math.min(1000, Math.ceil(this.state.total / 10)) || page === this.state.page) return
    this.stop(); this.selectTarget(''); this.update({ ...this.state, stage: 'idle', page, total: 0, items: Object.freeze([]), selected: null })
    void this.search()
  }
  choose(id: string) {
    if (!this.usable() || this.state.stage !== 'ready') return
    const item = this.state.items.find(value => value.id === id)
    if (!item) return
    this.update({ ...this.state, selected: item }); this.selectTarget(item.id)
  }
  manual = () => { if (this.usable()) { this.stop(); this.update({ ...this.state, stage: 'idle', total: 0, items: Object.freeze([]), selected: null }) } }
  retry = () => { if (this.usable()) void this.search() }
  private async search() {
    if (!this.usable()) return
    const search = { q: this.state.query, status: this.state.status, page: this.state.page }
    try { propertySearch(search) } catch { this.update({ ...this.state, stage: 'invalid' }); return }
    this.stop(); this.selectTarget(''); const generation = this.generation, key = internalAssistantScopeKey(this.scope)
    const active = new AbortController(); this.active = active
    this.update({ ...this.state, stage: 'loading', items: Object.freeze([]), selected: null, total: 0 })
    try {
      const session = this.identity(await this.wire.session(active.signal))
      if (!this.current(generation, key, active.signal)) return
      const page = await this.wire.search(session, search, active.signal)
      if (!this.current(generation, key, active.signal)) return
      const final = this.identity(await this.wire.session(active.signal))
      if (!this.current(generation, key, active.signal)) return
      if (final.csrf_token !== session.csrf_token) throw new PropertyPickerError('access-changed')
      this.update({ ...this.state, stage: 'ready', items: page.items, total: page.total })
    } catch (error) {
      if (!this.current(generation, key, active.signal)) return
      const code = error instanceof PropertyPickerError || error instanceof InternalAssistantError ? error.code : 'unavailable'
      if (code === 'access-changed') { this.clear('access-changed'); this.accessChanged() }
      else this.update({ ...this.state, stage: 'unavailable', items: Object.freeze([]), selected: null, total: 0 })
    } finally { if (this.active === active) this.active = null }
  }
}
export function bindPropertyPickerLifecycle(controller: InternalActionPropertyPicker,
  browser: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  page: Pick<Document, 'addEventListener' | 'removeEventListener'>) {
  const entries = [['ildr:before-dashboard-navigation', controller.retire], ['popstate', controller.retire],
    ['blur', controller.hide], ['pagehide', controller.hide], ['focus', controller.hide], ['pageshow', controller.hide], ['storage', controller.hide]] as const
  entries.forEach(([name, fn]) => browser.addEventListener(name, fn)); page.addEventListener('visibilitychange', controller.hide)
  return () => { entries.forEach(([name, fn]) => browser.removeEventListener(name, fn)); page.removeEventListener('visibilitychange', controller.hide); controller.retire() }
}
