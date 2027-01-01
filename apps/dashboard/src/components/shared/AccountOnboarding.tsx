import { useTranslation } from 'react-i18next'
import type { UserInfo } from '../../lib/auth'
import { accountGuidance, onboardingDestination } from '../../lib/accountOnboarding'
import { landingBaseUrl } from '../../lib/siteUrls'

const LANDING = landingBaseUrl(import.meta.env.VITE_LANDING_URL)
export function AccountOnboarding({ user }: { user: UserInfo }) {
  const { t } = useTranslation('common')
  const guidance = accountGuidance(user)
  return <section data-account-onboarding data-guidance-state={guidance.state} aria-labelledby="account-next-steps" className="mb-6 rounded-2xl border border-line bg-paper p-5 sm:p-6">
    <h2 id="account-next-steps" className="text-lg font-bold text-ink">{t('onboarding.heading')}</h2>
    <p className="mt-2 text-sm text-ink2">{t('onboarding.explanation')}</p>
    <p className="mt-2 text-sm text-ink2">{t('onboarding.authorization_role')}: <strong>{t(`onboarding.roles.${user.role}`, { defaultValue: t('onboarding.unknown_role') })}</strong></p>
    {guidance.state !== 'ready' ? <p role="status" className="mt-3 text-sm text-dim">{t(`onboarding.${guidance.state}`)}</p>
      : guidance.cards.length === 0 ? <p className="mt-3 text-sm text-dim">{t('onboarding.no_selection')}</p>
      : <div className="mt-4 grid gap-3 sm:grid-cols-2">{guidance.cards.map(row => {
        const destination = onboardingDestination(row, user, LANDING)
        return <article key={row.account_type} data-account-type={row.account_type} data-access-status={row.access_status} className="min-w-0 rounded-xl border border-line bg-white p-4">
          <h3 className="font-bold text-ink">{t(`onboarding.types.${row.account_type}`)}</h3>
          <p className="mt-1 text-sm text-ink2">{t(`onboarding.statuses.${row.access_status}`)}</p>
          {row.account_type === 'property_manager' ? <p className="mt-2 text-xs text-dim">{t('onboarding.manager_scope')}</p> : null}
          {row.account_type === 'professional' || row.account_type === 'property_manager' ? <p className="mt-2 text-xs text-dim">{t(row.published ? 'onboarding.published' : 'onboarding.not_published')}</p> : null}
          {destination ? <a className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-sea underline" href={destination} onClick={event => {
            if (!window.dispatchEvent(new Event('ildr:before-dashboard-navigation', { cancelable: true }))) event.preventDefault()
          }}>{t(`onboarding.actions.${row.next_action}`)}</a> : null}
        </article>
      })}</div>}
  </section>
}
