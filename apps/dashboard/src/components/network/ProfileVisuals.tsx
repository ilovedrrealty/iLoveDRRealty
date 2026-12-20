import { useEffect, useRef, useState, type ReactNode } from 'react'
import { LockKeyhole, Users } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { getNetworkMediaBlob, type NetworkProfile } from '../../api/propertyNetwork'
import { networkError } from './NetworkShared'

export type ProfilePresentation = Pick<NetworkProfile, 'display_name' | 'bio' | 'status_text' | 'visibility'> & {
  avatar_media_id: string | null; cover_media_id: string | null
}

/** Authenticated bytes only; a profile never falls back to an account or Google image. */
function ProfilePhoto({ id, kind, onAccessLost }: { id: string; kind: 'avatar' | 'cover'; onAccessLost?: () => void }) {
  const { t } = useTranslation('property_network')
  const [url, setUrl] = useState(''), [error, setError] = useState(false)
  const denied = useRef(onAccessLost); denied.current = onAccessLost
  useEffect(() => {
    const controller = new AbortController(); let objectUrl = ''
    setUrl(''); setError(false)
    getNetworkMediaBlob(id, controller.signal).then(blob => {
      if (!controller.signal.aborted) { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl) }
    }).catch(cause => {
      if (!controller.signal.aborted) { setError(true); if (networkError(cause) === 'error_access') denied.current?.() }
    })
    return () => { controller.abort(); if (objectUrl) URL.revokeObjectURL(objectUrl) }
  }, [id])
  const size = kind === 'cover' ? 'h-44 w-full sm:h-60' : 'h-28 w-28 rounded-full sm:h-32 sm:w-32'
  return error ? <p role="status" className={size + ' grid place-items-center bg-ink p-2 text-center text-xs text-white'}>{t('photo_unavailable')}</p>
    : url ? <img src={url} alt={t(`customization.${kind}_alt`)} className={size + ' bg-ink object-cover'} onError={() => setError(true)} />
      : <p role="status" className={size + ' grid place-items-center bg-ink p-2 text-center text-xs text-white'}>{t('photo_loading')}</p>
}

export function ProfileVisuals({ profile, own = false, code, preview = false, actions, onAccessLost }: {
  profile: ProfilePresentation; own?: boolean; code?: number; preview?: boolean; actions?: ReactNode; onAccessLost?: () => void
}) {
  const { t } = useTranslation('property_network')
  const alias = profile.display_name.trim() || t('customization.unnamed')
  const VisibilityIcon = profile.visibility === 'private' ? LockKeyhole : Users
  return <header className="min-w-0 overflow-hidden rounded-3xl border border-line bg-white shadow-sm" aria-label={preview ? t('customization.preview_title') : undefined}>
    <div className="relative isolate bg-ink">
      {profile.cover_media_id ? <ProfilePhoto key={'cover:' + profile.cover_media_id} id={profile.cover_media_id} kind="cover" onAccessLost={onAccessLost} />
        : <div aria-hidden="true" className="relative h-44 overflow-hidden bg-gradient-to-br from-ink via-sea to-ink sm:h-60">
          <div className="absolute -right-10 -top-28 h-80 w-80 rounded-full border-[40px] border-white/5" />
          <div className="absolute -bottom-32 right-32 h-64 w-64 rotate-45 rounded-[48px] border-[24px] border-white/5" />
          <div className="absolute left-7 top-7 h-1 w-14 rounded-full bg-gold/80" />
        </div>}
      <span className="absolute right-4 top-4 inline-flex max-w-[calc(100%_-_2rem)] items-center gap-2 rounded-full border border-white/20 bg-ink/80 px-3 py-2 text-xs font-semibold text-white backdrop-blur-sm sm:right-6 sm:top-6">
        <VisibilityIcon size={14} aria-hidden="true" />{t(profile.visibility === 'private' ? 'profile_private' : 'profile_members')}
      </span>
    </div>
    <div className="relative min-w-0 px-5 pb-6 sm:px-7 sm:pb-7">
      <div className="flex min-w-0 flex-wrap items-end justify-between gap-4">
        <div className="relative -mt-14 inline-block shrink-0 rounded-full border-[6px] border-white bg-ink text-white shadow-sm sm:-mt-16">
          {profile.avatar_media_id ? <ProfilePhoto key={'avatar:' + profile.avatar_media_id} id={profile.avatar_media_id} kind="avatar" onAccessLost={onAccessLost} />
            : <span aria-hidden="true" className="grid h-28 w-28 place-items-center rounded-full bg-gradient-to-br from-sea to-ink text-4xl font-bold sm:h-32 sm:w-32">{Array.from(alias)[0]?.toLocaleUpperCase()}</span>}
        </div>
        {actions ? <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 pt-4">{actions}</div> : null}
      </div>
      <p className="mt-5 text-[11px] font-bold uppercase tracking-[0.16em] text-sea">{t('social_profile.eyebrow')}</p>
      <h1 className="mt-2 break-words text-2xl font-bold leading-tight text-ink [overflow-wrap:anywhere] sm:text-3xl">{alias}</h1>
      {profile.status_text ? <p className="mt-3 max-w-3xl whitespace-pre-wrap break-words text-base font-medium leading-relaxed text-ink2 [overflow-wrap:anywhere]">{profile.status_text}</p> : null}
      {profile.bio ? <p className="mt-3 line-clamp-3 max-w-3xl whitespace-pre-wrap break-words text-sm leading-relaxed text-ink2 [overflow-wrap:anywhere]">{profile.bio}</p> : null}
      {own && code !== undefined ? <p className="mt-4 text-xs text-dim">{t('your_member_code', { code })}</p> : null}
    </div>
  </header>
}
