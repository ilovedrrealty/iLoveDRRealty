import { useEffect, useId, useState } from 'react'
import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { professionalOptionLabels, professionalServiceLabels, type ProfessionalDraft, type ProfessionalOptions } from '../../../../../packages/professionals/src'

type Identity = Pick<ProfessionalDraft, 'business_name' | 'contact_name' | 'photo_url' | 'category_ids' | 'custom_services' | 'service_area_ids'>

export function ProfessionalIdentity({ profile, options, compact = false, heading = 'h3', label, actions }: {
  profile: Identity; options: ProfessionalOptions; compact?: boolean; heading?: 'h1' | 'h2' | 'h3'; label?: string; actions?: ReactNode;
}) {
  const { t, i18n } = useTranslation('professionals')
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [profile.photo_url])
  const name = profile.business_name || profile.contact_name || t('visual.profile_label')
  const services = professionalServiceLabels(profile, options.categories, i18n.language)
  const areas = professionalOptionLabels(profile.service_area_ids, options.areas, i18n.language)
  const Heading = heading
  const portrait = compact ? 'h-20 w-20 text-3xl' : 'h-28 w-28 text-4xl sm:h-32 sm:w-32'
  return <header data-testid="professional-identity" className="min-w-0 overflow-hidden rounded-2xl border border-line bg-white">
    <div aria-hidden="true" className={`relative overflow-hidden bg-ink ${compact ? 'h-20' : 'h-28 sm:h-36'}`}>
      <div className="absolute -right-12 -top-24 h-64 w-64 rounded-full border-[28px] border-white/10" />
      <div className="absolute -bottom-20 left-1/3 h-44 w-44 rotate-12 rounded-3xl bg-coral/60" />
      <div className="absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-white/10 to-transparent" />
    </div>
    <div className={compact ? 'px-4 pb-4' : 'px-5 pb-5 sm:px-7 sm:pb-7'}>
      <div className={`relative flex flex-wrap items-end justify-between gap-4 ${compact ? '-mt-10' : '-mt-14 sm:-mt-16'}`}>
        <div className={`${portrait} grid shrink-0 place-items-center overflow-hidden rounded-2xl border-4 border-white bg-paper2 font-bold text-ink shadow-sm`}>
          {profile.photo_url && !failed ? <img src={profile.photo_url} alt="" loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
            : <span aria-hidden="true">{name.trim().charAt(0).toUpperCase()}</span>}
        </div>
        {actions && <div className="flex min-w-0 max-w-full flex-wrap gap-2 pt-2">{actions}</div>}
      </div>
      <p className="mt-4 text-[11px] font-bold uppercase tracking-widest text-coral">{label ?? t('visual.profile_label')}</p>
      <Heading className={`mt-1 font-extrabold leading-tight text-ink [overflow-wrap:anywhere] ${compact ? 'text-xl' : 'text-2xl sm:text-3xl'}`}>{name}</Heading>
      {profile.contact_name && profile.contact_name !== profile.business_name && <p className="mt-2 text-sm text-ink2 [overflow-wrap:anywhere]">{profile.contact_name}</p>}
      {services.length > 0 && <p className="mt-3 text-sm font-semibold text-ink [overflow-wrap:anywhere]">{services.join(' · ')}</p>}
      {areas.length > 0 && <p className="mt-2 text-xs leading-relaxed text-dim [overflow-wrap:anywhere]"><span className="font-semibold">{t('areas')}: </span>{areas.join(' · ')}</p>}
    </div>
  </header>
}

export function ProfessionalSections({ sections }: { sections: { key: string; label: string; content: ReactNode }[] }) {
  const { t } = useTranslation('professionals')
  const id = useId()
  const [active, setActive] = useState('about')
  return <>
    <nav aria-label={t('visual.sections')} className="flex min-w-0 flex-wrap gap-2 rounded-xl border border-line bg-white p-2">
      {sections.map(section => <a key={section.key} href={`#professional-${id}-${section.key}`} onClick={() => setActive(section.key)} aria-current={active === section.key ? 'location' : undefined}
        className={`min-h-11 rounded-lg px-4 py-3 text-sm font-semibold focus-visible:outline-coral ${active === section.key ? 'bg-ink text-white' : 'text-ink2 hover:bg-paper2'}`}>{section.label}</a>)}
    </nav>
    <div className="grid min-w-0 gap-4 sm:grid-cols-2">{sections.map(section => <section key={section.key} id={`professional-${id}-${section.key}`} tabIndex={-1}
      onFocus={() => setActive(section.key)} aria-label={section.label} data-professional-section={section.key}
      className={`min-w-0 scroll-mt-6 rounded-2xl border border-line bg-white p-5 outline-none focus-visible:ring-2 focus-visible:ring-coral ${section.key === 'about' || section.key === 'services' ? 'sm:col-span-2' : ''}`}>
      <h4 className="text-base font-bold text-ink">{section.label}</h4><div className="mt-3 min-w-0">{section.content}</div>
    </section>)}</div>
  </>
}
