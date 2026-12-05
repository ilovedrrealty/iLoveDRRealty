import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { getAssignedClients, type AssignedClientPage } from '../../api/contactSharing'
import { ShareContactButton } from '../../components/shared/ShareContactDialog'

export function RealtorClients() {
  const { t } = useTranslation('contact_share')
  const [query, setQuery] = useState(''), [search, setSearch] = useState(''), [page, setPage] = useState(1)
  const [data, setData] = useState<AssignedClientPage | null>(null), [loading, setLoading] = useState(true)
  const [error, setError] = useState(false), [retry, setRetry] = useState(0)
  useEffect(() => {
    const controller = new AbortController(); setLoading(true); setError(false); setData(null)
    getAssignedClients(page, search, controller.signal).then(value => {
      if (!controller.signal.aborted) setData(value)
    }).catch(() => { if (!controller.signal.aborted) setError(true) }).finally(() => {
      if (!controller.signal.aborted) setLoading(false)
    })
    return () => controller.abort()
  }, [page, search, retry])
  return <section className="space-y-4 rounded-2xl border border-line bg-paper p-4 sm:p-6">
    <p className="text-sm text-ink2">{t('clients_note')}</p>
    <form className="flex flex-wrap gap-3" onSubmit={event => { event.preventDefault(); setPage(1); setSearch(query.trim()) }}>
      <label className="min-w-0 flex-1 text-sm font-semibold text-ink">{t('clients_search')}<input maxLength={160} value={query} onChange={event => setQuery(event.target.value)} className="mt-1 block min-h-11 w-full rounded-xl border border-line bg-white px-3 font-normal" /></label>
      <button type="submit" className="min-h-11 self-end rounded-xl bg-sea px-4 text-sm font-bold text-white">{t('search')}</button>
    </form>
    {loading ? <p role="status">{t('loading')}</p> : error ? <div role="alert"><p>{t('clients_error')}</p><button type="button" onClick={() => setRetry(value => value + 1)} className="min-h-11 underline">{t('retry')}</button></div> : data && <>
      <p className="text-sm text-ink2">{t('clients_count', { count: data.total })}</p>
      {!data.items.length ? <p>{t('clients_empty')}</p> : <ul className="divide-y divide-line">{data.items.map(contact => <li key={contact.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
        <div className="min-w-0 flex-1 break-words"><h2 className="font-semibold text-ink">{contact.name}</h2>{contact.email && <p className="text-sm text-ink2">{contact.email}</p>}{contact.phone && <p className="text-sm text-ink2">{contact.phone}</p>}</div>
        <ShareContactButton contact={contact} source={{ kind: 'user', id: contact.id }} />
      </li>)}</ul>}
      <div className="flex flex-wrap items-center justify-between gap-3"><button type="button" disabled={page === 1} onClick={() => setPage(value => value - 1)} className="min-h-11 rounded-xl border border-line px-4 disabled:opacity-50">{t('previous')}</button><span className="text-sm">{t('page', { page })}</span><button type="button" disabled={page * 50 >= data.total} onClick={() => setPage(value => value + 1)} className="min-h-11 rounded-xl border border-line px-4 disabled:opacity-50">{t('next')}</button></div>
    </>}
  </section>
}
