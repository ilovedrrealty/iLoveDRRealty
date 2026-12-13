import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useTranslation } from 'react-i18next'
import { isAxiosError } from 'axios'
import { useSearchParams } from 'react-router-dom'
import { getTradeContactMap, type DirectoryMapSummary, type DirectoryLocationStatus } from '../../api/directoryMaps'
import {
  getTradeContact, getTradeContactOptions, httpsTradeContactLink, importTradeContacts, listTradeContacts, optionalTradeContactFields,
  readTradeContact, requiredTradeContactFields, TRADE_CONTACT_BATCH_LIMIT,
  TRADE_CONTACT_PAGE_SIZE, tradeContactFilterLimits, tradeVerificationStatuses, type TradeContact, type TradeContactEntry,
  type TradeContactFilters, type TradeContactImport, type TradeContactOptions, type TradeContactPage,
} from '../../api/tradeContacts'
import { ContactFileImport } from '../../components/admin/ContactFileImport'
import { TradeContactSourceHistory } from '../../components/admin/TradeContactSourceHistory'
import { DirectoryAreaMap } from '../../components/shared/DirectoryAreaMap'
import { ProfessionalDialog } from '../../components/shared/ProfessionalDialog'
import { ProfileShareActions } from '../../components/shared/ProfileShareActions'
import { ShareContactButton } from '../../components/shared/ShareContactDialog'
import { ContactExportActions } from '../../components/shared/ContactExportDialog'
import { CONTACT_EXPORT_SELECTION_LIMIT, toggleContactSelection } from '../../lib/contactExport'
import { exportTradeContacts, tradeExportFields } from '../../lib/directoryContactExport'
import { professionalButton, professionalInput, professionalPrimary } from '../../components/shared/ProfessionalFields'

const emptyFilters: TradeContactFilters = { q: '', category: '', subtype: '', province: '', locality: '', service_area: '', verification_status: '', contact_channel: '', map_area: '', location_status: 'all' }
const emptyPage: TradeContactPage = { items: [], total: 0 }
const panel = 'min-w-0 rounded-2xl border border-line bg-white p-4 sm:p-5'
const entryFields = optionalTradeContactFields
const inputTypes: Record<string, string> = { email: 'email', source_url: 'url', verified_on: 'date', phone: 'tel' }
const example = [{
  name: 'Example business', category: 'Plomería', province: 'Puerto Plata',
  source_authority: 'Example business website', source_url: 'https://example.org/contact',
  verified_on: '2026-11-17', verification_status: 'public_source',
}]

type ImportMessage = {
  code: 'file_size' | 'invalid_file' | 'invalid_row' | 'too_many_rows' | 'preview_failed' | 'save_failed'
  row?: number
}
type ReviewedBatch = { entries: TradeContactEntry[]; result: TradeContactImport; preserveSourceDetails?: true }

function ContactRecord({ entry, selected, onSelect, selectionDisabled = false, onAccessLost }: { entry: TradeContact; selected?: boolean; onSelect?: (checked: boolean) => void; selectionDisabled?: boolean; onAccessLost: () => void }) {
  const { t } = useTranslation('admin', { keyPrefix: 'trade_contacts_page' })
  const { t: exportT } = useTranslation('professionals', { keyPrefix: 'contact_export' })
  const location = [entry.locality, entry.province].filter(Boolean).join(', ')
  return <article className="min-w-0 rounded-xl border border-line bg-white p-4 sm:p-5">
    {onSelect && <label className="mb-3 flex items-start gap-2 text-sm font-semibold text-ink"><input type="checkbox" className="mt-1 accent-coral" checked={!!selected} disabled={selectionDisabled} onChange={event => onSelect(event.target.checked)} /><span>{exportT('select_contact', { name: entry.name })}</span></label>}
    <h2 className="text-base font-bold text-ink [overflow-wrap:anywhere]">{entry.name}</h2>
    <p className="mt-1 text-sm text-ink2 [overflow-wrap:anywhere]">
      {[entry.category, entry.subtype, location].filter(Boolean).join(' · ')}
    </p>
    {entry.address && <p className="mt-2 text-sm text-ink2 [overflow-wrap:anywhere]">{entry.address}</p>}
    {!entry.phone && !entry.email && !entry.website && <p className="mt-2 text-sm text-ink2">{exportT('missing_contact')}</p>}
    <details className="mt-3 border-t border-line pt-3">
      <summary className="min-h-9 cursor-pointer text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-coral">
        {t('details')}
      </summary>
      <dl className="grid gap-x-5 gap-y-3 pt-1 text-sm sm:grid-cols-2">
        {entryFields.map(field => {
          const value = entry[field]
          if (!value) return null
          const link = field === 'website' ? httpsTradeContactLink(value) : undefined
          return <div key={field} className="min-w-0 [overflow-wrap:anywhere]">
            <dt className="font-semibold text-ink">{t(`fields.${field}`)}</dt>
            <dd className="m-0 text-ink2">
              {link ? <a href={link} target="_blank" rel="noopener noreferrer" className="underline">{value}</a> : value}
            </dd>
          </div>
        })}
        {entry.source_count != null && <div>
          <dt className="font-semibold text-ink">{t('source_count')}</dt><dd className="m-0 text-ink2">{entry.source_count}</dd>
        </div>}
      </dl>
      <section className="mt-4 border-t border-line pt-3">
        <h3 className="text-sm font-semibold text-ink">{t('source_history.original_title')}</h3>
        <p className="mt-2 text-sm text-ink2">{t('source_history.original_help')}</p>
        <dl className="mt-3 grid gap-x-5 gap-y-3 text-sm sm:grid-cols-2">
          {(['source_authority', 'source_url', 'verified_on'] as const).map(field => {
            const value = entry[field], href = field === 'source_url' ? httpsTradeContactLink(value) : undefined
            return <div key={field} className="min-w-0 [overflow-wrap:anywhere]"><dt className="font-semibold text-ink">{t(`fields.${field}`)}</dt><dd className="m-0 text-ink2">{href ? <a href={href} target="_blank" rel="noopener noreferrer" className="underline">{value}</a> : value}</dd></div>
          })}
          <div><dt className="font-semibold text-ink">{t('fields.verification_status')}</dt><dd className="m-0 text-ink2">{t(`statuses.${entry.verification_status}`)}</dd></div>
        </dl>
      {entry.source_details && Object.keys(entry.source_details).length > 0 && <div className="mt-4 border-t border-line pt-3">
        <h3 className="text-sm font-semibold text-ink">{t('source_details')}</h3>
        <dl className="mt-2 grid gap-x-5 gap-y-3 text-sm sm:grid-cols-2">
          {Object.entries(entry.source_details).map(([key, value]) => <div key={key} className="min-w-0 [overflow-wrap:anywhere]">
            <dt className="font-semibold text-ink">{key}</dt><dd className="m-0 text-ink2">{value}</dd>
          </div>)}
        </dl>
      </div>}
      </section>
    </details>
    <TradeContactSourceHistory key={entry.id} contactId={entry.id} sourceCount={entry.source_count} onAccessLost={onAccessLost} />
    <div className="mt-4 space-y-3">
      <ShareContactButton key={entry.id} contact={{ name: entry.name, email: entry.email, phone: entry.phone }} source={{ kind: 'trade', id: entry.id }} />
      <ProfileShareActions kind="contact" identifier={entry.id} />
    </div>
  </article>
}

function ContactEntryForm({ disabled, onPreview }: { disabled: boolean; onPreview: (entry: TradeContactEntry) => void }) {
  const { t } = useTranslation('admin', { keyPrefix: 'trade_contacts_page' })
  const [invalid, setInvalid] = useState(false)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const entry = readTradeContact(Object.fromEntries(new FormData(event.currentTarget)))
    setInvalid(!entry)
    if (entry) onPreview(entry)
  }
  return <form className="space-y-4" onSubmit={submit} onChange={() => setInvalid(false)}>
    <fieldset disabled={disabled} className="grid min-w-0 gap-4 sm:grid-cols-2">
      {[...requiredTradeContactFields, ...optionalTradeContactFields].map(field => <label key={field} className="min-w-0 text-sm font-semibold text-ink">
        <span className="mb-1.5 block">{t(`fields.${field}`)}</span>
        <input name={field} className={professionalInput} type={inputTypes[field] ?? 'text'}
          required={requiredTradeContactFields.some(required => required === field)} />
      </label>)}
      <label className="min-w-0 text-sm font-semibold text-ink">
        <span className="mb-1.5 block">{t('fields.verification_status')}</span>
        <select name="verification_status" className={professionalInput} defaultValue="public_source" required>
          {tradeVerificationStatuses.map(status => <option key={status} value={status}>{t(`statuses.${status}`)}</option>)}
        </select>
      </label>
    </fieldset>
    {invalid && <p role="alert" className="text-sm text-red-800">{t('manual_invalid')}</p>}
    <button type="submit" className={professionalButton} disabled={disabled}>{t('preview')}</button>
  </form>
}

export function AdminTradeContacts() {
  const { t, i18n } = useTranslation('admin', { keyPrefix: 'trade_contacts_page' })
  const { t: exportT } = useTranslation('professionals', { keyPrefix: 'contact_export' })
  const { t: shareT } = useTranslation('contact_share')
  const { t: mapT } = useTranslation('professionals', { keyPrefix: 'directory_map' })
  const [params, setParams] = useSearchParams()
  const contactValues = params.getAll('contact')
  const contactId = contactValues.length === 1 && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(contactValues[0]) ? contactValues[0].toLowerCase() : null
  const [linkedContact, setLinkedContact] = useState<{ key: string; entry: TradeContact | null; error: boolean } | null>(null)
  const accessEpoch = useRef(0)
  const [inputs, setInputs] = useState(emptyFilters)
  const [filters, setFilters] = useState(emptyFilters)
  const [checkedIds, setCheckedIds] = useState<string[]>([])
  const [offset, setOffset] = useState(0)
  const [page, setPage] = useState(emptyPage)
  const [loading, setLoading] = useState(true)
  const [listError, setListError] = useState(false)
  const [revision, setRevision] = useState(0)
  const [editor, setEditor] = useState<'manual' | 'file' | null>(null)
  const [options, setOptions] = useState<TradeContactOptions>({ categories: [], provinces: [], localities: [], subtypes: [], service_areas: [] })
  const [map, setMap] = useState<DirectoryMapSummary | null>(null)
  const [mapLoading, setMapLoading] = useState(true), [mapError, setMapError] = useState(false), [mapLoadedKey, setMapLoadedKey] = useState('')
  const [mapRetry, setMapRetry] = useState(0), [optionsRetry, setOptionsRetry] = useState(0)
  const [optionsLoading, setOptionsLoading] = useState(true), [optionsError, setOptionsError] = useState(false)
  const [loadedKey, setLoadedKey] = useState('')
  const [authError, setAuthError] = useState(false)
  const [review, setReview] = useState<ReviewedBatch | null>(null)
  const [receipt, setReceipt] = useState<TradeContactImport | null>(null)
  const [importError, setImportError] = useState<ImportMessage | null>(null)
  const [busy, setBusy] = useState<'read' | 'preview' | 'save' | null>(null)
  const reviewHeading = useRef<HTMLHeadingElement>(null)
  const requestKey = JSON.stringify([filters, offset, revision])
  const mapRequestKey = JSON.stringify([requestKey, mapRetry])
  const detailKey = JSON.stringify([contactId, revision])
  const selectionKey = JSON.stringify(filters)

  useEffect(() => { setCheckedIds([]) }, [selectionKey, revision, authError, i18n.language])

  useEffect(() => {
    const revalidate = () => { if (document.visibilityState === 'visible') setRevision(value => value + 1) }
    window.addEventListener('focus', revalidate)
    document.addEventListener('visibilitychange', revalidate)
    return () => { window.removeEventListener('focus', revalidate); document.removeEventListener('visibilitychange', revalidate) }
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    const epoch = accessEpoch.current
    setLoading(true)
    setListError(false)
    setPage(emptyPage)
    listTradeContacts(filters, offset, controller.signal)
      .then(next => {
        if (!controller.signal.aborted && epoch === accessEpoch.current) { setPage(next); setLoadedKey(requestKey); setAuthError(false) }
      })
      .catch(cause => {
        if (controller.signal.aborted || epoch !== accessEpoch.current) return
        if (isAxiosError(cause) && [401, 403].includes(cause.response?.status ?? 0)) clearAccess()
        else { setListError(true); setPage(emptyPage); setLoadedKey(requestKey) }
      })
      .finally(() => { if (!controller.signal.aborted && epoch === accessEpoch.current) setLoading(false) })
    return () => controller.abort()
  }, [filters, offset, revision])
  useEffect(() => {
    const controller = new AbortController(), epoch = accessEpoch.current
    setMap(null); setMapError(false); setMapLoading(true)
    getTradeContactMap(filters, controller.signal)
      .then(next => { if (!controller.signal.aborted && epoch === accessEpoch.current) { setMap(next); setMapLoadedKey(mapRequestKey) } })
      .catch(cause => {
        if (controller.signal.aborted || epoch !== accessEpoch.current) return
        if (isAxiosError(cause) && [401, 403].includes(cause.response?.status ?? 0)) clearAccess()
        else { setMap(null); setMapError(true); setMapLoadedKey(mapRequestKey) }
      }).finally(() => { if (!controller.signal.aborted && epoch === accessEpoch.current) setMapLoading(false) })
    return () => controller.abort()
  }, [mapRequestKey])
  useEffect(() => {
    const controller = new AbortController(), epoch = accessEpoch.current
    setOptions({ categories: [], provinces: [], localities: [], subtypes: [], service_areas: [] }); setOptionsLoading(true); setOptionsError(false)
    getTradeContactOptions(controller.signal)
      .then(next => { if (!controller.signal.aborted && epoch === accessEpoch.current) setOptions(next) })
      .catch(cause => {
        if (controller.signal.aborted || epoch !== accessEpoch.current) return
        if (isAxiosError(cause) && [401, 403].includes(cause.response?.status ?? 0)) clearAccess()
        else setOptionsError(true)
      }).finally(() => { if (!controller.signal.aborted && epoch === accessEpoch.current) setOptionsLoading(false) })
    return () => controller.abort()
  }, [revision, optionsRetry])
  useEffect(() => {
    setLinkedContact(null)
    if (!contactId || authError) return
    const controller = new AbortController(), epoch = accessEpoch.current
    getTradeContact(contactId, controller.signal)
      .then(entry => {
        if (entry.id.toLowerCase() !== contactId) throw new Error('Contact identifier mismatch')
        if (!controller.signal.aborted && epoch === accessEpoch.current) setLinkedContact({ key: detailKey, entry, error: false })
      })
      .catch(cause => {
        if (controller.signal.aborted || epoch !== accessEpoch.current) return
        setLinkedContact({ key: detailKey, entry: null, error: true })
        if (isAxiosError(cause) && [401, 403].includes(cause.response?.status ?? 0)) {
          clearAccess()
        }
      })
    return () => controller.abort()
  }, [contactId, authError, revision])
  useEffect(() => {
    if (review) reviewHeading.current?.focus()
  }, [review])
  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setOffset(0)
    setFilters({ ...inputs, q: inputs.q.trim(), category: inputs.category.trim(), subtype: inputs.subtype?.trim(),
      province: inputs.province.trim(), locality: inputs.locality.trim(), service_area: inputs.service_area?.trim() })
  }

  function clearFilters() { setInputs(emptyFilters); setFilters(emptyFilters); setOffset(0) }
  function chooseLocation(map_area: string, location_status: DirectoryLocationStatus) {
    const next = { ...filters, map_area, location_status }
    setInputs(next); setFilters(next); setOffset(0)
  }

  function clearAccess() {
    accessEpoch.current++; setAuthError(true); setPage(emptyPage); setMap(null); setLinkedContact(null); setEditor(null)
    setReview(null); setReceipt(null); setImportError(null); setCheckedIds([])
    setOptions({ categories: [], provinces: [], localities: [], subtypes: [], service_areas: [] })
    setLoading(false); setMapLoading(false); setOptionsLoading(false)
  }

  function resetEditor(next: typeof editor) {
    if (busy) return
    setEditor(next)
    setImportError(null)
    setReview(null)
    if (next) setReceipt(null)
  }

  async function preview(entries: TradeContactEntry[]) {
    if (busy) return
    setBusy('preview')
    setImportError(null)
    setReview(null)
    try {
      const result = await importTradeContacts(entries, true)
      setReview({ entries, result })
    } catch {
      setImportError({ code: 'preview_failed' })
    } finally {
      setBusy(null)
    }
  }

  async function save() {
    if (!review || busy) return
    setBusy('save')
    setImportError(null)
    try {
      const result = await importTradeContacts(review.entries, false, review.preserveSourceDetails)
      setReceipt(result)
      setReview(null)
      setEditor(null)
      setOffset(0)
      setRevision(value => value + 1)
    } catch {
      setImportError({ code: 'save_failed' })
    } finally {
      setBusy(null)
    }
  }

  if (authError) return <div role="alert" className={`${panel} space-y-3`}><p>{t('list_error')}</p>
    <button type="button" className={professionalButton} onClick={() => setRevision(value => value + 1)}>{t('retry')}</button></div>

  const mapMatches = mapLoadedKey === mapRequestKey && map !== null && map.total === page.total
  return <div className="min-w-0 space-y-5" data-testid="trade-contact-directory">
    {contactId && <ProfessionalDialog title={shareT('linked_contact')} closeLabel={t('close')} onClose={() => { const next = new URLSearchParams(params); next.delete('contact'); setParams(next, { replace: true }) }}>
      {linkedContact?.key !== detailKey ? <p role="status">{t('loading')}</p> : linkedContact.error || !linkedContact.entry ? <p role="alert">{shareT('linked_unavailable')}</p> : <ContactRecord key={linkedContact.entry.id} entry={linkedContact.entry} onAccessLost={clearAccess} />}
    </ProfessionalDialog>}
    <div className="flex flex-wrap gap-2">
      <button type="button" className={professionalPrimary} onClick={() => resetEditor('manual')}>{t('add')}</button>
      <button type="button" className={professionalButton} onClick={() => resetEditor('file')}>{t('import')}</button>
    </div>
    {receipt && <p role="status" className="rounded-xl border border-green-200 bg-green-50 p-3 text-sm text-green-900">
      {t('saved', receipt)}
    </p>}
    <form className={`${panel} space-y-4`} onSubmit={search}>
      <label className="block min-w-0 text-sm font-semibold text-ink"><span className="mb-1.5 block">{t('filters.q')}</span><input className={professionalInput} type="search" value={inputs.q} maxLength={tradeContactFilterLimits.q} onChange={event => setInputs(previous => ({ ...previous, q: event.target.value }))} /></label>
      <details className="rounded-xl border border-line p-3"><summary className="cursor-pointer text-sm font-bold text-ink">{exportT('filter_panel')}</summary><div className="mt-4 grid items-end gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {(['category', 'subtype', 'province', 'locality', 'service_area'] as const).map(key => <label key={key} className="min-w-0 text-sm font-semibold text-ink">
        <span className="mb-1.5 block">{t(`filters.${key}`)}</span>
        <span className="relative block"><select className={`${professionalInput} appearance-none pr-10`} value={inputs[key] ?? ''} onChange={event => setInputs(previous => ({ ...previous, [key]: event.target.value }))}><option value="">{t('any_filter')}</option>
          {(options[key === 'category' ? 'categories' : key === 'province' ? 'provinces' : key === 'locality' ? 'localities' : key === 'subtype' ? 'subtypes' : 'service_areas'] ?? []).map(value => <option key={value} value={value}>{value}</option>)}
        </select><svg aria-hidden="true" viewBox="0 0 20 20" fill="none" className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2"><path d="m5 7 5 5 5-5" stroke="currentColor" strokeWidth="1.5" /></svg></span>
      </label>)}
      {(['verification_status', 'contact_channel'] as const).map(key => <label key={key} className="min-w-0 text-sm font-semibold text-ink">
        <span className="mb-1.5 block">{t(`filters.${key}`)}</span>
        <select className={`${professionalInput} min-w-0 max-w-full`} value={inputs[key]} onChange={event => {
          const value = event.target.value
          setInputs(previous => key === 'verification_status' ? { ...previous, verification_status: value as TradeContactFilters['verification_status'] }
            : { ...previous, contact_channel: value as TradeContactFilters['contact_channel'] })
        }}><option value="">{t('any_filter')}</option>
          {(key === 'verification_status' ? tradeVerificationStatuses : ['phone', 'email', 'website', 'no_contact']).map(value =>
            <option key={value} value={value}>{t(key === 'verification_status' ? `statuses.${value}` : `channels.${value}`)}</option>)}
        </select>
      </label>)}
      </div></details>
      <div className="flex flex-wrap gap-2"><button type="submit" className={professionalButton}>{t('search')}</button>
        <button type="button" className={professionalButton} onClick={clearFilters}>{t('clear_filters')}</button></div>
    </form>
    {optionsLoading ? <p role="status" className="text-xs text-dim">{t('options_loading')}</p> : optionsError ? <div data-testid="directory-options-error" role="status" className={`${panel} space-y-3`}><p>{t('options_error')}</p><button type="button" className={professionalButton} onClick={() => setOptionsRetry(value => value + 1)}>{t('retry_options')}</button></div> : null}
    {loading || loadedKey !== requestKey ? <p role="status" className="text-sm text-ink2">{t('loading')}</p> : listError ?
      <div data-testid="directory-list-error" className={`${panel} space-y-3`}><p role="alert" className="text-sm text-red-800">{t('list_error')}</p>
        <button type="button" className={professionalButton} onClick={() => setRevision(value => value + 1)}>{t('retry')}</button>
      </div> : <>
        {mapLoading || mapLoadedKey !== mapRequestKey ? <p data-testid="directory-map-loading" role="status" className="text-sm text-dim">{mapT('loading')}</p> : mapError || !mapMatches ? <div data-testid="directory-map-error" role="status" className={`${panel} space-y-3`}><p>{mapT(mapError ? 'unavailable' : 'changed')}</p><button type="button" className={professionalButton} onClick={() => mapError ? setMapRetry(value => value + 1) : setRevision(value => value + 1)}>{mapT(mapError ? 'retry' : 'refresh_directory')}</button></div> : map && <DirectoryAreaMap summary={map} selectedArea={filters.map_area ?? ''} locationStatus={filters.location_status ?? 'all'}
          onArea={key => chooseLocation(key, 'all')} onLocationStatus={status => chooseLocation('', status)} onClear={clearFilters} />}
        <p role="status" className="text-sm text-ink2">{t('results', { count: page.total })}</p>
        <ContactExportActions selectedIds={checkedIds} visibleIds={page.items.map(entry => entry.id)} onSelection={setCheckedIds} total={page.total}
          columns={tradeExportFields.map(key => ({ key, label: exportT(`fields.${key}`) }))} contextKey={JSON.stringify([selectionKey, revision, i18n.language])} filename="trade-contacts"
          load={request => exportTradeContacts(request, filters)}
          onAccessLost={clearAccess} />
        {!page.items.length && <p className={`${panel} text-sm text-ink2`}>{t('empty')}</p>}
        <div className="grid min-w-0 gap-3 lg:grid-cols-2">
          {page.items.map(entry => <ContactRecord key={entry.id} entry={entry} onAccessLost={clearAccess} selected={checkedIds.includes(entry.id)} selectionDisabled={!checkedIds.includes(entry.id) && checkedIds.length >= CONTACT_EXPORT_SELECTION_LIMIT} onSelect={checked => setCheckedIds(ids => toggleContactSelection(ids, entry.id, checked))} />)}
        </div>
        {page.total > TRADE_CONTACT_PAGE_SIZE && <nav aria-label={t('pages')} className="flex flex-wrap items-center gap-3">
          <button type="button" className={professionalButton} disabled={offset === 0}
            onClick={() => setOffset(value => Math.max(0, value - TRADE_CONTACT_PAGE_SIZE))}>{t('previous')}</button>
          <span className="text-sm text-ink2">{t('page_range', { from: offset + 1, to: Math.min(offset + TRADE_CONTACT_PAGE_SIZE, page.total), total: page.total })}</span>
          <button type="button" className={professionalButton} disabled={offset + TRADE_CONTACT_PAGE_SIZE >= page.total}
            onClick={() => setOffset(value => value + TRADE_CONTACT_PAGE_SIZE)}>{t('next')}</button>
        </nav>}
      </>}
    {editor && <ProfessionalDialog title={t(editor === 'manual' ? 'add' : 'import')} closeLabel={t('close')} onClose={() => resetEditor(null)}>
      <div className="min-w-0 space-y-4">
        {editor === 'manual' ? <div hidden={!!review}><ContactEntryForm disabled={!!busy || !!review} onPreview={entry => void preview([entry])} /></div> :
          <div hidden={!!review} className="space-y-4">
            <ContactFileImport disabled={!!busy || !!review} onBusy={value => setBusy(value ? 'read' : null)}
              onJSONPreview={entries => void preview(entries)} onReviewed={(entries, result, preserveSourceDetails) => setReview({ entries, result, preserveSourceDetails })} />
            <details className="rounded-xl border border-line bg-white p-3 text-sm">
              <summary className="cursor-pointer font-semibold text-ink">{t('json_example')}</summary>
              <pre className="max-w-full overflow-x-auto whitespace-pre-wrap [overflow-wrap:anywhere]">{JSON.stringify(example, null, 2)}</pre>
              <p className="text-xs text-ink2 [overflow-wrap:anywhere]">{t('json_optional')} {optionalTradeContactFields.join(', ')}, source_details</p>
            </details>
          </div>}
        {busy && <p role="status" className="text-sm text-ink2">{t(busy === 'read' ? 'reading' : busy === 'preview' ? 'previewing' : 'saving')}</p>}
        {importError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-900">
          {t(`errors.${importError.code}`, { row: importError.row, limit: TRADE_CONTACT_BATCH_LIMIT })}
        </p>}
        {review && <section className={`${panel} space-y-4`} aria-label={t('preview')}>
          <h3 ref={reviewHeading} tabIndex={-1} className="font-bold text-ink">{t('preview')}</h3>
          {review.entries.length === 1 && <p className="font-semibold text-ink [overflow-wrap:anywhere]">{review.entries[0].name}</p>}
          <p role="status" className="text-sm text-ink2">{t('planned', review.result)}</p>
          <p className="text-sm text-ink2">{t('review_note')}</p>
          <details className="min-w-0 rounded-xl border border-line p-3"><summary className="cursor-pointer font-semibold text-ink">{t('review_contacts', { count: review.entries.length })}</summary>
            <ul className="mt-3 space-y-3 text-sm">{review.entries.map((entry, index) => <li key={index} className="min-w-0 break-words border-t border-line pt-2">
              <p className="font-semibold">{entry.name}</p><p>{[entry.category, entry.locality, entry.province].filter(Boolean).join(' · ')}</p>
              <p>{[entry.phone, entry.email, entry.website].filter(Boolean).join(' · ')}</p><p className="text-xs text-dim">{t(`statuses.${entry.verification_status}`)} · {entry.source_authority}</p>
            </li>)}</ul>
          </details>
          <div className="flex flex-wrap gap-2">
            <button type="button" className={professionalPrimary} disabled={!!busy}
              onClick={() => void save()}>{t(editor === 'manual' ? 'save' : 'confirm_import')}</button>
            <button type="button" className={professionalButton} disabled={!!busy}
              onClick={() => { setReview(null); setImportError(null) }}>{t('back')}</button>
          </div>
        </section>}
      </div>
    </ProfessionalDialog>}
  </div>
}
