'use client'
import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { CONSTRUCTION_STATUSES, emptySearchFacts, validSearchFacts, type SearchFacts } from '../data/searchFacts'

export function SearchFactControls({ value, resetKey, onApply }: {
  value: SearchFacts; resetKey: number; onApply: (value: SearchFacts) => void
}) {
  const { t } = useTranslation('search'), id = useId()
  const [draft, setDraft] = useState(value), [error, setError] = useState(false)
  useEffect(() => { setDraft(value); setError(false) }, [value.sellerFinancing, value.gatedCommunity, value.taxBenefit, value.constructionStatus, resetKey])
  const field = 'w-full min-w-0 min-h-11 rounded-md border border-line bg-white px-2.5 py-2 text-sm text-ink focus-visible:outline-coral'
  return <form noValidate aria-label={t('facts.heading')} onSubmit={event => {
    event.preventDefault()
    if (!validSearchFacts(draft)) { setError(true); return }
    setError(false); onApply(draft)
  }} className="min-w-0 mb-5.5 rounded-xl border border-line p-3">
    <fieldset className="min-w-0 border-0 p-0">
      <legend className="text-xs font-bold text-ink mb-3">{t('facts.heading')}</legend>
      {(['sellerFinancing', 'gatedCommunity', 'taxBenefit', 'constructionStatus'] as const).map(key => <div key={key} className="min-w-0 mb-3">
        <label htmlFor={id + '-' + key} className="block text-xs font-semibold text-ink2 mb-1">{t('facts.' + key)}</label>
        <select id={id + '-' + key} value={draft[key]} aria-describedby={id + '-help'} className={field} onChange={event => {
          const next = { ...draft, [key]: event.target.value }
          if (validSearchFacts(next)) { setDraft(next); setError(false) }
        }}>
          <option value="">{t('facts.any')}</option>
          {key === 'constructionStatus' ? CONSTRUCTION_STATUSES.map(status => <option key={status} value={status}>{t('facts.' + status)}</option>)
            : <option value="listed">{t('facts.listed')}</option>}
        </select>
      </div>)}
      <p id={id + '-help'} className="mt-2 text-xs leading-relaxed text-dim">{t('facts.help')}</p>
      {error ? <p role="alert" className="mt-2 text-xs text-red-800">{t('facts.invalid')}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" className="min-h-11 flex-1 rounded-lg bg-coral px-3 py-2 text-xs font-semibold text-white">{t('facts.apply')}</button>
        <button type="button" onClick={() => { const next = emptySearchFacts(); setDraft(next); setError(false); onApply(next) }}
          className="min-h-11 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink2">{t('facts.clear')}</button>
      </div>
    </fieldset>
  </form>
}
