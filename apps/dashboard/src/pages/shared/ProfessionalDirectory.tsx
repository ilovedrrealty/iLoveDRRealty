import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { isAxiosError } from 'axios'
import { useTranslation } from 'react-i18next'
import { emptyProfessionalOptions, professionalLabel, type ProfessionalOptions, type ProfessionalPage, type PublicProfessional } from '../../../../../packages/professionals/src'
import { getProfessional, getProfessionalOptions, getProfessionals } from '../../api/professionals'
import { getProfessionalMap, type DirectoryMapSummary, type DirectoryLocationStatus } from '../../api/directoryMaps'
import { DirectoryAreaMap } from '../../components/shared/DirectoryAreaMap'
import { ProfessionalDialog } from '../../components/shared/ProfessionalDialog'
import { ProfessionalPreview } from '../../components/shared/ProfessionalPreview'
import { ProfessionalIdentity } from '../../components/shared/ProfessionalIdentity'
import { ProfileShareActions } from '../../components/shared/ProfileShareActions'
import { ShareContactButton } from '../../components/shared/ShareContactDialog'
import { ContactExportActions } from '../../components/shared/ContactExportDialog'
import { CONTACT_EXPORT_SELECTION_LIMIT, toggleContactSelection } from '../../lib/contactExport'
import { exportProfessionals, professionalExportFields } from '../../lib/directoryContactExport'
import { ProfessionalFilterChoices, professionalButton, professionalInput, professionalPrimary } from '../../components/shared/ProfessionalFields'
import { ProfessionalFacetSummary } from '../../components/shared/ProfessionalFacets'
import { landingBaseUrl } from '../../lib/siteUrls'
import { dashboardLoginHint } from '../../../../../packages/dashboard-links'
import { getMe } from '../../api/auth'
import { professionalContactChannels, professionalContactQuery, type ProfessionalContactChannel } from '../../api/professionalContactFilters'

const LIMIT = 24
const LANDING_URL = landingBaseUrl(import.meta.env.VITE_LANDING_URL)
const emptyPage: ProfessionalPage<PublicProfessional> = { items: [], total: 0, limit: LIMIT, offset: 0 }

export default function ProfessionalDirectory() {
  const { t, i18n } = useTranslation('professionals')
  const { t: networkT } = useTranslation('property_network')
  const { t: exportT } = useTranslation('professionals', { keyPrefix: 'contact_export' })
  const [params, setParams] = useSearchParams()
  const paramsString = params.toString()
  const filters = useMemo(() => {
    const parsed = new URLSearchParams(paramsString)
    const rawOffset = Number(parsed.get('offset') ?? 0)
    const location = parsed.get('location_status')
    const contact = professionalContactQuery(parsed.getAll('contact_channel'))
    return { q: (parsed.get('q') ?? '').slice(0, 100), language: (parsed.get('language') ?? '').slice(0, 40), category: [...new Set(parsed.getAll('category'))], area: [...new Set(parsed.getAll('area'))],
      provider_kind: [...new Set(parsed.getAll('provider_kind'))], property_class: [...new Set(parsed.getAll('property_class'))], work_scope: [...new Set(parsed.getAll('work_scope'))],
      contact_channel: contact.value, invalid_contact_channel: contact.invalid,
      map_area: (parsed.get('map_area') ?? '').slice(0, 100), location_status: (location === 'mapped' || location === 'unmapped' ? location : 'all') as DirectoryLocationStatus,
      offset: Number.isFinite(rawOffset) && rawOffset >= 0 ? Math.min(9984, Math.floor(rawOffset / LIMIT) * LIMIT) : 0 }
  }, [paramsString])
  const filterKey = JSON.stringify(filters)
  const selectionKey = JSON.stringify({ ...filters, offset: 0 })
  const [checkedIds, setCheckedIds] = useState<string[]>([])
  const selectedId = params.get('profile') ?? ''
  const [query, setQuery] = useState(filters.q)
  const [categories, setCategories] = useState(filters.category)
  const [areas, setAreas] = useState(filters.area)
  const [language, setLanguage] = useState(filters.language)
  const [providerKinds, setProviderKinds] = useState(filters.provider_kind)
  const [propertyClasses, setPropertyClasses] = useState(filters.property_class)
  const [workScopes, setWorkScopes] = useState(filters.work_scope)
  const [contactChannel, setContactChannel] = useState<ProfessionalContactChannel>(filters.contact_channel)
  const [options, setOptions] = useState<ProfessionalOptions>(emptyProfessionalOptions)
  const [page, setPage] = useState(emptyPage)
  const [map, setMap] = useState<DirectoryMapSummary | null>(null)
  const [mapLoading, setMapLoading] = useState(true), [mapError, setMapError] = useState(false), [mapLoadedKey, setMapLoadedKey] = useState('')
  const [mapRetry, setMapRetry] = useState(0), [optionsRetry, setOptionsRetry] = useState(0)
  const [optionsLoading, setOptionsLoading] = useState(true), [optionsError, setOptionsError] = useState(false)
  const [isAdmin, setIsAdmin] = useState(false)
  const [loadedKey, setLoadedKey] = useState('')
  const accessEpoch = useRef(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(false)
  const [authError, setAuthError] = useState(false)
  const [refresh, setRefresh] = useState(0)
  const [detail, setDetail] = useState<PublicProfessional | null>(null)
  const [detailLoading, setDetailLoading] = useState(false)
  const [detailError, setDetailError] = useState(false)
  const mapRequestKey = JSON.stringify([filterKey, refresh, mapRetry])
  const hasFilters = !!(filters.q || filters.language || filters.category.length || filters.area.length || filters.provider_kind.length
    || filters.property_class.length || filters.work_scope.length || filters.contact_channel || filters.invalid_contact_channel || filters.map_area || filters.location_status !== 'all')
  function clearAccess() {
    accessEpoch.current++; setAuthError(true); setPage(emptyPage); setMap(null); setDetail(null); setOptions(emptyProfessionalOptions)
    setCheckedIds([]); setIsAdmin(false); setLoading(false); setMapLoading(false); setOptionsLoading(false)
  }

  useEffect(() => { setCheckedIds([]) }, [selectionKey, refresh, authError, i18n.language])

  useEffect(() => {
    const revalidate = () => { if (document.visibilityState === 'visible') setRefresh(value => value + 1) }
    window.addEventListener('focus', revalidate)
    document.addEventListener('visibilitychange', revalidate)
    return () => { window.removeEventListener('focus', revalidate); document.removeEventListener('visibilitychange', revalidate) }
  }, [])
  useEffect(() => {
    const requested = JSON.parse(filterKey) as typeof filters
    setQuery(requested.q); setCategories(requested.category); setAreas(requested.area); setLanguage(requested.language)
    setProviderKinds(requested.provider_kind); setPropertyClasses(requested.property_class); setWorkScopes(requested.work_scope)
    setContactChannel(requested.contact_channel)
  }, [filterKey])
  useEffect(() => {
    const controller = new AbortController()
    const epoch = accessEpoch.current
    const { invalid_contact_channel, ...requested } = JSON.parse(filterKey) as typeof filters
    setLoading(true); setError(false); setPage(emptyPage)
    if (invalid_contact_channel) { setError(true); setDetail(null); setLoadedKey(filterKey); setLoading(false); return () => controller.abort() }
    getProfessionals({ ...requested,
      map_area: requested.map_area || undefined, location_status: requested.location_status === 'all' ? undefined : requested.location_status,
      language: requested.language || undefined, limit: LIMIT }, controller.signal)
      .then(next => {
        if (!controller.signal.aborted && epoch === accessEpoch.current) {
          setPage(next); setLoadedKey(filterKey); setAuthError(false)
        }
      })
      .catch(cause => {
        if (controller.signal.aborted || epoch !== accessEpoch.current) return
        if (isAxiosError(cause) && [401, 403].includes(cause.response?.status ?? 0)) clearAccess()
        else { setError(true); setPage(emptyPage); setDetail(null); setLoadedKey(filterKey) }
      })
      .finally(() => { if (!controller.signal.aborted && epoch === accessEpoch.current) setLoading(false) })
    return () => controller.abort()
  }, [filterKey, refresh])
  useEffect(() => {
    const controller = new AbortController(), epoch = accessEpoch.current
    const { invalid_contact_channel, ...requested } = JSON.parse(filterKey) as typeof filters
    setMap(null); setMapError(false); setMapLoading(true)
    if (invalid_contact_channel) { setMapError(true); setMapLoadedKey(mapRequestKey); setMapLoading(false); return () => controller.abort() }
    getProfessionalMap(requested, controller.signal)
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
    setOptions(emptyProfessionalOptions); setOptionsLoading(true); setOptionsError(false)
    getProfessionalOptions(controller.signal)
      .then(next => { if (!controller.signal.aborted && epoch === accessEpoch.current) setOptions(next) })
      .catch(cause => {
        if (controller.signal.aborted || epoch !== accessEpoch.current) return
        if (isAxiosError(cause) && [401, 403].includes(cause.response?.status ?? 0)) clearAccess()
        else setOptionsError(true)
      }).finally(() => { if (!controller.signal.aborted && epoch === accessEpoch.current) setOptionsLoading(false) })
    return () => controller.abort()
  }, [refresh, optionsRetry])
  useEffect(() => {
    let active = true; const epoch = accessEpoch.current
    setIsAdmin(false)
    getMe().then(user => { if (active && epoch === accessEpoch.current) setIsAdmin(user.role === 'admin') })
      .catch(cause => { if (active && epoch === accessEpoch.current && isAxiosError(cause) && [401, 403].includes(cause.response?.status ?? 0)) clearAccess() })
    return () => { active = false }
  }, [refresh])
  useEffect(() => {
    setDetail(null); setDetailError(false)
    if (!selectedId || authError) return
    const controller = new AbortController()
    const epoch = accessEpoch.current
    setDetailLoading(true)
    getProfessional(selectedId, controller.signal)
      .then(next => { if (!controller.signal.aborted && epoch === accessEpoch.current) setDetail(next) })
      .catch(cause => { if (!controller.signal.aborted && epoch === accessEpoch.current) { setDetailError(true); if (isAxiosError(cause) && [401, 403].includes(cause.response?.status ?? 0)) clearAccess() } })
      .finally(() => { if (!controller.signal.aborted) setDetailLoading(false) })
    return () => controller.abort()
  }, [selectedId, authError, filterKey, refresh])
  function apply(clear = false) {
    const next = new URLSearchParams(paramsString)
    for (const key of ['q', 'category', 'area', 'language', 'provider_kind', 'property_class', 'work_scope', 'contact_channel', 'offset', 'profile']) next.delete(key)
    if (clear) { next.delete('map_area'); next.delete('location_status') }
    if (!clear) { if (query.trim()) next.set('q', query.trim()); if (language) next.set('language', language); categories.forEach(id => next.append('category', id)); areas.forEach(id => next.append('area', id)) }
    if (!clear) { providerKinds.forEach(id => next.append('provider_kind', id)); propertyClasses.forEach(id => next.append('property_class', id)); workScopes.forEach(id => next.append('work_scope', id)) }
    if (!clear && contactChannel) next.set('contact_channel', contactChannel)
    setParams(next, { replace: true })
  }
  function select(id?: string) { const next = new URLSearchParams(paramsString); id ? next.set('profile', id) : next.delete('profile'); setParams(next, { replace: true }) }
  function paginate(offset: number) { const next = new URLSearchParams(paramsString); next.delete('profile'); offset ? next.set('offset', String(offset)) : next.delete('offset'); setParams(next, { replace: true }) }
  function chooseLocation(mapArea: string, status: DirectoryLocationStatus) {
    const next = new URLSearchParams(paramsString)
    for (const key of ['map_area', 'location_status', 'offset', 'profile']) next.delete(key)
    if (mapArea) next.set('map_area', mapArea)
    if (status !== 'all') next.set('location_status', status)
    setDetail(null); setParams(next, { replace: true })
  }
  const mapMatches = mapLoadedKey === mapRequestKey && map !== null && map.total === page.total
  return <div className="min-w-0 space-y-6" data-testid="professional-directory">
    <header className="rounded-2xl bg-ink p-5 sm:p-7 text-white"><h1 className="text-2xl font-bold">{t('directory_search.title')}</h1><p className="mt-3 max-w-3xl text-sm text-white/75 leading-relaxed">{t('directory_search.intro')}</p>
      <div className="mt-4 flex flex-wrap gap-4"><a href="/professional-profile" className="text-sm font-bold text-gold underline">{t('directory_search.join')}</a>
        <a href="/property-network?tab=groups" className="text-sm font-bold text-gold underline">{networkT('groups.title')}</a></div>
    </header>
    <form onSubmit={event => { event.preventDefault(); apply() }} className="rounded-2xl border border-line bg-white p-4 sm:p-6 space-y-4">
      <label className="block text-sm font-bold text-ink"><span className="block mb-2">{t('directory_search.search')}</span><input maxLength={100} value={query} onChange={event => setQuery(event.target.value)} placeholder={t('directory_search.search_placeholder')} className={professionalInput} /></label>
      <details className="rounded-xl border border-line p-3"><summary className="cursor-pointer text-sm font-bold text-ink">{exportT('filter_panel')}</summary><div className="mt-4 space-y-4">
      <div className="grid sm:grid-cols-2 gap-3 items-start"><ProfessionalFilterChoices title={t('categories')} options={options.categories} values={categories} change={setCategories} max={8} /><ProfessionalFilterChoices title={t('areas')} options={options.areas} values={areas} change={setAreas} max={20} /></div>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 items-start">
        <ProfessionalFilterChoices title={t('facets.provider_kinds')} options={options.provider_kinds ?? []} values={providerKinds} change={setProviderKinds} max={10} />
        <ProfessionalFilterChoices title={t('facets.property_classes')} options={options.property_classes ?? []} values={propertyClasses} change={setPropertyClasses} max={10} />
        <ProfessionalFilterChoices title={t('facets.work_scopes')} options={options.work_scopes ?? []} values={workScopes} change={setWorkScopes} max={12} />
      </div>
      <p className="text-xs text-dim">{t('facets.filter_help')}</p>
      <label className="block text-sm font-semibold text-ink"><span className="mb-2 block">{t('languages')}</span><select className={professionalInput} value={language} onChange={event => setLanguage(event.target.value)}><option value="">{t('directory_language_any')}</option>{options.languages.map(option => <option key={option.id} value={option.id}>{professionalLabel(option.label, i18n.language)}</option>)}</select></label>
      <label className="block text-sm font-semibold text-ink"><span className="mb-2 block">{t('contact_channel.label')}</span><select className={professionalInput} value={contactChannel} onChange={event => setContactChannel(event.target.value as ProfessionalContactChannel)}><option value="">{t('contact_channel.any')}</option>{professionalContactChannels.map(channel => <option key={channel} value={channel}>{t(`contact_channel.${channel}`)}</option>)}</select></label>
      <p className="text-xs text-dim">{t('directory_search.filter_help')}</p>
      </div></details>
      <div className="flex flex-wrap gap-3"><button type="submit" className={professionalPrimary}>{t('directory_search.apply')}</button><button type="button" className={professionalButton} onClick={() => { setQuery(''); setCategories([]); setAreas([]); setLanguage(''); setProviderKinds([]); setPropertyClasses([]); setWorkScopes([]); setContactChannel(''); apply(true) }}>{t('directory_search.clear')}</button></div>
    </form>
    {!authError && optionsLoading ? <p role="status" className="text-xs text-dim">{t('directory_search.options_loading')}</p> : !authError && optionsError ? <div data-testid="directory-options-error" role="status" className="rounded-xl border border-line bg-white p-4 space-y-3"><p>{t('directory_search.options_error')}</p><button className={professionalButton} onClick={() => setOptionsRetry(value => value + 1)}>{t('directory_search.retry_options')}</button></div> : null}
    {authError ? <div role="alert" className="rounded-xl border border-line bg-white p-5 space-y-3"><p>{t('directory_search.auth_error')}</p><a className={professionalPrimary} href={`${LANDING_URL.replace(/\/$/, '')}/login/${dashboardLoginHint('professional-directory', params) ?? '?directory=professionals'}`}>{t('directory_search.login')}</a></div> : loading || loadedKey !== filterKey ? <p role="status" className="text-sm text-ink2">{t('directory_search.loading')}</p> : error ? <div data-testid="directory-list-error" role="alert" className="rounded-xl border border-line p-5 space-y-3"><p>{t('directory_search.error')}</p><button className={professionalButton} onClick={() => setRefresh(value => value + 1)}>{t('retry')}</button></div> : <>
      {mapLoading || mapLoadedKey !== mapRequestKey ? <p data-testid="directory-map-loading" role="status" className="text-sm text-dim">{t('directory_map.loading')}</p> : mapError || !mapMatches ? <div data-testid="directory-map-error" role="status" className="rounded-xl border border-line bg-white p-4 space-y-3"><p>{t(mapError ? 'directory_map.unavailable' : 'directory_map.changed')}</p><button className={professionalButton} onClick={() => mapError ? setMapRetry(value => value + 1) : setRefresh(value => value + 1)}>{t(mapError ? 'directory_map.retry' : 'directory_map.refresh_directory')}</button></div> : map && <DirectoryAreaMap summary={map} selectedArea={filters.map_area} locationStatus={filters.location_status}
        onArea={key => chooseLocation(key, 'all')} onLocationStatus={status => chooseLocation('', status)} onClear={() => apply(true)} />}
      <p role="status" className="text-sm text-dim">{t('directory_search.results', { count: page.total })}</p>
      <ContactExportActions selectedIds={checkedIds} visibleIds={page.items.map(profile => profile.id)} onSelection={setCheckedIds}
        total={page.total} columns={professionalExportFields.map(key => ({ key, label: exportT(`fields.${key}`) }))}
        contextKey={JSON.stringify([selectionKey, refresh, i18n.language])} filename="professionals"
        load={request => {
          if (filters.invalid_contact_channel) return Promise.reject(new Error('Unsupported professional contact filter'))
          const { invalid_contact_channel: _invalid, ...applied } = filters
          return exportProfessionals(request, { ...applied, language: filters.language || undefined, map_area: filters.map_area || undefined, location_status: filters.location_status === 'all' ? undefined : filters.location_status, limit: LIMIT }, options, i18n.language)
        }}
        onAccessLost={clearAccess} />
      {!page.items.length && <div data-testid="directory-empty" className="rounded-2xl border border-line bg-white p-6 space-y-3"><h2 className="font-bold text-lg text-ink">{t(page.total > 0 ? 'directory_search.empty_page' : hasFilters ? 'directory_search.empty' : 'directory_search.empty_unfiltered')}</h2><p className="text-sm text-ink2">{t(hasFilters || page.total > 0 ? 'directory_search.empty_help' : 'directory_search.empty_unfiltered_help')}</p>
        {hasFilters || filters.offset > 0 ? <button type="button" className={professionalButton} onClick={() => apply(true)}>{t('directory_search.clear')}</button> : null}
        {isAdmin ? <div className="space-y-3 border-t border-line pt-3"><p className="text-sm text-ink2">{t('directory_search.admin_empty_help')}</p><div className="flex flex-wrap gap-3"><a className={professionalButton} href="/trade-contacts?workspace=admin">{t('directory_search.admin_contacts')}</a><a className={professionalButton} href="/professionals?workspace=admin">{t('directory_search.admin_review')}</a></div></div> : null}
      </div>}
      <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5">{page.items.map(profile => <article key={profile.id} data-testid="professional-directory-card" className="min-w-0 rounded-2xl border border-line bg-white p-3 flex flex-col gap-4">
        <label className="flex items-start gap-2 text-sm font-semibold text-ink"><input type="checkbox" className="mt-1 accent-coral" checked={checkedIds.includes(profile.id)} disabled={!checkedIds.includes(profile.id) && checkedIds.length >= CONTACT_EXPORT_SELECTION_LIMIT} onChange={event => setCheckedIds(ids => toggleContactSelection(ids, profile.id, event.target.checked))} /><span>{exportT('select_contact', { name: profile.business_name || profile.contact_name })}</span></label>
        <ProfessionalIdentity profile={profile} options={options} compact heading="h2" />
        <ProfessionalFacetSummary profile={profile} options={options} />
        <p className="line-clamp-3 whitespace-pre-line text-sm leading-relaxed text-ink2 break-words">{professionalLabel(profile.descriptions, i18n.language)}</p>
        <button type="button" className={`${professionalButton} mt-auto self-start`} onClick={() => select(profile.id)} aria-label={`${t('directory_search.view')}: ${profile.business_name || profile.contact_name}`}>{t('directory_search.view')}</button>
      </article>)}</div>
      {page.total > LIMIT && <nav aria-label={t('directory_search.browse')} className="flex flex-wrap items-center gap-3"><button className={professionalButton} disabled={!filters.offset} onClick={() => paginate(Math.max(0, filters.offset - LIMIT))}>{t('directory_search.previous')}</button><span className="text-xs text-dim">{t('directory_search.page', { page: Math.floor(filters.offset / LIMIT) + 1, pages: Math.max(1, Math.ceil(page.total / LIMIT)) })}</span><button className={professionalButton} disabled={filters.offset + LIMIT >= page.total || filters.offset + LIMIT > 9984} onClick={() => paginate(filters.offset + LIMIT)}>{t('directory_search.next')}</button></nav>}
    </>}
    <p className="text-xs leading-relaxed text-dim">{t('directory_search.review_note')}</p>
    {selectedId && !authError && !loading && !error && loadedKey === filterKey && <ProfessionalDialog title={detail?.business_name || detail?.contact_name || t('directory_search.title')} closeLabel={t('directory_search.close')} onClose={() => select()}>
      {detailError ? <p role="alert">{t('directory_search.unavailable')}</p> : detailLoading || !detail || detail.id !== selectedId ? <p role="status">{t('directory_search.loading')}</p> : <ProfessionalPreview key={detail.id} profile={detail} options={options} actions={<>
        <ShareContactButton contact={{ name: detail.business_name || detail.contact_name, email: detail.public_email, phone: detail.public_phone }} />
        <ProfileShareActions kind="professional" identifier={detail.id} /></>} />}
    </ProfessionalDialog>}
  </div>
}
