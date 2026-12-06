import { AssistantError, publicAssistantAPI, type AssistantIssue, type AssistantLocale, type AssistantSession, type ContactDraft, type ContactReceipt, type PreparedReview } from '../api/publicAssistant'

export const ASSISTANT_PENDING_KEY = 'ildr_assistant_contact_pending_v1'
export type ContactStage = 'idle' | 'preparing' | 'review' | 'confirming' | 'uncertain' | 'recorded' | 'expired' | 'recovery'
export interface AssistantContactState { stage: ContactStage; prepared: PreparedReview | null; receipt: ContactReceipt | null; issue: AssistantIssue | null; attempted: boolean }
type PendingStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
type API = typeof publicAssistantAPI
const initial = (): AssistantContactState => ({ stage: 'idle', prepared: null, receipt: null, issue: null, attempted: false })

/** One mounted customer flow. Private reviews remain in memory, outside the model. */
export class PublicAssistantContact {
  private value: AssistantContactState = initial()
  private readonly listeners = new Set<() => void>()
  private sessionValue: AssistantSession | null = null
  private sessionPending: Promise<AssistantSession> | null = null
  private preparedSession: AssistantSession | null = null
  private approved: { prepared: PreparedReview; session: AssistantSession; body: string } | null = null
  private prepareAbort: AbortController | null = null
  private confirmAbort: AbortController | null = null
  private generation = 0
  private storageChecked = false

  constructor(private readonly api: API = publicAssistantAPI,
    private readonly storage: () => PendingStorage = () => window.sessionStorage,
    private readonly now: () => number = Date.now) {}

  getSnapshot = () => this.value
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => { this.listeners.delete(listener) } }
  private set(value: AssistantContactState) { this.value = value; for (const listener of this.listeners) listener() }
  private issue(error: unknown): AssistantIssue { return error instanceof AssistantError ? error.code : 'network' }

  restorePending = () => {
    if (this.storageChecked) return
    this.storageChecked = true
    try {
      // Any pre-existing value is unresolved; never parse or expose stored text.
      if (this.storage().getItem(ASSISTANT_PENDING_KEY) !== null) this.set({ ...initial(), stage: 'recovery', issue: 'manual_recovery', attempted: true })
    } catch { /* Confirmation still requires a successful write/read below. */ }
  }

  async session(signal?: AbortSignal): Promise<AssistantSession> {
    this.restorePending()
    if (signal?.aborted) throw new AssistantError('network')
    if (this.sessionValue && this.sessionValue.session_expires_at * 1000 > this.now()) return this.sessionValue
    // Issuing a replacement session could invalidate an unresolved signed command.
    if (this.value.attempted) throw new AssistantError('manual_recovery')
    if (!this.sessionPending) {
      // The API owns its existing 15-second bound. Retiring one consumer must
      // not cancel shared cookie issuance or start a competing session request.
      const pending = this.api.session().then(session => { this.sessionValue = session; return session })
      this.sessionPending = pending
      const clear = () => { if (this.sessionPending === pending) this.sessionPending = null }
      void pending.then(clear, clear)
    }
    const pending = this.sessionPending
    if (!signal) return pending
    return new Promise<AssistantSession>((resolve, reject) => {
      const abort = () => { signal.removeEventListener('abort', abort); reject(new AssistantError('network')) }
      signal.addEventListener('abort', abort, { once: true })
      pending.then(session => {
        signal.removeEventListener('abort', abort)
        if (signal.aborted) reject(new AssistantError('network'))
        else resolve(session)
      }, error => { signal.removeEventListener('abort', abort); reject(error) })
      if (signal.aborted) abort()
    })
  }

  sessionLost = () => {
    this.sessionValue = null
    if (this.value.attempted) this.set({ ...this.value, stage: 'recovery', prepared: null, issue: 'assistant_session_required' })
    else this.edit()
  }

  startContact() {
    this.restorePending()
    if (this.value.stage === 'recorded') {
      this.storageChecked = false; this.set(initial()); this.restorePending()
    } else if (!this.value.attempted) this.edit()
  }

  edit = () => {
    if (this.value.attempted) return
    this.generation += 1; this.prepareAbort?.abort(); this.prepareAbort = null
    this.preparedSession = null
    this.set(initial())
  }

  async prepare(language: AssistantLocale, draft: ContactDraft) {
    this.restorePending()
    if (this.value.attempted) return
    this.prepareAbort?.abort()
    const controller = new AbortController(), generation = ++this.generation
    this.prepareAbort = controller
    this.set({ ...initial(), stage: 'preparing' })
    try {
      const session = await this.session(controller.signal)
      if (controller.signal.aborted || generation !== this.generation) return
      if (!session.contact_enabled) throw new AssistantError('assistant_disabled')
      const prepared = await this.api.prepare(session, language, draft, controller.signal)
      if (controller.signal.aborted || generation !== this.generation) return
      if (prepared.review.intent !== draft.intent || prepared.review.property_id !== draft.property_id) throw new AssistantError('protocol')
      this.preparedSession = session
      this.set({ ...initial(), stage: 'review', prepared })
    } catch (error) {
      if (!controller.signal.aborted && generation === this.generation) {
        const issue = this.issue(error)
        if (issue === 'assistant_session_required') this.sessionValue = null
        this.set({ ...initial(), issue })
      }
    } finally { if (this.prepareAbort === controller) this.prepareAbort = null }
  }

  async confirm(customerConfirmed: boolean) {
    if (this.value.stage === 'confirming' || !customerConfirmed || !['review', 'uncertain'].includes(this.value.stage)) return
    const prepared = this.approved?.prepared ?? this.value.prepared
    const session = this.approved?.session ?? this.preparedSession
    if (!prepared || !session) return
    if (prepared.expires_at * 1000 <= this.now() || session.session_expires_at * 1000 <= this.now()) {
      this.set({ ...this.value, stage: 'expired', issue: 'review_expired' }); return
    }
    try {
      this.storage().setItem(ASSISTANT_PENDING_KEY, 'pending')
      if (this.storage().getItem(ASSISTANT_PENDING_KEY) !== 'pending') throw new Error()
    } catch { this.set({ ...this.value, issue: 'storage_unavailable' }); return }
    if (!this.approved) this.approved = { prepared, session, body: JSON.stringify({ review: prepared.review, confirmation_token: prepared.confirmation_token, customer_confirmed: true }) }
    const approved = this.approved, controller = new AbortController()
    this.confirmAbort = controller
    this.set({ stage: 'confirming', prepared, receipt: null, issue: null, attempted: true })
    try {
      const receipt = await this.api.confirm(approved.session, approved.body, controller.signal)
      if (controller.signal.aborted || this.confirmAbort !== controller || this.approved !== approved) return
      // Only a validated recorded receipt resolves the marker, never an error/expiry.
      try { this.storage().removeItem(ASSISTANT_PENDING_KEY) } catch { /* Durable receipt remains truthful; reload stays conservative. */ }
      this.approved = null; this.preparedSession = null
      this.set({ ...initial(), stage: 'recorded', receipt })
    } catch (error) {
      if (controller.signal.aborted || this.confirmAbort !== controller || this.approved !== approved) return
      const issue = this.issue(error)
      if (issue === 'assistant_session_required') this.sessionValue = null
      const stage = issue === 'review_expired' ? 'expired' : ['network', 'protocol', 'submission_unknown', 'assistant_busy'].includes(issue) ? 'uncertain' : 'recovery'
      this.set({ stage, prepared: stage === 'recovery' ? null : prepared, receipt: null, issue, attempted: true })
    } finally { if (this.confirmAbort === controller) this.confirmAbort = null }
  }

  retire = () => {
    if (this.value.stage === 'recorded') return
    if (!this.value.attempted) { this.edit(); return }
    // Closing/canceling the browser wait does not cancel a possible DB commit.
    if (this.value.stage === 'confirming') {
      this.confirmAbort?.abort()
      this.set({ ...this.value, stage: 'uncertain', issue: 'submission_unknown' })
    }
  }

  expire = () => {
    if (this.value.prepared && this.value.prepared.expires_at * 1000 <= this.now() && ['review', 'uncertain'].includes(this.value.stage)) this.set({ ...this.value, stage: 'expired', issue: 'review_expired' })
  }
}
