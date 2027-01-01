import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react'
import { Briefcase, Camera, ChevronRight, Edit3, LayoutGrid, MessageSquare, Shield, User, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { ProfessionalOptions } from '../../../../../packages/professionals/src'
import { createProfilePost, getMyNetworkProfile, getNetworkProfile, getNetworkProfiles, getProfilePosts, moderatePost, setNetworkBlock, type NetworkPage, type NetworkProfile } from '../../api/propertyNetwork'
import { useNetworkRead } from '../../hooks/useNetworkRead'
import { ProfileShareActions } from '../shared/ProfileShareActions'
import { SaleCatalogLink } from '../shared/SaleCatalogLink'
import { ProfileCustomization } from './ProfileCustomization'
import { ProfileVisuals } from './ProfileVisuals'
import { ProfileWork } from './ProfileWork'
import { ProfileAuthor } from './ProfileAuthor'
import { NETWORK_BUTTON, NETWORK_FIELD, NETWORK_PRIMARY, NetworkComments, NetworkComposer, NetworkDate, NetworkFreshness, NetworkPagination, NetworkPanel, PrivatePhotos, networkError, allowNetworkNavigation } from './NetworkShared'

export function MemberDirectory({ onOpen }: { onOpen: (code: number) => void }) {
  const { t } = useTranslation('property_network')
  const [query, setQuery] = useState(''), [search, setSearch] = useState(''), [page, setPage] = useState(1), [refresh, setRefresh] = useState(0)
  const [data, setData] = useState<NetworkPage<NetworkProfile> | null>(null), [error, setError] = useState('')
  useEffect(() => { const controller = new AbortController(); setData(null); setError(''); getNetworkProfiles({ q: search, page }, controller.signal).then(value => { if (!controller.signal.aborted) setData(value) }).catch(cause => { if (!controller.signal.aborted) setError(networkError(cause)) }); return () => controller.abort() }, [search, page, refresh])
  return <div className="space-y-5"><form className="flex flex-wrap items-end gap-3" onSubmit={event => { event.preventDefault(); setSearch(query.trim()); setPage(1); setRefresh(value => value+1) }}><label className="min-w-0 flex-1 text-sm font-semibold text-ink">{t('search_members')}<input className={NETWORK_FIELD} value={query} maxLength={100} onChange={event => setQuery(event.target.value)} /></label><button className={NETWORK_BUTTON} type="submit">{t('search')}</button></form><p className="text-xs text-dim">{t('members_directory_note')}</p>
    {error ? <p role="alert" className="text-sm text-red-800">{t(error)}</p> : !data ? <p role="status">{t('loading')}</p> : <>
      <div className="grid min-w-0 gap-5 md:grid-cols-2">{data.items.map(profile => <article key={profile.user_code} className="min-w-0 overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
        <div aria-hidden="true" className="h-14 bg-gradient-to-r from-ink to-sea" />
        <div className="p-5"><h2 className="break-words text-xl font-bold text-ink [overflow-wrap:anywhere]"><ProfileAuthor author={profile} /></h2>
          {profile.status_text ? <p className="mt-3 whitespace-pre-wrap break-words text-sm font-semibold text-sea [overflow-wrap:anywhere]">{profile.status_text}</p> : null}
          <p className="mt-3 line-clamp-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink2 [overflow-wrap:anywhere]">{profile.bio || t('social_profile.about_empty')}</p>
          <button type="button" className={NETWORK_PRIMARY + ' mt-5 w-full'} onClick={() => onOpen(profile.user_code)}>{t('open_member')}</button>
          <div className="mt-3"><ProfileShareActions kind="member" identifier={profile.user_code} /></div>
        </div>
      </article>)}</div>
      {!data.items.length ? <p className="rounded-2xl border border-line bg-white p-5 text-sm text-dim">{t('members_empty')}</p> : null}
      <NetworkPagination page={page} total={data.total} busy={false} onChange={setPage} />
    </>}
  </div>
}

export function MemberProfile({ code, own = false, onBack, browseSales = false, categories = [] }: { code?: number; own?: boolean; onBack?: () => void; browseSales?: boolean; categories?: ProfessionalOptions['categories'] }) {
  const { t } = useTranslation('property_network')
  const [manualReload, setManualReload] = useState(0)
  const [accessLost, setAccessLost] = useState(false)
  const [tab, setTab] = useState<'overview' | 'activity' | 'projects' | 'photos' | 'about'>('overview')
  const [editing, setEditing] = useState(false)
  const tabId = useId(), editHeading = useRef<HTMLHeadingElement>(null)
  const tabButtons = useRef<Partial<Record<typeof tab, HTMLButtonElement | null>>>({})
  const read = useNetworkRead(`profile:${own ? 'me' : code}:${manualReload}`, signal => own ? getMyNetworkProfile(signal) : getNetworkProfile(code!, signal))
  const profile = accessLost ? null : read.data, error = accessLost ? 'error_access' : read.error ? networkError(read.error) : ''
  const isOwn = own || profile?.can_edit === true
  const tabs = [
    { key: 'overview', Icon: LayoutGrid }, { key: 'activity', Icon: MessageSquare },
    { key: 'projects', Icon: Briefcase }, { key: 'photos', Icon: Camera }, { key: 'about', Icon: User },
  ] as const
  function selectTab(next: typeof tab) {
    if (next === tab) return true
    if (!allowNetworkNavigation()) return false
    setTab(next); return true
  }
  function tabKey(event: KeyboardEvent<HTMLButtonElement>, current: typeof tab) {
    const index = tabs.findIndex(value => value.key === current)
    const next = event.key === 'ArrowRight' ? tabs[(index + 1) % tabs.length]?.key
      : event.key === 'ArrowLeft' ? tabs[(index + tabs.length - 1) % tabs.length]?.key
        : event.key === 'Home' ? tabs[0].key : event.key === 'End' ? tabs[tabs.length - 1].key : null
    if (!next) return
    event.preventDefault()
    if (selectTab(next)) tabButtons.current[next]?.focus()
  }
  function toggleEditing() {
    if (!editing || allowNetworkNavigation()) setEditing(value => !value)
  }
  useEffect(() => { if (editing) editHeading.current?.focus() }, [editing])
  const wallTab = tab === 'overview' || tab === 'activity' || tab === 'photos'
  return <div className="min-w-0 space-y-5" data-testid="network-social-profile">
    <div className="flex flex-wrap items-center justify-between gap-3">
      {onBack ? <button type="button" className={NETWORK_BUTTON} onClick={onBack}>{t('back_members')}</button> : <p className="text-sm font-semibold text-ink2">{t('social_profile.your_space')}</p>}
      <button type="button" className={NETWORK_BUTTON} onClick={() => { if (allowNetworkNavigation()) { setAccessLost(false); setManualReload(value => value+1) } }}>{t('reload')}</button>
    </div>
    <NetworkFreshness read={read} />
    {error ? <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-800">{t(error)}</p> : null}
    {!profile ? !error ? <p role="status" className="rounded-2xl border border-line bg-white p-6">{t('loading')}</p> : null : <>
      <ProfileVisuals profile={{ ...profile, avatar_media_id: profile.avatar_media_id ?? null, cover_media_id: profile.cover_media_id ?? null }} own={isOwn} code={profile.user_code} onAccessLost={() => setAccessLost(true)}
        actions={<>{profile.can_edit ? <button type="button" className={NETWORK_PRIMARY + ' inline-flex items-center gap-2'} aria-expanded={editing} aria-controls={tabId + '-editor'} onClick={toggleEditing}><Edit3 size={16} aria-hidden="true" />{t(editing ? 'social_profile.close_editor' : 'social_profile.edit')}</button> : null}<ProfileShareActions kind="member" identifier={profile.user_code} /></>} />
      {editing && profile.can_edit ? <section id={tabId + '-editor'} className="space-y-3" aria-labelledby={tabId + '-edit-heading'}>
        <h2 id={tabId + '-edit-heading'} ref={editHeading} tabIndex={-1} className="text-lg font-bold text-ink outline-none">{t('edit_network_profile')}</h2>
        <ProfileCustomization key={`editor:${profile.user_code}`} profile={profile} fresh={!read.stale && !read.checking && !read.error} onSaved={read.refresh} onAccessLost={() => setAccessLost(true)} />
      </section> : null}
      <div className="rounded-2xl border border-line bg-white px-2 shadow-sm sm:px-4">
        <div role="tablist" aria-label={t('social_profile.tabs_label')} className="flex min-w-0 gap-1 overflow-x-auto">
          {tabs.map(({ key, Icon }) => <button key={key} ref={element => { tabButtons.current[key] = element }} type="button" role="tab" id={tabId + '-' + key}
            aria-controls={tabId + '-panel'} aria-selected={tab === key} tabIndex={tab === key ? 0 : -1} onClick={() => selectTab(key)} onKeyDown={event => tabKey(event, key)}
            className={'relative inline-flex min-h-14 shrink-0 items-center gap-2 border-b-[3px] px-3 py-3 text-sm font-semibold transition-colors sm:px-4 ' + (tab === key ? 'border-sea text-sea' : 'border-transparent text-ink2 hover:bg-paper')}>
            <Icon size={16} aria-hidden="true" />{t('social_profile.tabs.' + key)}
          </button>)}
        </div>
      </div>
      <div className="grid min-w-0 gap-5 lg:grid-cols-[280px_minmax(0,1fr)] xl:grid-cols-[310px_minmax(0,1fr)]">
        <aside className="order-2 min-w-0 space-y-5 lg:order-1" aria-label={t('social_profile.sidebar')}>
          <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-ink"><User size={17} aria-hidden="true" /><h2 className="font-bold">{t('social_profile.introduction')}</h2></div>
            <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink2 [overflow-wrap:anywhere]">{profile.bio || t(isOwn ? 'social_profile.about_empty_own' : 'social_profile.about_empty')}</p>
            <button type="button" className="mt-4 inline-flex min-h-10 items-center gap-1 text-sm font-semibold text-sea" onClick={() => selectTab('about')}>{t('social_profile.about_more')}<ChevronRight size={15} aria-hidden="true" /></button>
          </section>
          <section className="rounded-2xl border border-line bg-white p-5 shadow-sm">
            <div className="flex items-center gap-2 text-ink"><Briefcase size={17} aria-hidden="true" /><h2 className="font-bold">{t('social_profile.work')}</h2></div>
            <p className="mt-3 text-sm leading-relaxed text-ink2">{t('social_profile.work_note')}</p>
            <button type="button" className={NETWORK_BUTTON + ' mt-4 w-full'} onClick={() => selectTab('projects')}>{t('social_profile.tabs.projects')}</button>
          </section>
          <section className="rounded-2xl bg-ink p-5 text-white">
            <Users size={22} className="text-gold" aria-hidden="true" /><h2 className="mt-3 font-bold">{t('groups.title')}</h2>
            <p className="mt-2 text-sm leading-relaxed text-white/75">{t(isOwn ? 'social_profile.groups_own' : 'social_profile.groups_other')}</p>
            <a className="mt-4 inline-flex min-h-11 max-w-full items-center rounded-xl border border-white/25 px-4 py-2 text-sm font-semibold text-white" href={isOwn ? '/property-network?tab=groups' : `/property-network?tab=groups&invite_member=${profile.user_code}`}
              onClick={event => { if (!event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey && event.button === 0 && !allowNetworkNavigation()) event.preventDefault() }}>{t(isOwn ? 'groups.title' : 'groups.invite_to_group')}</a>
          </section>
          {own && browseSales ? <SaleCatalogLink accountRole="realtor" /> : null}
        </aside>
        <section id={tabId + '-panel'} role="tabpanel" aria-labelledby={tabId + '-' + tab} tabIndex={0} className="order-1 min-w-0 space-y-5 outline-none lg:order-2">
          {tab === 'overview' ? <div className="rounded-2xl border border-sea/15 bg-sea/5 px-5 py-4"><p className="text-sm font-semibold text-ink">{t('social_profile.overview_title')}</p><p className="mt-1 text-sm leading-relaxed text-ink2">{t(isOwn ? 'social_profile.overview_own' : 'social_profile.overview_other')}</p></div> : null}
          {/* Keep the real wall and drafts mounted while changing read-only views. */}
          <div hidden={!wallTab}>
            {isOwn && profile.version === 0 ? <p className="rounded-2xl border border-line bg-white p-5 text-sm text-ink2">{t('save_profile_first')}</p>
              : <ProfileWall key={`wall:${profile.user_code}`} profile={profile} own={isOwn} photosOnly={tab === 'photos'} onAccessLost={() => setAccessLost(true)} />}
          </div>
          {tab === 'projects' ? <ProfileWork key={'work:' + profile.user_code} code={profile.user_code} own={isOwn} categories={categories} initialView="projects" onAccessLost={() => setAccessLost(true)} /> : null}
          <div hidden={tab !== 'about'} className="space-y-5">
            <NetworkPanel title={t('social_profile.tabs.about')}>
              <p className="whitespace-pre-wrap break-words text-sm leading-7 text-ink2 [overflow-wrap:anywhere]">{profile.bio || t(isOwn ? 'social_profile.about_empty_own' : 'social_profile.about_empty')}</p>
              {profile.status_text ? <div className="mt-5 rounded-xl bg-paper p-4"><h3 className="text-xs font-bold uppercase tracking-wide text-dim">{t('status_text')}</h3><p className="mt-2 whitespace-pre-wrap break-words text-sm text-ink [overflow-wrap:anywhere]">{profile.status_text}</p></div> : null}
              <div className="mt-5 flex items-start gap-3 rounded-xl border border-line p-4"><Shield size={18} className="mt-0.5 shrink-0 text-sea" aria-hidden="true" /><div className="min-w-0"><h3 className="text-sm font-bold text-ink">{t(profile.visibility === 'private' ? 'profile_private' : 'profile_members')}</h3><p className="mt-1 text-xs leading-relaxed text-dim">{t('profile_separate')}</p><p className="mt-2 text-xs leading-relaxed text-dim">{t(profile.wall_policy === 'own_only' ? 'wall_owner_only_note' : 'wall_submission_note')}</p></div></div>
            </NetworkPanel>
            <PrivacyControls own={isOwn} code={profile.user_code} onBlocked={onBack} />
          </div>
        </section>
      </div>
    </>}
  </div>
}

function ProfileWall({ profile, own, photosOnly = false, onAccessLost }: { profile: NetworkProfile; own: boolean; photosOnly?: boolean; onAccessLost: () => void }) {
  const { t } = useTranslation('property_network')
  const [pages, setPages] = useState({ activity: 1, photos: 1 }), [writeError, setError] = useState(''), [busy, setBusy] = useState(false)
  const mode = photosOnly ? 'photos' : 'activity', page = pages[mode]
  const setPage = (next: number) => setPages(current => ({ ...current, [mode]: next }))
  const read = useNetworkRead(`wall:${profile.user_code}:${mode}:${page}`, signal => getProfilePosts(profile.user_code, { page, ...(photosOnly ? { media_only: true } : {}) }, signal))
  const data = read.data, error = writeError || (read.error ? networkError(read.error) : '')
  const denied = useRef(onAccessLost); denied.current = onAccessLost
  const readDenied = !!read.error && networkError(read.error) === 'error_access'
  useEffect(() => { if (readDenied) denied.current() }, [readDenied])
  function loseAccess(cause: unknown) { if (networkError(cause) === 'error_access') denied.current() }
  async function moderate(id: string, action: 'approve' | 'hide') { setBusy(true); setError(''); try { await moderatePost(id, action); read.refresh() } catch (cause) { loseAccess(cause); setError(networkError(cause)) } finally { setBusy(false) } }
  if (readDenied) return <p role="alert" className="text-sm text-red-800">{t('error_access')}</p>
  const posts = data?.items.filter(post => !photosOnly || post.media_ids.length > 0) ?? []
  return <NetworkPanel title={t(photosOnly ? 'social_profile.tabs.photos' : 'wall')}>
    <NetworkFreshness read={read} />
    <p className="text-xs leading-relaxed text-dim">{t(photosOnly ? 'social_profile.photos_note' : 'wall_note')}</p>
    {data ? <p className="mt-2 text-xs font-semibold text-ink2">{t(photosOnly ? 'social_profile.photo_posts_total' : 'social_profile.posts_total', { count: data.total })}</p> : null}
    <div hidden={photosOnly}>
      {own || profile.wall_policy === 'approval_required' ? <div className="mt-5">
        <div className="flex items-center gap-3"><span aria-hidden="true" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-sea/10 text-sea"><Edit3 size={18} /></span><p className="text-sm font-semibold text-ink">{t(own ? 'your_wall_post' : 'wall_submission_note')}</p></div>
        <NetworkComposer key={profile.user_code} photos submit={async input => {
          try { return await createProfilePost(profile.user_code, { submission_id: input.submission_id, body: input.body, media_ids: input.media_ids }) }
          catch (cause) { loseAccess(cause); throw cause }
        }} onSaved={() => { setPages({ activity: 1, photos: 1 }); read.refresh() }} />
      </div> : <p className="mt-3 text-sm text-dim">{t('wall_owner_only_note')}</p>}
    </div>
    {error ? <p role="alert" className="mt-4 text-sm text-red-800">{t(error)}</p> : null}
    {!data && !error ? <p role="status" className="mt-4">{t('loading')}</p> : null}
    <div className="mt-5 space-y-5">{posts.map(post => <article key={post.id} className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-sm sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3"><p className="min-w-0 text-sm font-bold text-ink"><ProfileAuthor author={post.author} /></p><p className="text-xs text-dim"><NetworkDate value={post.created_at} /></p></div>
      <p className="mt-3 inline-flex rounded-full bg-paper px-2.5 py-1 text-[11px] font-semibold text-sea">{t(`post_statuses.${post.status}`)}</p>
      <p className="mt-4 whitespace-pre-wrap break-words text-sm leading-7 text-ink2 [overflow-wrap:anywhere]">{post.body}</p>
      <PrivatePhotos ids={post.media_ids} onAccessLost={onAccessLost} />
      {post.can_moderate ? <div className="mt-4 flex flex-wrap gap-2">{post.status === 'pending' ? <button type="button" className={NETWORK_PRIMARY} disabled={busy} onClick={() => void moderate(post.id, 'approve')}>{t('approve_post')}</button> : null}{post.status !== 'hidden' ? <button type="button" className={NETWORK_BUTTON} disabled={busy} onClick={() => void moderate(post.id, 'hide')}>{t('hide_post')}</button> : null}</div> : null}
      <NetworkComments key={`${post.id}:${photosOnly ? 'photos' : 'activity'}:${post.can_comment}:${post.media_ids.join(',')}:${profile.visibility}:${profile.wall_policy}:${profile.comments_enabled}:${own}`} recordId={post.id} kind="post" canWrite={post.can_comment} mediaIds={post.media_ids} photosOnly={photosOnly} onAccessLost={onAccessLost} />
    </article>)}</div>
    {data && !posts.length ? <p className="mt-5 rounded-xl bg-white p-5 text-sm text-dim">{t(photosOnly ? 'social_profile.photos_empty' : 'wall_empty')}</p> : null}
    {data ? <NetworkPagination page={page} total={data.total} busy={busy} onChange={setPage} /> : null}
  </NetworkPanel>
}
function PrivacyControls({ own, code, onBlocked }: { own: boolean; code: number; onBlocked?: () => void }) {
  const { t } = useTranslation('property_network')
  const [target, setTarget] = useState(own ? '' : String(code)), [busy, setBusy] = useState(false), [error, setError] = useState(''), [saved, setSaved] = useState(false)
  async function setBlock(blocked: boolean) {
    if (!/^[1-9]\d{0,8}$/.test(target) || Number(target) === code && own) { setError('error_fields'); return }
    setBusy(true); setError(''); setSaved(false)
    try { await setNetworkBlock(Number(target), blocked); setSaved(true); if (blocked && !own) onBlocked?.() }
    catch (cause) { setError(networkError(cause)) }
    finally { setBusy(false) }
  }
  return <NetworkPanel title={t('privacy_controls')}><p className="mb-3 text-xs text-dim">{t('block_note')}</p><label className="block text-sm font-semibold">{t('member_code')}<input className={NETWORK_FIELD} type="number" min="1" max="999999999" step="1" value={target} disabled={!own || busy} onChange={event => { setTarget(event.target.value); setSaved(false) }} /></label><div className="mt-3 flex flex-wrap gap-3"><button className={NETWORK_BUTTON} disabled={busy || !target} onClick={() => void setBlock(true)}>{t('block_member')}</button>{own ? <button className={NETWORK_BUTTON} disabled={busy || !target} onClick={() => void setBlock(false)}>{t('unblock_member')}</button> : null}</div>{error ? <p role="alert" className="mt-3 text-sm text-red-800">{t(error)}</p> : null}{saved ? <p role="status" className="mt-3 text-sm text-sea">{t('block_saved')}</p> : null}</NetworkPanel>
}
