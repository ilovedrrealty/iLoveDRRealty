import { useId, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { coreFieldNames } from '../../api/internalAssistantActions'
import type { PropertyAction } from '../../api/internalAssistantActions'
import type { ActionViewState, InternalPropertyActionsController } from '../../lib/internalAssistantActions'
import type { InternalAssistantScope } from '../../lib/internalAssistant'
import { internalAssistantScopeKey } from '../../lib/internalAssistant'
import InternalActionPropertyPicker from './InternalActionPropertyPicker'

const button = 'rounded-lg border border-line bg-white px-3 py-2 text-xs font-semibold cursor-pointer disabled:cursor-default disabled:opacity-50'
const field = 'w-full min-w-0 rounded-lg border border-line bg-white px-2.5 py-2 text-sm text-ink disabled:opacity-60'
export default function InternalPropertyActions({ controller, state, scope, onPickerAccessChanged }: {
  controller: InternalPropertyActionsController; state: ActionViewState; scope: InternalAssistantScope; onPickerAccessChanged: () => void
}) {
  const { t } = useTranslation('internal_assistant')
  const id = useId(), [lookup, setLookup] = useState('')
  const busy = ['previewing', 'executing', 'checking'].includes(state.stage)
  const locked = busy || !!state.requestId || ['access-changed', 'retired'].includes(state.stage)
  const receipt = state.receipt
  const lookupId = state.requestId ?? lookup
  const selectable: Record<string, readonly string[]> = { type: ['villa', 'apartment', 'condo', 'land', 'commercial'],
    transaction: ['sale', 'rent', 'both'], currency: ['USD', 'DOP', 'EUR', 'CAD'] }
  return <section aria-labelledby={id + '-heading'} className="mt-4 border-t border-line pt-4">
    <h3 id={id + '-heading'} className="my-0 text-sm font-semibold text-ink">{t('actions.title')}</h3>
    <p className="text-xs leading-relaxed">{t('actions.intro')}</p>
    <p role="status" aria-live="polite" className="text-xs leading-relaxed">{t(state.stage === 'unknown' && !state.executionPossible
      ? 'actions.preview_unknown' : 'actions.states.' + state.stage)}</p>
    {!state.requestId && !['retired', 'access-changed'].includes(state.stage) ? <form onSubmit={event => {
      event.preventDefault(); void controller.preview()
    }} className="space-y-3">
      <label className="block text-xs font-medium" htmlFor={id + '-action'}>{t('actions.operation')}</label>
      <select id={id + '-action'} className={field} value={state.draft.action} disabled={locked}
        onChange={event => controller.choose(event.target.value as PropertyAction)}>
        {(['listing.create_draft', 'listing.edit', 'listing.archive'] as const).map(action =>
          <option key={action} value={action}>{t('actions.operations.' + action.replace('listing.', ''))}</option>)}
      </select>
      {state.draft.action !== 'listing.create_draft' ? <InternalActionPropertyPicker
        key={internalAssistantScopeKey(scope) + state.draft.action} scope={scope} target={state.draft.target}
        disabled={locked} onSelect={target => controller.edit('target', target)} onAccessChanged={onPickerAccessChanged} /> : null}
      {state.draft.action !== 'listing.archive' ? <>
        {state.draft.action === 'listing.edit' ? <p className="text-xs">{t('actions.edit_help')}</p> : null}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">{coreFieldNames.map(key => {
          const required = state.draft.action === 'listing.create_draft' && ['title', 'type', 'transaction', 'price', 'location', 'currency'].includes(key)
          const value = state.draft.fields[key] ?? ''
          return <div key={key} className={['title', 'location', 'description', 'description_es'].includes(key) ? 'sm:col-span-2' : ''}>
            <label htmlFor={id + '-' + key} className="mb-1 block text-xs font-medium">{t('actions.fields.' + key)}{required ? ' *' : ''}</label>
            {selectable[key] ? <select id={id + '-' + key} className={field} value={value} disabled={locked} required={required}
              onChange={event => controller.edit(key, event.target.value)}>
              {!required ? <option value="">{t('actions.unchanged')}</option> : null}
              {selectable[key].map(option => <option key={option} value={option}>{['type', 'transaction'].includes(key)
                ? t('actions.values.' + option) : option}</option>)}
            </select> : key.startsWith('description') ? <textarea id={id + '-' + key} className={field} value={value}
              rows={2} maxLength={6000} disabled={locked} onChange={event => controller.edit(key, event.target.value)} />
              : <input id={id + '-' + key} className={field} value={value} disabled={locked} required={required}
                inputMode={['title', 'location'].includes(key) ? 'text' : 'decimal'} autoComplete="off"
                maxLength={key === 'title' ? 300 : key === 'location' ? 200 : 20}
                onChange={event => controller.edit(key, event.target.value)} />}
          </div>
        })}</div>
      </> : <p className="text-xs">{t('actions.archive_help')}</p>}
      <button type="submit" className={button} disabled={locked}>{t('actions.preview')}</button>
    </form> : null}
    {state.requestId ? <p className="text-xs">{t('actions.request_id')} <code className="break-all select-all">{state.requestId}</code></p> : null}
    {receipt ? <div className="space-y-3 rounded-lg border border-line bg-slate-50 p-3">
      <p className="m-0 text-xs font-semibold">{t('actions.operations.' + receipt.preview.action.replace('listing.', ''))}</p>
      <p className="text-xs">{t('actions.target')} <code className="break-all">{receipt.preview.target_id}</code></p>
      {(['before', 'after'] as const).map(side => <div key={side}>
        <h4 className="my-1 text-xs font-semibold">{t('actions.' + side)}</h4>
        <dl className="m-0 space-y-2">{Object.entries(receipt.preview[side]).map(([key, value]) => <div key={key}>
          <dt className="text-xs font-medium">{t(key === 'status' ? 'actions.status' : 'actions.fields.' + key)}</dt>
          <dd className="m-0 whitespace-pre-wrap break-words text-xs">{value === null ? '—'
            : key === 'status' ? t('actions.statuses.' + value) : String(value)}</dd>
        </div>)}</dl>
      </div>)}
      <ul className="m-0 list-disc space-y-1 pl-4 text-xs">{receipt.preview.effects.map(effect =>
        <li key={effect}>{t('actions.effects.' + effect)}</li>)}</ul>
      {state.stage === 'ready' ? <form onSubmit={event => { event.preventDefault(); void controller.execute() }}>
        <p className="text-xs">{t('actions.expires')} <time dateTime={receipt.expires_at}>{receipt.expires_at}</time></p>
        <label htmlFor={id + '-confirm'} className="mb-1 block text-xs font-medium">{t('actions.confirm_help')}</label>
        <p className="text-xs"><code className="whitespace-pre-wrap break-all select-all">{receipt.preview.confirmation}</code></p>
        <input id={id + '-confirm'} className={field} value={state.confirmation} maxLength={80}
          autoComplete="off" spellCheck={false} onChange={event => controller.confirmText(event.target.value)} />
        <button type="submit" className={button + ' mt-2'} disabled={state.confirmation !== receipt.preview.confirmation}>{t('actions.confirm')}</button>
      </form> : null}
    </div> : null}
    {state.stage !== 'retired' && state.stage !== 'access-changed' ? <form className="mt-3 space-y-2" onSubmit={event => {
      event.preventDefault(); void controller.recover(lookupId)
    }}>
      {!state.requestId ? <>
        <label htmlFor={id + '-lookup'} className="block text-xs font-medium">{t('actions.lookup')}</label>
        <input id={id + '-lookup'} className={field} disabled={busy} value={lookup} maxLength={36} autoComplete="off"
          spellCheck={false} onChange={event => setLookup(event.target.value)} />
      </> : null}
      <button type="submit" disabled={busy || !lookupId.trim()} className={button}>{t('actions.check_status')}</button>
    </form> : null}
    {state.stage === 'ready' && state.executionPossible ? <p className="text-xs">{t('actions.pending_recovery')}</p> : null}
    {state.requestId && !busy && !state.executionPossible && !['access-changed', 'retired'].includes(state.stage) ? <button type="button"
      className={button + ' mt-3'} onClick={() => { setLookup(''); controller.newIntent() }}>
      {t(['ready', 'unknown'].includes(state.stage) ? 'actions.discard_preview' : 'actions.new_action')}
    </button> : null}
  </section>
}
