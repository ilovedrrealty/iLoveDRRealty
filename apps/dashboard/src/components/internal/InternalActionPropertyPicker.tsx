import { useId, useLayoutEffect, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { internalActionListingsAPI, propertyPickerStatuses } from '../../api/internalActionListings'
import type { PropertyPickerStatus } from '../../api/internalActionListings'
import type { InternalAssistantScope } from '../../lib/internalAssistant'
import { internalAssistantScopeKey } from '../../lib/internalAssistant'
import { bindPropertyPickerLifecycle, InternalActionPropertyPicker as PropertyPickerController } from '../../lib/internalActionPropertyPicker'

const button = 'rounded-lg border border-line bg-white px-3 py-2 text-xs font-semibold cursor-pointer disabled:cursor-default disabled:opacity-50'
const field = 'w-full min-w-0 rounded-lg border border-line bg-white px-2.5 py-2 text-sm text-ink disabled:opacity-60'
export default function InternalActionPropertyPicker({ scope, target, disabled, onSelect, onAccessChanged }: {
  scope: InternalAssistantScope; target: string; disabled: boolean; onSelect: (id: string) => void; onAccessChanged: () => void
}) {
  const { t } = useTranslation('internal_assistant'), id = useId()
  // The parent keys this component by actor/workspace/action. onSelect belongs to that same action controller.
  const [controller] = useState(() => new PropertyPickerController(internalActionListingsAPI, scope, onSelect, undefined, onAccessChanged))
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  const current = snapshot.scope === internalAssistantScopeKey(scope)
  useLayoutEffect(() => {
    controller.activate(scope)
    return bindPropertyPickerLifecycle(controller, window, document)
  }, [controller, scope.userId, scope.role, scope.workspace])
  if (!current || scope.role !== 'admin' || ['retired', 'access-changed'].includes(snapshot.stage)) {
    return <p role="status" className="text-xs">{t('picker.states.access-changed')}</p>
  }
  const busy = snapshot.stage === 'loading' || snapshot.stage === 'waiting'
  const selected = snapshot.selected?.id === target ? snapshot.selected : null
  return <fieldset className="min-w-0 space-y-3 rounded-lg border border-line p-3" disabled={disabled}>
    <legend className="px-1 text-xs font-semibold">{t('picker.title')}</legend>
    <p className="m-0 text-xs leading-relaxed">{t('picker.help')}</p>
    <label htmlFor={id + '-query'} className="block text-xs font-medium">{t('picker.search')}</label>
    <input id={id + '-query'} className={field} type="search" autoComplete="off" maxLength={120}
      value={snapshot.query} onChange={event => controller.change(event.target.value)}
      onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); controller.retry() } }} />
    <label htmlFor={id + '-status'} className="block text-xs font-medium">{t('picker.status')}</label>
    <select id={id + '-status'} className={field} value={snapshot.status}
      onChange={event => controller.change(snapshot.query, event.target.value as PropertyPickerStatus)}>
      {propertyPickerStatuses.map(status => <option key={status} value={status}>{t(status === 'all' ? 'picker.all' : 'actions.statuses.' + status)}</option>)}
    </select>
    <div className="flex flex-wrap gap-2">
      <button type="button" className={button} disabled={busy} onClick={controller.browse}>{t('picker.browse')}</button>
      {snapshot.stage === 'unavailable' ? <button type="button" className={button} onClick={controller.retry}>{t('picker.retry')}</button> : null}
    </div>
    <p className="m-0 text-xs" role="status" aria-live="polite">{snapshot.stage === 'ready'
      ? t(snapshot.total ? 'picker.results' : 'picker.empty', { total: snapshot.total, page: snapshot.page })
      : t('picker.states.' + snapshot.stage)}</p>
    {snapshot.stage === 'ready' ? <>
      <ul className="m-0 list-none space-y-2 p-0" aria-label={t('picker.results_label')}>
        {snapshot.items.map(item => <li key={item.id}>
          <button type="button" className={button + ' w-full text-left'} aria-pressed={selected?.id === item.id}
            onClick={() => controller.choose(item.id)}>
            <span className="block break-words">{item.title}</span>
            <span className="mt-1 block break-words font-normal">{item.location} · {t('actions.statuses.' + item.status)}</span>
            <code className="mt-1 block break-all font-normal">{item.id}</code>
          </button>
        </li>)}
      </ul>
      <div className="flex flex-wrap gap-2" aria-label={t('picker.pagination')}>
        <button type="button" className={button} disabled={snapshot.page <= 1}
          onClick={() => controller.page(snapshot.page - 1)}>{t('picker.previous')}</button>
        <button type="button" className={button} disabled={snapshot.page >= Math.min(1000, Math.ceil(snapshot.total / 10))}
          onClick={() => controller.page(snapshot.page + 1)}>{t('picker.next')}</button>
      </div>
    </> : null}
    {selected ? <p className="m-0 break-words text-xs font-semibold">{t('picker.selected')} {selected.title} · {selected.location}</p> : null}
    <details>
      <summary className="cursor-pointer text-xs font-medium">{t('picker.manual')}</summary>
      <label htmlFor={id + '-manual'} className="my-1 block text-xs">{t('actions.target')}</label>
      <input id={id + '-manual'} className={field} maxLength={36} spellCheck={false} autoComplete="off"
        value={target} onChange={event => { controller.manual(); onSelect(event.target.value) }} />
      <p className="mb-0 text-xs">{t('actions.target_help')}</p>
    </details>
    <p className="m-0 text-xs leading-relaxed">{t('picker.confirmation')}</p>
  </fieldset>
}
