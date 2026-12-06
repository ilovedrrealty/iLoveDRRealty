export type AccountAssignmentCurrent = Readonly<{ id: string; role: string; realtorId: string | null; realtorName: string | null }>
export class AccountAssignmentError extends Error {
  constructor(public readonly kind: 'denied' | 'refused' | 'unconfirmed' | 'unavailable') { super(kind) }
}
const uuid = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value)
export function decodeAccountAssignment(rows: unknown, targetId: string): AccountAssignmentCurrent {
  if (!uuid(targetId) || !Array.isArray(rows)) throw new AccountAssignmentError('unavailable')
  const matches = rows.filter(row => row && typeof row === 'object' && typeof row.id === 'string' && row.id.toLowerCase() === targetId.toLowerCase())
  if (matches.length !== 1) throw new AccountAssignmentError('unavailable')
  const row = matches[0]
  if (!['buyer', 'owner', 'admin', 'realtor'].includes(row.role) || !(row.assigned_realtor_id === null || uuid(row.assigned_realtor_id))
    || !(row.assigned_realtor_name === null || typeof row.assigned_realtor_name === 'string' && row.assigned_realtor_name.length <= 500)) throw new AccountAssignmentError('unavailable')
  return Object.freeze({ id: targetId.toLowerCase(), role: row.role, realtorId: row.assigned_realtor_id?.toLowerCase() ?? null, realtorName: row.assigned_realtor_name })
}
export interface AccountAssignmentWire {
  read(targetId: string, signal: AbortSignal): Promise<AccountAssignmentCurrent>
  write(targetId: string, realtorId: string | null, signal: AbortSignal): Promise<void>
}
export type AccountAssignmentStage = 'inactive' | 'retired' | 'reading' | 'ready' | 'saving' | 'saved' | 'read_failed' | 'saved_unverified' | 'unconfirmed' | 'refused' | 'denied'
export interface AccountAssignmentState {
  targetId: string
  stage: AccountAssignmentStage
  current: AccountAssignmentCurrent | null
  selected: string
  outcome: 'none' | 'confirmed' | 'unknown' | 'refused'
}
/** Legacy99 action semantics: one explicit PUT, never a replay/retry command. */
export class AccountAssignmentController {
  private generation = 0
  private active: AbortController | null = null
  private disposed = false
  private listeners = new Set<() => void>()
  private state: AccountAssignmentState
  constructor(private readonly targetId: string, private readonly wire: AccountAssignmentWire,
    private readonly onCurrent: (value: AccountAssignmentCurrent) => void) {
    if (!uuid(targetId)) throw new AccountAssignmentError('unavailable')
    this.state = Object.freeze({ targetId, stage: 'inactive', current: null, selected: '', outcome: 'none' })
  }
  getSnapshot = () => this.state
  subscribe = (listener: () => void) => { this.listeners.add(listener); return () => this.listeners.delete(listener) }
  private update(value: AccountAssignmentState) { this.state = Object.freeze(value); this.listeners.forEach(listener => listener()) }
  private begin(stage: AccountAssignmentStage, outcome = this.state.outcome) {
    ++this.generation; this.active?.abort(); this.active = new AbortController()
    this.update({ targetId: this.targetId, stage, current: null, selected: '', outcome })
    return { generation: this.generation, controller: this.active }
  }
  private alive(command: { generation: number; controller: AbortController }) {
    return !this.disposed && command.generation === this.generation && this.active === command.controller && !command.controller.signal.aborted
  }
  private failed(error: unknown, fallback: AccountAssignmentStage, outcome = this.state.outcome) {
    this.update({ targetId: this.targetId, stage: error instanceof AccountAssignmentError && error.kind === 'denied' ? 'denied' : fallback,
      current: null, selected: '', outcome })
  }
  private async current(command: { generation: number; controller: AbortController }, outcome: AccountAssignmentState['outcome']) {
    try {
      const value = await this.wire.read(this.targetId, command.controller.signal)
      if (!this.alive(command)) return
      if (value.id !== this.targetId.toLowerCase()) throw new AccountAssignmentError('unavailable')
      this.update({ targetId: this.targetId, stage: outcome === 'confirmed' ? 'saved' : outcome === 'unknown' ? 'unconfirmed' : 'ready',
        current: value, selected: value.realtorId ?? '', outcome })
      this.onCurrent(value)
    } catch (error) {
      if (this.alive(command)) this.failed(error, outcome === 'confirmed' ? 'saved_unverified' : outcome === 'unknown' ? 'unconfirmed' : 'read_failed', outcome)
    }
  }
  start = () => { this.disposed = false; return this.refresh() }
  refresh = async () => {
    if (this.disposed || ['saving', 'reading', 'denied'].includes(this.state.stage)) return
    const outcome = this.state.outcome, command = this.begin('reading', outcome)
    await this.current(command, outcome)
  }
  choose = (value: string) => {
    if (this.disposed || !['ready', 'saved'].includes(this.state.stage) || !this.state.current
      || !(value === '' || uuid(value))) return
    this.update({ ...this.state, selected: value.toLowerCase() })
  }
  save = async () => {
    const current = this.state.current, selected = this.state.selected
    if (this.disposed || !['ready', 'saved'].includes(this.state.stage) || !current
      || !['buyer', 'owner', 'admin'].includes(current.role) || selected === (current.realtorId ?? '')) return
    const command = this.begin('saving', 'none')
    try {
      await this.wire.write(this.targetId, selected || null, command.controller.signal)
      if (!this.alive(command)) return
      this.update({ ...this.state, stage: 'reading', outcome: 'confirmed' })
      await this.current(command, 'confirmed')
    } catch (error) {
      if (!this.alive(command)) return
      const refused = error instanceof AccountAssignmentError && error.kind === 'refused'
      this.failed(error, refused ? 'refused' : 'unconfirmed', refused ? 'refused' : 'unknown')
    }
  }
  retire = () => {
    const outcome = this.state.stage === 'saving' ? 'unknown' : this.state.outcome
    this.disposed = true
    ++this.generation; this.active?.abort(); this.active = null
    this.update({ targetId: this.targetId, stage: 'retired', current: null, selected: '', outcome })
  }
  dispose = () => { this.disposed = true; this.retire() }
}
