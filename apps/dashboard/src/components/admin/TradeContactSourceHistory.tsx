import { useEffect, useRef, useState } from 'react'
import { isAxiosError } from 'axios'
import { useTranslation } from 'react-i18next'
import { getTradeContactSources, httpsTradeContactLink, optionalTradeContactFields, TRADE_CONTACT_SOURCE_PAGE_SIZE,
  type TradeContactSource, type TradeContactSourcePage } from '../../api/tradeContacts'
import { professionalButton } from '../shared/ProfessionalFields'

function SourceObservation({ entry }: { entry: TradeContactSource }) {
  const { t, i18n } = useTranslation('admin', { keyPrefix: 'trade_contacts_page' })
  const date = (value: string, checked = false) => new Intl.DateTimeFormat(i18n.language, checked
    ? { dateStyle: 'medium', timeZone: 'UTC' } : { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(checked ? `${value}T00:00:00Z` : value))
  const link = httpsTradeContactLink(entry.source_url)
  return <article className="min-w-0 rounded-xl border border-line bg-paper2 p-3 sm:p-4">
    <h4 className="font-bold text-ink [overflow-wrap:anywhere]">{entry.source_authority}</h4>
    <dl className="mt-3 grid min-w-0 gap-3 text-sm sm:grid-cols-2">
      <div><dt className="font-semibold">{t('fields.verification_status')}</dt><dd>{t(`statuses.${entry.verification_status}`)}</dd></div>
      <div><dt className="font-semibold">{t('fields.verified_on')}</dt><dd><time dateTime={entry.verified_on}>{date(entry.verified_on, true)}</time></dd></div>
      <div><dt className="font-semibold">{t('source_history.saved_on')}</dt><dd><time dateTime={entry.created_at}>{date(entry.created_at)}</time></dd></div>
      {entry.updated_at !== entry.created_at && <div><dt className="font-semibold">{t('source_history.updated_on')}</dt><dd><time dateTime={entry.updated_at}>{date(entry.updated_at)}</time></dd></div>}
      <div className="min-w-0 [overflow-wrap:anywhere]"><dt className="font-semibold">{t('fields.source_url')}</dt><dd>{link ? <a href={link} target="_blank" rel="noopener noreferrer" className="underline">{entry.source_url}</a> : entry.source_url}</dd></div>
      {(['name', 'category', ...optionalTradeContactFields] as const).map(field => {
        const value = entry[field]
        if (value == null || value === '') return null
        const href = field === 'website' ? httpsTradeContactLink(value) : undefined
        return <div key={field} className="min-w-0 [overflow-wrap:anywhere]"><dt className="font-semibold">{t(`fields.${field}`)}</dt><dd className="whitespace-pre-wrap">{href ? <a href={href} target="_blank" rel="noopener noreferrer" className="underline">{value}</a> : value}</dd></div>
      })}
    </dl>
    {entry.source_details && Object.keys(entry.source_details).length > 0 && <section className="mt-4 border-t border-line pt-3">
      <h5 className="text-sm font-semibold">{t('source_details')}</h5>
      <dl className="mt-2 grid min-w-0 gap-3 text-sm sm:grid-cols-2">{Object.entries(entry.source_details).map(([key, value]) => <div key={key} className="min-w-0 [overflow-wrap:anywhere]"><dt className="font-semibold">{key}</dt><dd className="whitespace-pre-wrap">{value}</dd></div>)}</dl>
    </section>}
  </article>
}

/** Fetch only the explicitly expanded source page; retiring a view immediately aborts its request. */
export function TradeContactSourceHistory({ contactId, sourceCount, onAccessLost }: {
  contactId: string; sourceCount?: number; onAccessLost: () => void
}) {
  const { t } = useTranslation('admin', { keyPrefix: 'trade_contacts_page' })
  const [openFor, setOpenFor] = useState<string | null>(null), [offset, setOffset] = useState(0), [retry, setRetry] = useState(0)
  const [result, setResult] = useState<{ key: string; page: TradeContactSourcePage } | null>(null), [issue, setIssue] = useState('')
  const request = useRef<AbortController | null>(null), generation = useRef(0), accessLost = useRef(onAccessLost)
  accessLost.current = onAccessLost
  const expanded = openFor === contactId, key = JSON.stringify([contactId, expanded, offset, retry])
  const currentKey = useRef(key); currentKey.current = key
  function retire() { generation.current++; request.current?.abort(); request.current = null; setResult(null); setIssue('') }
  useEffect(() => {
    setResult(null); setIssue('')
    if (!expanded) return
    const controller = new AbortController(), identity = ++generation.current
    request.current = controller
    const current = () => !controller.signal.aborted && generation.current === identity && currentKey.current === key
    getTradeContactSources(contactId, offset, controller.signal).then(page => {
      if (current()) setResult({ key, page })
    }).catch(cause => {
      if (!current()) return
      setResult(null)
      if (isAxiosError(cause) && [401, 403].includes(cause.response?.status ?? 0)) {
        generation.current++; controller.abort(); request.current = null; setIssue('access_lost'); accessLost.current()
      } else setIssue('error')
    })
    return () => { controller.abort(); if (request.current === controller) request.current = null }
  }, [key])
  const page = result?.key === key ? result.page : null
  const changePage = (next: number) => { retire(); setOffset(next) }
  return <details open={expanded} className="mt-4 min-w-0 border-t border-line pt-3" onToggle={event => {
    if (event.currentTarget.open === expanded) return
    retire(); setOffset(0); setOpenFor(event.currentTarget.open ? contactId : null)
  }}>
    <summary className="min-h-9 cursor-pointer text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-coral">{t('source_history.title')}{sourceCount != null && <span className="ml-2 font-normal text-ink2">({sourceCount})</span>}</summary>
    {expanded && <div className="mt-3 min-w-0 space-y-4">
      <p className="text-sm leading-relaxed text-ink2">{t('source_history.help')}</p>
      {issue ? <div role="alert" className="space-y-3 text-sm"><p>{t(`source_history.${issue}`)}</p>{issue !== 'access_lost' && <button type="button" className={professionalButton} onClick={() => { retire(); setRetry(value => value + 1) }}>{t('retry')}</button>}</div>
        : !page ? <p role="status" className="text-sm text-ink2">{t('source_history.loading')}</p>
        : <>
          {!page.items.length ? <p className="text-sm text-ink2">{t(page.total ? 'source_history.empty_page' : 'source_history.empty')}</p>
            : <><p role="status" className="text-sm text-ink2">{t('page_range', { from: page.offset + 1, to: page.offset + page.items.length, total: page.total })}</p><div className="space-y-3">{page.items.map(entry => <SourceObservation key={entry.id} entry={entry} />)}</div></>}
          {(page.total > TRADE_CONTACT_SOURCE_PAGE_SIZE || page.offset > 0) && <nav aria-label={t('source_history.pages')} className="flex flex-wrap gap-3">
            <button type="button" className={professionalButton} disabled={!page.offset} onClick={() => changePage(Math.max(0, page.offset - TRADE_CONTACT_SOURCE_PAGE_SIZE))}>{t('previous')}</button>
            <button type="button" className={professionalButton} disabled={page.offset + TRADE_CONTACT_SOURCE_PAGE_SIZE >= page.total || page.offset + TRADE_CONTACT_SOURCE_PAGE_SIZE > 1000000} onClick={() => changePage(page.offset + TRADE_CONTACT_SOURCE_PAGE_SIZE)}>{t('next')}</button>
          </nav>}
        </>}
    </div>}
  </details>
}
