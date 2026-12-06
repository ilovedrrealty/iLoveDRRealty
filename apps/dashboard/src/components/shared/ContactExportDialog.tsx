import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { isAxiosError } from 'axios'
import { ProfessionalDialog } from './ProfessionalDialog'
import { professionalButton, professionalPrimary } from './ProfessionalFields'
import { CONTACT_EXPORT_LIMIT, CONTACT_EXPORT_SELECTION_LIMIT, ContactExportError, contactExportCSV, type ContactExportColumn, type ContactExportRequest, type ContactExportRow } from '../../lib/contactExport'

export function ContactExportActions({ selectedIds, visibleIds, onSelection, total, columns, contextKey, filename, load, onAccessLost }: {
  selectedIds: string[]; visibleIds: string[]; onSelection: (ids: string[]) => void; total: number; columns: ContactExportColumn[];
  contextKey: string; filename: 'professionals' | 'trade-contacts'; load: (request: ContactExportRequest) => Promise<ContactExportRow[]>; onAccessLost: () => void
}) {
  const { t } = useTranslation('professionals', { keyPrefix: 'contact_export' })
  const [open, setOpen] = useState(false), [scope, setScope] = useState<'selected' | 'filtered'>('selected')
  const [fields, setFields] = useState(() => columns.map(column => column.key))
  const [busy, setBusy] = useState(false), [count, setCount] = useState(0), [issue, setIssue] = useState(''), [done, setDone] = useState(false)
  const current = useRef<AbortController | null>(null)
  const close = () => { current.current?.abort(); current.current = null; setOpen(false); setBusy(false) }
  useEffect(() => { close(); setIssue(''); setDone(false); return () => { current.current?.abort(); current.current = null } }, [contextKey])
  async function download() {
    if (current.current || !fields.length || scope === 'selected' && !selectedIds.length || scope === 'filtered' && (!total || total > CONTACT_EXPORT_LIMIT)) return
    const controller = new AbortController(); current.current = controller
    const timer = setTimeout(() => controller.abort(), 120000)
    setBusy(true); setCount(0); setIssue(''); setDone(false)
    try {
      const rows = await load({ scope, ids: [...selectedIds], signal: controller.signal, progress: value => { if (!controller.signal.aborted && current.current === controller) setCount(value) } })
      if (controller.signal.aborted || current.current !== controller) return
      const csv = contactExportCSV(rows, columns.filter(column => fields.includes(column.key)))
      const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
      try {
        const anchor = document.createElement('a'); anchor.href = url; anchor.download = `${filename}-${new Date().toISOString().slice(0, 10)}.csv`
        document.body.appendChild(anchor); anchor.click(); anchor.remove()
      } finally { setTimeout(() => URL.revokeObjectURL(url), 1000) }
      setDone(true)
    } catch (error) {
      if (controller.signal.aborted || current.current !== controller) return
      if (isAxiosError(error) && [401, 403].includes(error.response?.status ?? 0)) { onSelection([]); close(); onAccessLost(); return }
      setIssue(error instanceof ContactExportError ? error.code : 'failed')
    } finally { clearTimeout(timer); if (current.current === controller) { current.current = null; setBusy(false); if (controller.signal.aborted) setIssue('canceled') } }
  }
  const allVisible = visibleIds.length > 0 && visibleIds.every(id => selectedIds.includes(id))
  return <div className="flex min-w-0 flex-wrap items-center gap-3">
    <button type="button" className={professionalButton} onClick={() => { setScope(selectedIds.length ? 'selected' : 'filtered'); setIssue(''); setDone(false); setOpen(true) }} disabled={!total}>{t('open')}</button>
    <button type="button" className={professionalButton} disabled={!visibleIds.length} onClick={() => onSelection(allVisible ? selectedIds.filter(id => !visibleIds.includes(id)) : [...new Set([...selectedIds, ...visibleIds])].slice(0, CONTACT_EXPORT_SELECTION_LIMIT))}>{t(allVisible ? 'uncheck_page' : 'check_page')}</button>
    <p className="text-sm text-ink2">{t('selected', { count: selectedIds.length, limit: CONTACT_EXPORT_SELECTION_LIMIT })}</p>
    {!!selectedIds.length && <button type="button" className="text-sm font-semibold underline" onClick={() => onSelection([])}>{t('clear')}</button>}
    {open && <ProfessionalDialog title={t('title')} closeLabel={t('close')} onClose={close}>
      <div className="space-y-5">
        <p className="text-sm text-ink2">{t('help')}</p>
        <fieldset disabled={busy} className="space-y-3"><legend className="mb-2 font-semibold">{t('scope')}</legend>
          <label className="flex items-start gap-2 text-sm"><input type="radio" name="contact-export-scope" checked={scope === 'selected'} disabled={!selectedIds.length} onChange={() => setScope('selected')} /><span>{t('selected_scope', { count: selectedIds.length })}</span></label>
          <label className="flex items-start gap-2 text-sm"><input type="radio" name="contact-export-scope" checked={scope === 'filtered'} disabled={!total || total > CONTACT_EXPORT_LIMIT} onChange={() => setScope('filtered')} /><span>{t('filtered_scope', { count: total })}</span></label>
        </fieldset>
        {total > CONTACT_EXPORT_LIMIT && <p role="status" className="text-sm">{t('filter_limit', { limit: CONTACT_EXPORT_LIMIT })}</p>}
        <fieldset disabled={busy} className="grid gap-3 sm:grid-cols-2"><legend className="mb-3 font-semibold">{t('columns')}</legend>{columns.map(column => <label key={column.key} className="flex items-start gap-2 text-sm"><input type="checkbox" checked={fields.includes(column.key)} onChange={event => setFields(previous => event.target.checked ? [...previous, column.key] : previous.filter(key => key !== column.key))} /><span>{column.label}</span></label>)}</fieldset>
        {busy && <p role="status" className="text-sm">{t('loading', { count })}</p>}
        {issue && <p role="alert" className="text-sm text-red-800">{t(`errors.${issue}`)}</p>}
        {done && <p role="status" className="text-sm">{t('ready')}</p>}
        <div className="flex flex-wrap gap-3"><button type="button" className={professionalPrimary} onClick={() => void download()} disabled={busy || !fields.length || scope === 'selected' && !selectedIds.length || scope === 'filtered' && (!total || total > CONTACT_EXPORT_LIMIT)}>{t('download')}</button><button type="button" className={professionalButton} onClick={close}>{t(busy ? 'cancel' : 'close')}</button></div>
      </div>
    </ProfessionalDialog>}
  </div>
}
