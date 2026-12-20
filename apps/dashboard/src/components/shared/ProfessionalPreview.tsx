import type { ReactNode } from 'react'
import { useTranslation } from 'react-i18next'
import { professionalContactHref, professionalLabel, professionalOptionLabels, professionalServiceLabels, type ProfessionalDraft, type ProfessionalOptions } from '../../../../../packages/professionals/src'
import { ProfessionalGoogleLinks } from './ProfessionalGoogleLinks'
import { ProfessionalFacetSummary } from './ProfessionalFacets'
import { ProfessionalIdentity, ProfessionalSections } from './ProfessionalIdentity'

export function ProfessionalPreview({ profile, options, actions }: { profile: Omit<ProfessionalDraft, 'public_contact_consent'> & { id?: string; approved_at?: string | null }; options: ProfessionalOptions; actions?: ReactNode }) {
  const { t, i18n } = useTranslation('professionals')
  const name = profile.business_name || profile.contact_name
  const services = professionalServiceLabels(profile, options.categories, i18n.language)
  const areas = professionalOptionLabels(profile.service_area_ids, options.areas, i18n.language)
  const languages = professionalOptionLabels(profile.languages, options.languages, i18n.language)
  const chips = (values: string[]) => values.length ? <ul className="flex min-w-0 flex-wrap gap-2">{values.map((value, index) => <li key={`${index}:${value}`} className="max-w-full rounded-lg bg-paper2 px-3 py-2 text-sm text-ink2 [overflow-wrap:anywhere]">{value}</li>)}</ul> : <p className="text-sm text-dim">{t('visual.not_added')}</p>
  const contacts = ([
    ['phone', profile.public_phone, 'call'], ['whatsapp', profile.public_whatsapp, 'whatsapp'],
    ['email', profile.public_email, 'email'], ['website', profile.website_url, 'website'],
  ] as const).flatMap(([kind, value, key]) => {
    const href = professionalContactHref(kind, value)
    return href ? [{ kind, value, key, href }] : []
  })
  const sections = [
    { key: 'about', label: t('about'), content: <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink2 [overflow-wrap:anywhere]">{professionalLabel(profile.descriptions, i18n.language) || t('visual.not_added')}</p> },
    { key: 'services', label: t('categories'), content: <div className="space-y-5">{chips(services)}<ProfessionalFacetSummary profile={profile} options={options} /></div> },
    { key: 'areas', label: t('areas'), content: chips(areas) },
    ...(languages.length ? [{ key: 'languages', label: t('languages'), content: chips(languages) }] : []),
  ]
  return <article data-testid="professional-profile-preview" className="min-w-0 space-y-4 break-words">
    <ProfessionalIdentity profile={profile} options={options} actions={actions} />
    <section className="min-w-0 rounded-2xl border border-line bg-white p-5" aria-label={t('visual.contact_heading')}>
      <h4 className="font-bold text-ink">{t('visual.contact_heading')}</h4>
      {contacts.length ? <div className="mt-3 grid min-w-0 gap-2 sm:grid-cols-2">{contacts.map(({ kind, value, key, href }) => <a key={key} href={href}
        target={kind === 'website' || kind === 'whatsapp' ? '_blank' : undefined} rel="noopener noreferrer"
        className="min-h-11 min-w-0 rounded-xl border border-line px-4 py-3 text-sm font-semibold text-coral hover:border-coral focus-visible:outline-coral">{t(key)}<span className="mt-1 block break-all text-xs font-normal text-ink2">{value}</span></a>)}</div>
        : <p className="mt-2 text-sm text-dim">{t('visual.no_contact')}</p>}
    </section>
    <ProfessionalSections sections={sections} />
    <ProfessionalGoogleLinks key={`${profile.id ?? name}:${profile.approved_at ?? ''}:${profile.google_profile_url ?? ''}:${profile.google_maps_embed_url ?? ''}`}
      name={name} profileUrl={profile.google_profile_url} embedUrl={profile.google_maps_embed_url} />
  </article>
}
