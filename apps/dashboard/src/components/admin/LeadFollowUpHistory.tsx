import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ContactHistoryAccessLost, ContactHistoryRejected, getLeadContactHistory, saveLeadContactHistory } from '../../api/leadContactHistory'
import { CONTACT_HISTORY_LIMIT, callOutcomes, contactChannels, contactHistoryIntent, emptyContactHistoryForm,
  messageOutcomes, type ContactAction, type ContactChannel, type ContactDirection, type ContactHistoryForm,
  type ContactHistoryIntent, type ContactHistoryPage, type ContactOutcome } from '../../lib/leadContactHistory'

type Frozen = { leadId: string; intent: ContactHistoryIntent }
const button = 'min-h-11 max-w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-coral disabled:opacity-40'
const field = 'mt-1 min-h-11 w-full min-w-0 rounded-lg border border-line bg-white px-3 py-2 text-sm'

/** A private, explicit staff record; it never sends or imports a conversation. */
export function LeadFollowUpHistory({ targetId, onAccessLost }: { targetId: string; onAccessLost: () => void }) {
  const { t, i18n } = useTranslation('admin', { keyPrefix: 'contact_history' })
  const [openFor, setOpenFor] = useState<string | null>(null), [offset, setOffset] = useState(0), [refresh, setRefresh] = useState(0)
  const [visible, setVisible] = useState(() => typeof document === 'undefined' || document.visibilityState !== 'hidden')
  const [result, setResult] = useState<{ key: string; page: ContactHistoryPage } | null>(null), [readIssue, setReadIssue] = useState(false)
  const [form, setForm] = useState<ContactHistoryForm>(emptyContactHistoryForm), [notice, setNotice] = useState('')
  const [pending, setPending] = useState<Frozen | null>(null), [phase, setPhase] = useState<'idle' | 'saving' | 'uncertain'>('idle')
  const reading = useRef<AbortController | null>(null), writing = useRef<AbortController | null>(null)
  const frozen = useRef<Frozen | null>(null), viewer = useRef<string | null>(null), mounted = useRef(true), accessLost = useRef(onAccessLost)
  const expanded = openFor === targetId, readKey = JSON.stringify([targetId, expanded, visible, offset, refresh])
  const current = useRef({ targetId, expanded, visible, readKey }); current.current = { targetId, expanded, visible, readKey }; accessLost.current = onAccessLost
  const page = result?.key === readKey ? result.page : null, locked = pending?.leadId === targetId
  const displayTime = (value: string) => new Intl.DateTimeFormat(i18n.language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(value))

  function clearAccess() {
    reading.current?.abort(); writing.current?.abort(); reading.current = null; writing.current = null; frozen.current = null; viewer.current = null
    setPending(null); setPhase('idle'); setResult(null); setReadIssue(false); setForm(emptyContactHistoryForm()); setNotice(''); setOpenFor(null)
    accessLost.current()
  }
  useEffect(() => {
    mounted.current = true
    return () => { mounted.current = false; reading.current?.abort(); writing.current?.abort(); frozen.current = null }
  }, [])
  useEffect(() => {
    writing.current?.abort(); writing.current = null; frozen.current = null; viewer.current = null; setPending(null); setPhase('idle')
    setForm(emptyContactHistoryForm()); setNotice(''); setOffset(0); setOpenFor(null)
  }, [targetId])
  useEffect(() => {
    setResult(null); setReadIssue(false)
    if (!expanded || !visible) return
    const controller = new AbortController(); reading.current = controller
    const alive = () => mounted.current && !controller.signal.aborted && reading.current === controller && current.current.readKey === readKey
    getLeadContactHistory(targetId, offset, controller.signal).then(value => {
      if (!alive()) return
      if (viewer.current && viewer.current !== value.viewer_id || frozen.current && frozen.current.intent.expected_actor_id !== value.viewer_id) { clearAccess(); return }
      viewer.current = value.viewer_id; setResult({ key: readKey, page: value })
    }).catch(error => {
      if (!alive()) return
      if (error instanceof ContactHistoryAccessLost) clearAccess()
      else { setResult(null); setReadIssue(true) }
    })
    return () => { controller.abort(); if (reading.current === controller) reading.current = null }
    // This key binds the target, expansion, page and explicit refresh attempt.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [readKey])
  useEffect(() => {
    if (!expanded) return
    const retire = () => {
      reading.current?.abort(); reading.current = null; setResult(null); setReadIssue(false); setNotice('')
      if (frozen.current) {
        writing.current?.abort(); writing.current = null; setPhase('uncertain')
      } else setForm(emptyContactHistoryForm())
    }
    const focus = () => { retire(); setVisible(document.visibilityState !== 'hidden'); setRefresh(value => value + 1) }
    const visibility = () => { retire(); const shown = document.visibilityState !== 'hidden'; setVisible(shown); if (shown) setRefresh(value => value + 1) }
    window.addEventListener('focus', focus); document.addEventListener('visibilitychange', visibility)
    return () => { window.removeEventListener('focus', focus); document.removeEventListener('visibilitychange', visibility) }
  }, [expanded, targetId])

  function toggle() {
    if (frozen.current) return
    reading.current?.abort(); reading.current = null; setResult(null); setReadIssue(false); setNotice('')
    setForm(emptyContactHistoryForm()); setOffset(0); setOpenFor(expanded ? null : targetId)
  }
  function changeChannel(channel: ContactChannel) {
    setForm(value => ({ ...value, channel, action: 'user_reported_contact', outcome: '' })); setNotice('')
  }
  function changeAction(action: ContactAction) {
    setForm(value => ({ ...value, action, direction: action === 'user_reported_contact' ? value.direction : 'outbound', outcome: '' })); setNotice('')
  }
  async function save(record: Frozen) {
    if (writing.current || frozen.current !== record) return
    const controller = new AbortController(); writing.current = controller; setPhase('saving'); setNotice('')
    const alive = () => mounted.current && !controller.signal.aborted && writing.current === controller
      && current.current.targetId === record.leadId && current.current.expanded && current.current.visible && frozen.current === record
    try {
      const saved = await saveLeadContactHistory(record.leadId, record.intent, controller.signal)
      if (!alive()) return
      frozen.current = null; setPending(null); setPhase('idle'); setForm(emptyContactHistoryForm())
      setNotice(saved.replayed ? 'replayed' : 'saved'); setOffset(0); setRefresh(value => value + 1)
    } catch (error) {
      if (!alive()) return
      if (error instanceof ContactHistoryAccessLost) clearAccess()
      else if (error instanceof ContactHistoryRejected) {
        frozen.current = null; setPending(null); setPhase('idle'); setNotice(error.kind)
      } else setPhase('uncertain')
    } finally { if (writing.current === controller) writing.current = null }
  }
  function submit() {
    if (!page || frozen.current) return
    let requestId: string
    try { requestId = crypto.randomUUID() } catch { setNotice('prepare_error'); return }
    const intent = contactHistoryIntent(form, requestId, page.viewer_id)
    if (!intent) { setNotice('invalid'); return }
    const record = { leadId: targetId, intent: Object.freeze({ ...intent }) }
    frozen.current = record; setPending(record); void save(record)
  }
  const actions: ContactAction[] = form.channel === 'call' ? ['user_reported_contact', 'call_requested'] : ['user_reported_contact', 'draft_copied', 'composer_requested']
  const outcomes = form.channel === 'call' ? callOutcomes : messageOutcomes
  return <section aria-label={t('title')} className="min-w-0 space-y-3 border-t border-line pt-4">
    <button type="button" className={button} disabled={!!locked} aria-expanded={expanded} onClick={toggle}>{t(expanded ? 'close' : 'open')}</button>
    {expanded && visible && <>
      <h3 className="font-semibold">{t('title')}</h3><p className="text-xs leading-relaxed text-ink2">{t('scope')}</p>
      <button type="button" className={button} onClick={() => setRefresh(value => value + 1)}>{t('refresh')}</button>
      {readIssue ? <p role="alert">{t('read_error')}</p> : !page ? <p role="status">{t('loading')}</p> : <>
        {!page.items.length ? <p className="text-sm text-ink2">{t(page.total ? 'empty_page' : 'empty')}</p> : <>
          <p role="status" className="text-xs text-ink2">{t('range', { from: page.offset + 1, to: page.offset + page.items.length, total: page.total })}</p>
          <ol className="space-y-3">{page.items.map(event => <li key={event.id} className="min-w-0 space-y-2 rounded-lg border border-line bg-paper2 p-3 text-sm [overflow-wrap:anywhere]">
            <p className="font-semibold">{t(`channels.${event.channel}`)} · {t(`directions.${event.direction}`)} · {t(`actions.${event.action}`)}</p>
            <dl className="space-y-1"><div><dt className="inline font-semibold">{t('activity_time')} </dt><dd className="inline"><time dateTime={event.occurred_at}>{displayTime(event.occurred_at)}</time></dd></div>
              <div><dt className="inline font-semibold">{t('saved_time')} </dt><dd className="inline"><time dateTime={event.created_at}>{displayTime(event.created_at)}</time></dd></div>
              <div><dt className="inline font-semibold">{t('recorded_by')} </dt><dd className="inline">{event.actor_name ?? t('unknown_actor')}</dd></div>
              {event.outcome && <div><dt className="inline font-semibold">{t('outcome')} </dt><dd className="inline">{t(`outcomes.${event.outcome}`)}</dd></div>}</dl>
            {event.note && <p className="whitespace-pre-wrap">{event.note}</p>}
          </li>)}</ol>
        </>}
        {(page.total > CONTACT_HISTORY_LIMIT || page.offset > 0) && <nav aria-label={t('pages')} className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={!offset} onClick={() => setOffset(value => Math.max(0, value - CONTACT_HISTORY_LIMIT))}>{t('previous')}</button>
          <button type="button" className={button} disabled={offset + CONTACT_HISTORY_LIMIT >= page.total || offset + CONTACT_HISTORY_LIMIT > 1000000} onClick={() => setOffset(value => value + CONTACT_HISTORY_LIMIT)}>{t('next')}</button>
        </nav>}
      </>}
      {page && <div className="min-w-0 space-y-3 rounded-lg border border-line bg-white p-3">
        <h4 className="font-semibold">{t('record_title')}</h4><p className="text-xs leading-relaxed text-ink2">{t('record_help')}</p>
        <fieldset disabled={!!locked} className="min-w-0 space-y-3">
          <label className="block text-sm">{t('channel')}<select className={field} value={form.channel} onChange={event => changeChannel(event.target.value as ContactChannel)}>{contactChannels.map(value => <option key={value} value={value}>{t(`channels.${value}`)}</option>)}</select></label>
          <label className="block text-sm">{t('action')}<select className={field} value={form.action} onChange={event => changeAction(event.target.value as ContactAction)}>{actions.map(value => <option key={value} value={value}>{t(`actions.${value}`)}</option>)}</select></label>
          {form.action === 'user_reported_contact' && <>
            <label className="block text-sm">{t('direction')}<select className={field} value={form.direction} onChange={event => setForm(value => ({ ...value, direction: event.target.value as ContactDirection }))}><option value="outbound">{t('directions.outbound')}</option><option value="inbound">{t('directions.inbound')}</option></select></label>
            <label className="block text-sm">{t('outcome_optional')}<select className={field} value={form.outcome} onChange={event => setForm(value => ({ ...value, outcome: event.target.value as ContactOutcome | '' }))}><option value="">{t('no_outcome')}</option>{outcomes.map(value => <option key={value} value={value}>{t(`outcomes.${value}`)}</option>)}</select></label>
          </>}
          <label className="block text-sm">{t('activity_time')}<input type="datetime-local" className={field} value={form.occurredLocal} onChange={event => setForm(value => ({ ...value, occurredLocal: event.target.value }))} /></label>
          <label className="block text-sm">{t('note')}<textarea className={field + ' min-h-28'} maxLength={2000} value={form.note} onChange={event => setForm(value => ({ ...value, note: event.target.value }))} /><span className="mt-1 block text-xs text-ink2">{t('note_help')}</span></label>
        </fieldset>
        {phase === 'saving' ? <p role="status">{t('saving')}</p> : phase === 'uncertain' ? <div role="alert" className="space-y-2"><p>{t('uncertain')}</p>
          <button type="button" className={button} onClick={() => { if (frozen.current) void save(frozen.current) }}>{t('retry_same')}</button></div> : <div className="flex flex-wrap gap-2">
          <button type="button" className={button} disabled={!page} onClick={submit}>{t('save')}</button>
          <button type="button" className={button} onClick={() => { setForm(emptyContactHistoryForm()); setNotice('canceled') }}>{t('cancel')}</button>
        </div>}
        {notice && <p role={['invalid', 'conflict', 'prepare_error'].includes(notice) ? 'alert' : 'status'}>{t(notice)}</p>}
      </div>}
    </>}
  </section>
}
