'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useLandingLanguage } from './I18nProvider'
import { fetchListingById } from '../api/listings'
import { propertyDealShareUrl, readPropertyDealFragment } from '../lib/propertyDealShare'
import { applyDealPercentage, calculatePropertyDeal, changeDealCurrency, changeDealFinancing, createDealWorksheet, propertyDealComparisons, propertyFinancingComparisons, propertyDealMetricKeys, propertyDealContext,
  propertyDealFingerprint, refreshDealWorksheet, requiredDealFields, updateDealInput,
  type DealContext, type DealCurrency, type DealFinancing, type DealField, type DealScenario, type DealWorksheet } from '../lib/propertyDeal'

export function PropertyDealAnalysis({ listingId }: { listingId: string }) {
  const changeLanguage = useLandingLanguage()
  const { t, i18n } = useTranslation('property_deal')
  const [context, setContext] = useState<DealContext | null>(null)
  const [worksheet, setWorksheet] = useState<DealWorksheet | null>(null)
  const [error, setError] = useState(false)
  const [notice, setNotice] = useState('')
  const [working, setWorking] = useState(false)
  const [percentages, setPercentages] = useState({ loanAmount: '', closingCosts: '', resalePrice: '' })
  const [manualLink, setManualLink] = useState('')
  const latest = useRef<DealWorksheet | null>(null)
  latest.current = worksheet
  const shareLock = useRef(false)
  const request = useRef<AbortController | null>(null)
  const alive = useRef(false)
  useEffect(() => {
    alive.current = true
    const controller = new AbortController()
    setContext(null); setWorksheet(null); setError(false); setNotice('')
    if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(listingId)) setError(true)
    else void fetchListingById(listingId, controller.signal).then(row => {
      if (controller.signal.aborted) return
      const value = propertyDealContext(listingId, row)
      if (!value) throw new Error('Property unavailable')
      const shared = readPropertyDealFragment(window.location.hash, listingId)
      setContext(value); setWorksheet(shared.state ?? createDealWorksheet(value))
      if (shared.invalid) setNotice('invalid_shared')
      else if (shared.state) { setNotice('shared_restored'); if (shared.locale) void changeLanguage(shared.locale) }
    }).catch(() => { if (!controller.signal.aborted) setError(true) })
    return () => { alive.current = false; controller.abort(); request.current?.abort() }
  }, [listingId, changeLanguage])
  useEffect(() => {
    if (!context) return
    const restore = () => {
      const shared = readPropertyDealFragment(window.location.hash, listingId)
      if (shared.invalid) setNotice('invalid_shared')
      else if (shared.state) { setWorksheet(shared.state); setNotice('shared_restored'); if (shared.locale) void changeLanguage(shared.locale) }
    }
    window.addEventListener('hashchange', restore)
    return () => window.removeEventListener('hashchange', restore)
  }, [context, listingId, changeLanguage])
  useEffect(() => { setManualLink('') }, [worksheet])
  const model = useMemo(() => worksheet ? calculatePropertyDeal(worksheet) : null, [worksheet])
  const comparisons = useMemo(() => worksheet ? propertyDealComparisons(worksheet) : [], [worksheet])
  const financingComparisons = useMemo(() => worksheet ? propertyFinancingComparisons(worksheet) : [], [worksheet])
  const locale = i18n.language.startsWith('es') ? 'es' : 'en'
  const scenarioUrl = useMemo(() => { try { return worksheet ? propertyDealShareUrl(worksheet, locale) : '' } catch { return '' } }, [worksheet, locale])
  const money = (value: number | null, ratio = false) => value === null ? t('unknown') : new Intl.NumberFormat(locale === 'es' ? 'es-DO' : 'en-US',
    ratio || !worksheet?.currency ? { maximumFractionDigits: 2 } : { style: 'currency', currency: worksheet.currency }).format(value) + (ratio ? '%' : '')

  async function exportPdf(kind: 'basic' | 'detailed') {
    if (!context || !worksheet || request.current) return
    const snapshot = worksheet, prior = propertyDealFingerprint(context)
    const controller = new AbortController(); request.current = controller
    const timeout = window.setTimeout(() => controller.abort(), 120_000)
    setWorking(true); setNotice('')
    try {
      const row = await fetchListingById(listingId, controller.signal)
      if (controller.signal.aborted) return
      const fresh = propertyDealContext(listingId, row)
      if (!fresh) { setError(true); setContext(null); setWorksheet(null); return }
      if (propertyDealFingerprint(fresh) !== prior) {
        setContext(fresh); setWorksheet(refreshDealWorksheet(snapshot, fresh)); setNotice('changed'); return
      }
      const translate = i18n.getFixedT(locale, 'property_deal')
      const pdf = await import('../lib/propertyPdf')
      const bytes = await pdf.createPropertyPdf(fresh, kind, locale, translate, controller.signal, snapshot)
      if (alive.current && !controller.signal.aborted) pdf.savePropertyPdf(bytes, fresh.facts.id, kind, locale)
    } catch { if (alive.current) setNotice('pdf.error') }
    finally { window.clearTimeout(timeout); request.current = null; if (alive.current) setWorking(false) }
  }

  async function copyScenario() {
    if (!worksheet || !scenarioUrl || shareLock.current) return
    shareLock.current = true
    const snapshot = worksheet
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(scenarioUrl)
        if (alive.current && latest.current === snapshot) setNotice('shared_copied')
      } else if (alive.current && latest.current === snapshot) setManualLink(scenarioUrl)
    } catch { if (alive.current && latest.current === snapshot) setManualLink(scenarioUrl) }
    finally { shareLock.current = false }
  }

  if (error) return <p role="alert" className="mx-auto max-w-4xl p-8">{t('error')}</p>
  if (!context || !worksheet || !model) return <p role="status" className="mx-auto max-w-4xl p-8">{t('loading')}</p>
  const required = requiredDealFields(worksheet)
  const missing = new Set(model.missing)
  const inputKeys = [...new Set([...required, 'rentGrowthPct', 'appreciationPct', 'interestRatePct', 'loanTermYears', 'annualTax'] as DealField[])]
  const fieldLabel = (key: DealField | 'currency' | 'financing') => key === 'currency' || key === 'financing' ? t(key) : t('fields.' + key)
  return <main data-testid="property-deal-analysis" data-listing-id={context.facts.id} className="mx-auto max-w-6xl px-4 py-8 text-ink">
    <a className="text-sea underline" href={context.facts.url}>{t('back')}</a>
    <h1 className="mt-3 text-3xl font-bold">{t('title')}</h1>
    <h2 className="mt-2 text-xl">{context.facts.title ?? t('types.' + context.facts.type)}{context.facts.area ? ' / ' + context.facts.area : ''}</h2>
    <p className="mt-3 max-w-4xl text-sm text-ink2">{t('illustrative')}</p>
    {context.variablePrice && <p className="mt-3 rounded border border-amber-400 bg-amber-50 p-3">{t('variable_price')}</p>}
    {notice && <p role="alert" className="mt-4 rounded border border-amber-400 bg-amber-50 p-3">{t(notice)}</p>}
    <fieldset disabled={working} className="mt-6 grid min-w-0 gap-6 lg:grid-cols-2">
      <div className="min-w-0 rounded-xl border border-line bg-white p-4">
        <label htmlFor="property-deal-scenario" className="block font-semibold">{t('scenario')}</label>
        <select id="property-deal-scenario" value={worksheet.scenario} onChange={event => setWorksheet({ ...worksheet, scenario: event.target.value as DealScenario })}
          className="mt-2 min-h-11 w-full rounded border border-line p-2">
          {(['rent', 'vacation', 'flip'] as const).map(item => <option key={item} value={item}>{t('scenarios.' + item)}</option>)}
        </select>
        <label htmlFor="property-deal-currency" className="mt-4 block font-semibold">{t('currency')}</label>
        <select id="property-deal-currency" value={worksheet.currency ?? ''} aria-invalid={missing.has('currency')}
          onChange={event => { if (event.target.value) setWorksheet(changeDealCurrency(worksheet, event.target.value as DealCurrency)) }}
          className="mt-2 min-h-11 w-full rounded border border-line p-2">
          <option value="" disabled>{t('unknown')}</option><option value="USD">USD</option><option value="DOP">DOP</option>
        </select>
        <p className="mt-2 text-xs text-ink2">{t('currency_rule')}</p>
        <label htmlFor="property-deal-financing" className="mt-4 block font-semibold">{t('financing')}</label>
        <select id="property-deal-financing" value={worksheet.financing ?? ''} aria-invalid={missing.has('financing')}
          onChange={event => { if (event.target.value) setWorksheet(changeDealFinancing(worksheet, event.target.value as DealFinancing)) }}
          className="mt-2 min-h-11 w-full rounded border border-line p-2">
          <option value="" disabled>{t('unknown')}</option>{(['cash', 'mortgage', 'hard', 'seller'] as const).map(item => <option key={item} value={item}>{t('financing_types.' + item)}</option>)}
        </select>
        <div className="mt-4 space-y-3 rounded border border-line p-3">
          <p className="text-xs text-ink2">{t('percentage_note')}</p>
          {(['loanAmount', 'closingCosts', 'resalePrice'] as const).map(target => <div key={target}>
            <label htmlFor={'property-percent-' + target} className="block text-xs font-semibold">{t('percentage_helpers.' + target)}</label>
            <div className="mt-1 flex gap-2"><input id={'property-percent-' + target} type="number" min={target === 'resalePrice' ? -50 : 0} max={target === 'resalePrice' ? 200 : 100} step="any"
              value={percentages[target]} onChange={event => setPercentages({ ...percentages, [target]: event.target.value })} className="min-h-10 min-w-0 flex-1 rounded border border-line p-2" />
              <button type="button" onClick={() => setWorksheet(applyDealPercentage(worksheet, target, percentages[target]))} className="min-h-10 rounded border border-line px-3 text-sm">{t('apply')}</button></div>
          </div>)}
        </div>
        <h3 className="mt-6 font-bold">{t('assumptions')}</h3>
        <p className="mt-2 text-xs text-ink2">{t('zero_note')}</p>
        <div className="mt-4 space-y-4">
          {inputKeys.map(key => {
            const input = worksheet.inputs[key]
            return <div key={key} className={missing.has(key) ? 'rounded-lg border border-amber-400 bg-amber-50 p-3' : 'p-3'}>
              <label htmlFor={'property-deal-' + key} className="block text-sm font-semibold">{t('fields.' + key)}{required.includes(key) ? ' *' : ' (' + t('projection_or_comparison') + ')'}</label>
              <input id={'property-deal-' + key} type="number" value={input.value ?? ''} min={key === 'purchasePrice' || key === 'resalePrice' ? 0.01 : key === 'rentGrowthPct' || key === 'appreciationPct' ? -50 : 0}
                step={key === 'loanTermYears' || key === 'holdingMonths' || key === 'taxExemptYears' ? 1 : 'any'} aria-invalid={missing.has(key)} aria-required={required.includes(key)}
                aria-describedby={'property-deal-source-' + key} onChange={event => setWorksheet(updateDealInput(worksheet, key, event.target.value))}
                className="mt-2 min-h-11 w-full min-w-0 rounded border border-line bg-white p-2" />
              <p id={'property-deal-source-' + key} className="mt-1 text-xs text-ink2">{t('source')}: {t('sources.' + input.source)}{missing.has(key) ? ' / ' + t('required') : ''}</p>
              {input.value !== null && !input.confirmed && <button type="button" className="mt-2 min-h-10 rounded border border-amber-600 px-3 text-sm font-semibold"
                onClick={() => setWorksheet({ ...worksheet, inputs: { ...worksheet.inputs, [key]: { ...input, confirmed: true } } })}>{t(key === 'purchasePrice' ? 'confirm_price' : 'confirm')}</button>}
            </div>
          })}
        </div>
      </div>
      <div className="min-w-0 space-y-5">
        <section className="rounded-xl border border-line bg-white p-4">
          <h3 className="font-bold">{t('results')}</h3><p className="mt-3 text-sm">{t('formula.' + worksheet.scenario)}</p>
          {model.missing.length ? <div data-testid="property-deal-missing" role="status" className="mt-4 rounded-lg border border-amber-400 bg-amber-50 p-3">
            <h4 className="font-semibold">{t('missing_title')}</h4><p className="mt-2 text-sm">{t('incomplete')}</p>
            <ul className="mt-2 list-inside list-disc text-sm">{model.missing.map(key => <li key={key}><a className="underline" href={'#property-deal-' + key}>{fieldLabel(key)}</a></li>)}</ul>
          </div> : model.result && <dl data-testid="property-deal-results" className="mt-4 space-y-3">{propertyDealMetricKeys(worksheet.scenario).map(key => {
            const value = model.result![key]
            const ratio = ['cashOnCash', 'grossYield', 'capRate', 'returnOnCash', 'effectiveInterestPct'].includes(key)
            return <div key={key} data-metric={key} className="flex flex-wrap justify-between gap-2 border-b border-line pb-2 text-sm"><dt>{t('metrics.' + key)}</dt><dd className="font-semibold">{key === 'simplePaybackYears' ? value === null ? t('unknown') : value.toLocaleString(locale === 'es' ? 'es-DO' : 'en-US', { maximumFractionDigits: 2 }) : money(value, ratio)}</dd></div>
          })}</dl>}
          <p className="mt-4 text-xs text-ink2">{t('reported_roi_note')}</p><p className="mt-2 text-xs text-ink2">{t('tax_note')}</p>
          {model.result && worksheet.scenario !== 'flip' && <div className="mt-4 border-t border-line pt-4">
            <h4 className="font-semibold">{t('projection')}</h4><p className="mt-2 text-xs text-ink2">{t('projection_note')}</p>
            {model.projectionMissing.length ? <p className="mt-2 text-sm">{t('missing_title')}: {model.projectionMissing.map(fieldLabel).join(', ')}</p>
              : <dl className="mt-3 space-y-2">{model.projection.map(year => <div key={year.y} className="text-sm"><dt>{t('year')} {year.y}</dt><dd>{t('metrics.annualGross')}: {money(year.rent)} / {t('projection_expenses')}: {money(year.exp)} / {t('metrics.annualCashFlow')}: {money(year.net)}</dd></div>)}</dl>}
          </div>}
        </section>
        <section className="rounded-xl border border-line bg-white p-4"><h3 className="font-bold">{t('comparison')}</h3><p className="mt-2 text-xs text-ink2">{t('comparison_note')}</p>
          {comparisons.map(item => <div key={item.scenario} className="mt-3 rounded border border-line p-3 text-sm"><h4 className="font-semibold">{t('scenarios.' + item.scenario)}</h4>
            {item.result ? <p className="mt-2">{t(item.scenario === 'flip' ? 'metrics.profit' : 'metrics.annualCashFlow')}: {money(item.scenario === 'flip' ? item.result.profit : item.result.annualCashFlow)}</p>
              : <p className="mt-2 text-ink2">{t('missing_title')}: {item.missing.map(fieldLabel).join(', ')}</p>}
          </div>)}
          <h4 className="mt-5 font-semibold">{t('financing_comparison')}</h4><p className="mt-2 text-xs text-ink2">{t('financing_comparison_note')}</p>
          {financingComparisons.map(item => <div key={item.key} className="mt-3 rounded border border-line p-3 text-sm"><h5 className="font-semibold">{t('financing_cases.' + item.key)}</h5>
            {item.result ? <p className="mt-2">{money(worksheet.scenario === 'flip' ? item.result.profit : item.result.annualCashFlow)}</p>
              : <p className="mt-2 text-ink2">{t('missing_title')}: {item.missing.map(fieldLabel).join(', ')}</p>}
          </div>)}
        </section>
        <section className="rounded-xl border border-line bg-white p-4"><h3 className="font-bold">{t('facts')}</h3><p className="mt-2 text-xs text-ink2">{context.facts.currency ?? t('unknown')}</p>
          <p className="mt-2 text-xs text-ink2">{t('discount_note')}</p>
          <dl data-testid="property-deal-facts" className="mt-3 space-y-2">{Object.entries(context.numbers).map(([key, value]) => <div key={key} data-field={key} className="flex flex-wrap justify-between gap-2 text-sm"><dt>{t('numbers.' + key)}</dt><dd>{value === null ? t('unknown') : value.toLocaleString(locale === 'es' ? 'es-DO' : 'en-US')}{value !== null && key === 'deal_discount_value' ? context.discountType === 'pct' ? '%' : context.discountType === 'fixed' ? ' ' + (context.facts.currency ?? t('unknown')) : '' : ''}</dd></div>)}</dl>
        </section>
      </div>
    </fieldset>
    <div className="mt-6 flex flex-wrap gap-3">{(['basic', 'detailed'] as const).map(kind => <button key={kind} data-testid={'property-analysis-pdf-' + kind} type="button" disabled={working} aria-busy={working}
      onClick={() => void exportPdf(kind)} className="min-h-11 rounded-full bg-coral px-5 py-3 font-semibold text-white disabled:opacity-60">{t(working ? 'pdf.preparing' : 'pdf.' + kind)}</button>)}
      {working && <button type="button" onClick={() => request.current?.abort()} className="min-h-11 rounded border border-line px-4">{t('cancel')}</button>}
      <button type="button" disabled={working || !scenarioUrl} onClick={() => void copyScenario()} className="min-h-11 rounded border border-line px-4">{t('copy_scenario')}</button>
      {scenarioUrl && <a href={'https://wa.me/?text=' + encodeURIComponent(t('share_intro') + '\n' + scenarioUrl)} target="_blank" rel="noopener noreferrer" className="min-h-11 rounded border border-line px-4 py-3">{t('share_whatsapp')}</a>}
    </div>
    {manualLink && <label className="mt-4 block text-sm">{t('manual_link')}<input readOnly value={manualLink} className="mt-2 w-full rounded border border-line p-3" onFocus={event => event.target.select()} /></label>}
  </main>
}
