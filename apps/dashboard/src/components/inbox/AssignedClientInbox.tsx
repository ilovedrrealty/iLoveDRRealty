import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import type { Role } from '../../App'
import type { UserInfo } from '../../lib/auth'
import { getMe } from '../../api/auth'
import { getAssignedClients, type AssignedClient } from '../../api/contactSharing'
import { getInboxConversation, getInboxPolicy, inboxId, InboxContractError, type PreparedCommand, type Summary } from '../../api/inbox'
import { useInboxCommand } from '../../hooks/useInboxCommand'
import { inboxAccessLost } from '../../hooks/useInboxRead'
import { allowNetworkNavigation, useNetworkDraftGuard } from '../network/NetworkShared'
import { InboxCommandStatus, INBOX_BUTTON } from './InboxShared'

type Controls = { message: (client: AssignedClient) => void; locked: boolean; unavailable: boolean; activeClientId: string | null; feedback: ReactNode }
type Props = { user: UserInfo; workspace: Role; page: number; search: string; clients: AssignedClient[]; children: (controls: Controls) => ReactNode }
type Current = { assigned: boolean; conversation: Summary | null }

export function assignedClientInboxDestination(user: Pick<UserInfo, 'id' | 'role'>, workspace: Role, conversation: string): string {
  inboxId(user.id)
  if (user.role !== 'realtor' && user.role !== 'admin') throw new InboxContractError()
  const params = new URLSearchParams()
  if (user.role === 'admin') {
    if (!['Admin', 'Buyer', 'Owner', 'Realtor'].includes(workspace)) throw new InboxContractError()
    params.set('workspace', workspace.toLowerCase())
  }
  params.set('conversation', inboxId(conversation))
  return '/inbox?' + params.toString()
}

export function assignedClientConversationMatches(conversation: Summary, actor: string, recipient: string): boolean {
  const ids = conversation.participants.map(member => member.id)
  return !conversation.is_observer && ids.length === 2 && new Set(ids).size === 2
    && ids.includes(inboxId(actor)) && ids.includes(inboxId(recipient))
}

/** A changed actor, workspace or roster context retires the entire single-attempt state. */
export function AssignedClientInbox(props: Props) {
  const scope = JSON.stringify([props.user.id, props.user.role, props.workspace, props.page, props.search])
  const currentScope = useRef(scope); currentScope.current = scope
  return <AssignedClientInboxScope key={scope} {...props} isCurrent={() => currentScope.current === scope} />
}

function AssignedClientInboxScope({ user, workspace, page, search, clients, children, isCurrent }: Props & { isCurrent: () => boolean }) {
  const { t } = useTranslation('contact_share'), navigate = useNavigate()
  const actorAllowed = user.role === 'realtor' || user.role === 'admin'
  const [selected, setSelected] = useState<AssignedClient | null>(null), selectedRef = useRef<AssignedClient | null>(null)
  const [checking, setChecking] = useState(false), [issue, setIssue] = useState(''), [accessLost, setAccessLost] = useState(false)
  const [confirmed, setConfirmed] = useState<Summary | null>(null), [navigationHeld, setNavigationHeld] = useState(false)
  const alive = useRef(false), request = useRef<AbortController | null>(null), starting = useRef(false)
  const roster = useRef(clients); roster.current = clients
  useLayoutEffect(() => {
    alive.current = true
    return () => { alive.current = false; request.current?.abort() }
  }, [])

  async function authorization(recipient: string, signal: AbortSignal): Promise<Current> {
    // Read the actual signed-in actor and requested roster page, not the Inbox's
    // first recipient page. The mutation and every later read remain server-authorized.
    const [currentUser, , currentClients] = await Promise.all([getMe(signal), getInboxPolicy(signal), getAssignedClients(page, search, signal)])
    return { assigned: currentUser.id === user.id && currentUser.role === user.role && actorAllowed
      && currentClients.items.some(client => inboxId(client.id) === recipient), conversation: null }
  }
  async function currentConversation(id: string, recipient: string, signal: AbortSignal): Promise<Current> {
    const current = await authorization(recipient, signal)
    if (!current.assigned) return current
    const conversation = await getInboxConversation(id, signal)
    if (!assignedClientConversationMatches(conversation, user.id, recipient)) throw new InboxContractError()
    const currentUser = await getMe(signal)
    return { assigned: currentUser.id === user.id && currentUser.role === user.role
      && conversation.can_send && conversation.read_only_reason === null, conversation }
  }
  function recipientOf(attempt: PreparedCommand) {
    const recipient = inboxId(attempt.body.recipient_id)
    if (attempt.action !== 'conversation_opened' || recipient !== selectedRef.current?.id) throw new InboxContractError()
    return recipient
  }
  function applied(current: Current) {
    if (!alive.current || !isCurrent()) return
    if (!current.assigned || !current.conversation) { setAccessLost(true); setIssue('message_unavailable'); return }
    setIssue(''); setNavigationHeld(false); setConfirmed(current.conversation)
  }
  const command = useInboxCommand<Current>({
    load: (receipt, attempt, signal) => currentConversation(receipt.target_id, recipientOf(attempt), signal),
    authorize: (attempt, signal) => authorization(recipientOf(attempt), signal),
    canRetry: (attempt, current) => current.assigned && attempt.body.recipient_id === selectedRef.current?.id,
    applied,
    reviewed: current => { if (alive.current && isCurrent() && !current.assigned) { setAccessLost(true); setIssue('message_unavailable') } },
  }, accessLost || !actorAllowed)
  const unavailable = command.denied || accessLost || !actorAllowed
  const locked = checking || command.busy || command.pending !== null && !command.denied
  useNetworkDraftGuard(checking || command.pending !== null, checking || command.busy)
  // Run after the completed command's draft guard has been retired. Other current
  // dashboard draft guards still have to allow navigation; no URL starts a command.
  useEffect(() => {
    if (!alive.current || !isCurrent() || !confirmed || checking || command.busy || command.pending || command.denied || accessLost) return
    if (allowNetworkNavigation()) navigate(assignedClientInboxDestination(user, workspace, confirmed.id))
    else setNavigationHeld(true)
  }, [confirmed, checking, command.busy, command.pending, command.denied, accessLost, navigate, user.id, user.role, workspace])

  async function message(client: AssignedClient, existing?: Summary) {
    if (starting.current || command.busy || command.pending || command.denied || accessLost || !actorAllowed || !alive.current || !isCurrent()) return
    const member = roster.current.find(item => item.id === client.id)
    if (!member || !allowNetworkNavigation()) return
    let recipient: string
    try { recipient = inboxId(member.id); if (recipient === inboxId(user.id)) throw new InboxContractError() }
    catch { setIssue('message_unavailable'); return }
    const controller = new AbortController()
    request.current?.abort(); request.current = controller; starting.current = true
    selectedRef.current = { ...member, id: recipient }; setSelected(selectedRef.current)
    setChecking(true); setIssue(''); setNavigationHeld(false); setConfirmed(null)
    const active = () => alive.current && isCurrent() && request.current === controller && !controller.signal.aborted
    try {
      const current = existing ? await currentConversation(existing.id, recipient, controller.signal) : await authorization(recipient, controller.signal)
      if (!active()) return
      if (!current.assigned) { setAccessLost(true); setIssue('message_unavailable'); return }
      if (existing) applied(current)
      else command.send({ action: 'conversation_opened', submission_id: crypto.randomUUID(), recipient_id: recipient })
    } catch (cause) {
      if (active()) { if (inboxAccessLost(cause)) setAccessLost(true); setIssue(inboxAccessLost(cause) ? 'message_unavailable' : 'message_check_failed') }
    } finally {
      if (request.current === controller) starting.current = false
      if (active()) setChecking(false)
    }
  }

  const feedback = selected || issue || !actorAllowed ? <section aria-label={t('message_status')} data-assigned-client-inbox className="min-w-0 space-y-3 rounded-xl border border-line bg-white p-4 text-sm" aria-busy={checking || command.busy}>
      {selected ? <p className="break-words font-semibold">{t('message_for', { name: selected.name })}</p> : null}
      {checking ? <p role="status">{t('message_checking')}</p> : null}
      {issue || unavailable ? <p role="alert" className="text-red-800">{t(issue || 'message_unavailable')}</p> : null}
      <p className="text-xs text-ink2">{t('message_no_send')}</p>
      <InboxCommandStatus command={{ ...command, saved: command.saved && !unavailable }} />
      {navigationHeld && confirmed && selected ? <><p role="status">{t('message_navigation_held')}</p><button type="button" className={INBOX_BUTTON} disabled={locked} onClick={() => void message(selected, confirmed)}>{t('message_open_verified')}</button></> : null}
    </section> : null
  return <>
    {children({ message: client => { void message(client) }, locked, unavailable, activeClientId: selected?.id ?? null, feedback })}
    {!selected || !clients.some(client => inboxId(client.id) === selected.id) ? feedback : null}
  </>
}
