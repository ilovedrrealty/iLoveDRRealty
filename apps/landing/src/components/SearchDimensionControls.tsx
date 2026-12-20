'use client'
import { useEffect, useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { emptySearchDimensions, validSearchDimensions, type AreaUnit, type SearchDimensions } from '../data/searchDimensions'

export function SearchDimensionControls({ value, resetKey, onApply }: {
  value: SearchDimensions; resetKey: number; onApply: (value: SearchDimensions) => void
}) {
  const { t } = useTranslation('search'), id = useId()
  const [draft, setDraft] = useState(value), [error, setError] = useState(false), [unitChanged, setUnitChanged] = useState(false)
  useEffect(() => { setDraft(value); setError(false); setUnitChanged(false) }, [value.baths, value.minArea, value.maxArea, value.areaUnit, resetKey])
  const change = (key: 'baths' | 'minArea' | 'maxArea', next: string) => { setDraft(previous => ({ ...previous, [key]: next })); setError(false) }
  const field = 'w-full min-w-0 min-h-11 rounded-md border border-line bg-white px-2.5 py-2 text-sm text-ink focus-visible:outline-coral'
  return <form noValidate aria-label={t('dimensions.heading')} onSubmit={event => {
    event.preventDefault()
    if (!validSearchDimensions(draft)) { setError(true); return }
    setError(false); setUnitChanged(false); onApply(draft)
  }} className="min-w-0 mb-5.5 rounded-xl border border-line p-3">
    <fieldset className="min-w-0 border-0 p-0">
      <legend className="text-xs font-bold text-ink mb-3">{t('dimensions.heading')}</legend>
      <label htmlFor={id + '-baths'} className="block text-xs font-semibold text-ink2 mb-1">{t('dimensions.baths')}</label>
      <input id={id + '-baths'} type="number" inputMode="decimal" min="0" max="99.5" step="0.5" value={draft.baths}
        onChange={event => change('baths', event.target.value)} aria-describedby={id + '-help'} className={field} />
      <label htmlFor={id + '-unit'} className="block text-xs font-semibold text-ink2 mt-3 mb-1">{t('dimensions.unit')}</label>
      <select id={id + '-unit'} value={draft.areaUnit} onChange={event => {
        const areaUnit = event.target.value as AreaUnit
        if (!['m2', 'sqft'].includes(areaUnit) || areaUnit === draft.areaUnit) return
        setDraft(previous => ({ ...previous, areaUnit, minArea: '', maxArea: '' })); setError(false); setUnitChanged(true)
      }} className={field}>
        <option value="m2">{t('dimensions.metric')}</option><option value="sqft">{t('dimensions.imperial')}</option>
      </select>
      <div className="grid min-w-0 grid-cols-2 gap-2 mt-3">{(['minArea', 'maxArea'] as const).map(key => <div key={key} className="min-w-0">
        <label htmlFor={id + '-' + key} className="block text-xs font-semibold text-ink2 mb-1">{t('dimensions.' + key)}</label>
        <input id={id + '-' + key} type="number" inputMode="decimal" min="0" max="2000000000" step="any" value={draft[key]}
          onChange={event => change(key, event.target.value)} aria-describedby={id + '-help'} className={field} />
      </div>)}</div>
      <p id={id + '-help'} className="mt-2 text-xs leading-relaxed text-dim">{t('dimensions.help')}</p>
      {unitChanged ? <p role="status" className="mt-2 text-xs text-ink2">{t('dimensions.unit_changed')}</p> : null}
      {error ? <p role="alert" className="mt-2 text-xs text-red-800">{t('dimensions.invalid')}</p> : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="submit" className="min-h-11 flex-1 rounded-lg bg-coral px-3 py-2 text-xs font-semibold text-white">{t('dimensions.apply')}</button>
        <button type="button" onClick={() => { const next = emptySearchDimensions(); setDraft(next); setError(false); setUnitChanged(false); onApply(next) }}
          className="min-h-11 rounded-lg border border-line px-3 py-2 text-xs font-semibold text-ink2">{t('dimensions.clear')}</button>
      </div>
    </fieldset>
  </form>
}
