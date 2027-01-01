import { useTranslation } from 'react-i18next'
import type { ProfileSaveCode } from '../../lib/profileUpdates'

export function ProfileSaveFeedback({ error, pending, busy, confirm }: { error: ProfileSaveCode | null; pending: boolean; busy: boolean; confirm: () => void }) {
  const { t } = useTranslation('common')
  if (!error) return null
  return <div data-profile-save-feedback role="alert" className="my-4 rounded-xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
    <p>{t(`profile_confirmation.${error}`)}</p>
    {pending ? <div className="mt-3 flex flex-wrap gap-3">
      <button type="button" onClick={confirm} disabled={busy} className="min-h-11 rounded-lg border border-amber-700 px-3 font-semibold disabled:opacity-50">{t('profile_confirmation.check')}</button>
      <button type="button" onClick={() => window.location.reload()} disabled={busy} className="min-h-11 px-3 underline">{t('profile_confirmation.reload')}</button>
    </div> : null}
  </div>
}
