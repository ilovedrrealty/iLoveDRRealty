import { useEffect, useState, type ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { getAssignedClients, type AssignedClientPage } from '../../api/contactSharing'
import { ShareContactButton } from '../../components/shared/ShareContactDialog'
import type { UserInfo } from '../../lib/auth'
import type { Role } from '../../App'
import { AssignedClientInbox } from '../../components/inbox/AssignedClientInbox'
import { allowNetworkNavigation } from '../../components/network/NetworkShared'

type Snapshot = { key: string; data: AssignedClientPage | null; loading: boolean; error: boolean }

export function RealtorClients({ user, workspace }: { user: UserInfo; workspace: Role }) {
  return <AssignedClientRoster key={JSON.stringify([user.id, user.role, workspace])} user={user} workspace={workspace} />
}

function AssignedClientRoster({ user, workspace }: { user: UserInfo; workspace: Role }) {
  const { t } = useTranslation('contact_share')
  const [query, setQuery] = useState(''), [search, setSearch] = useState(''), [page, setPage] = useState(1)
  const [retry, setRetry] = useState(0)
  const scope = JSON.stringify([user.id, user.role, workspace, page, search, retry])
  const [snapshot, setSnapshot] = useState<Snapshot>({ key: scope, data: null, loading: true, error: false })
  const { data, loading, error } = snapshot.key === scope ? snapshot : { data: null, loading: true, error: false }
  useEffect(() => {
    const controller = new AbortController(); setSnapshot({ key: scope, data: null, loading: true, error: false })
    getAssignedClients(page, search, controller.signal).then(value => {
      if (!controller.signal.aborted) setSnapshot({ key: scope, data: value, loading: false, error: false })
    }).catch(() => {
      if (!controller.signal.aborted) setSnapshot({ key: scope, data: null, loading: false, error: true })
    })
    return () => controller.abort()
  }, [scope, page, search])
  function content(controls?: { message: (client: AssignedClientPage['items'][number]) => void; locked: boolean; unavailable: boolean; activeClientId: string | null; feedback: ReactNode }) {
    const locked = controls?.locked ?? false
    return <section aria-label={t('clients_title')} className="space-y-4 rounded-2xl border border-line bg-paper p-4 sm:p-6">
    <p className="text-sm text-ink2">{t('clients_note')}</p>
    <form className="flex flex-wrap gap-3" onSubmit={event => { event.preventDefault(); if (!locked && allowNetworkNavigation()) { setPage(1); setSearch(query.trim()) } }}>
      <label className="min-w-0 flex-1 text-sm font-semibold text-ink">{t('clients_search')}<input maxLength={160} disabled={locked} value={query} onChange={event => setQuery(event.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-white px-3 font-normal disabled:opacity-50" /></label>
      <button type="submit" disabled={locked} className="min-h-11 self-end rounded-xl bg-sea px-4 text-sm font-bold text-white disabled:opacity-50">{t('search')}</button>
    </form>
    {loading ? <p role="status">{t('loading')}</p> : error ? <div role="alert"><p>{t('clients_error')}</p><button type="button" onClick={() => { if (allowNetworkNavigation()) setRetry(value => value + 1) }} className="min-h-11 underline">{t('retry')}</button></div> : data && <>
      <p className="text-sm text-ink2">{t('clients_count', { count: data.total })}</p>
      {!data.items.length ? <p>{t('clients_empty')}</p> : <ul className="divide-y divide-line">{data.items.map(contact => <li key={contact.id} data-assigned-client={contact.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
        <div className="w-full min-w-0 break-words sm:w-auto sm:flex-1"><h2 className="font-semibold text-ink">{contact.name}</h2>{contact.email && <p className="text-sm text-ink2">{contact.email}</p>}{contact.phone && <p className="text-sm text-ink2">{contact.phone}</p>}</div>
        <div className="flex w-full min-w-0 flex-wrap gap-2 sm:w-auto">
          <button type="button" data-assigned-client-message={contact.id} disabled={locked || !controls || controls.unavailable} aria-label={t('message_client', { name: contact.name })} onClick={() => controls?.message(contact)} className="min-h-11 rounded-xl bg-sea px-4 py-2 text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sea disabled:opacity-50">{t(locked && controls?.activeClientId === contact.id.toLowerCase() ? 'message_opening' : 'message')}</button>
          <ShareContactButton contact={contact} source={{ kind: 'user', id: contact.id }} />
        </div>
        {controls?.activeClientId === contact.id.toLowerCase() ? <div className="w-full min-w-0">{controls.feedback}</div> : null}
      </li>)}</ul>}
      <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" disabled={locked || page === 1} onClick={() => { if (allowNetworkNavigation()) setPage(value => value - 1) }} className="min-h-11 rounded-xl border border-line px-4 disabled:opacity-50">{t('previous')}</button><span className="text-sm">{t('page', { page })}</span><button type="button" disabled={locked || page * 50 >= data.total} onClick={() => { if (allowNetworkNavigation()) setPage(value => value + 1) }} className="min-h-11 rounded-xl border border-line px-4 disabled:opacity-50">{t('next')}</button></div>
      <button type="button" disabled={locked} onClick={() => { if (allowNetworkNavigation()) setRetry(value => value + 1) }} className="min-h-11 text-sm underline disabled:opacity-50">{t('refresh_clients')}</button>
    </>}
  </section>
  }
  return data ? <AssignedClientInbox key={scope} user={user} workspace={workspace} page={page} search={search} clients={data.items}>{content}</AssignedClientInbox> : content()
}
