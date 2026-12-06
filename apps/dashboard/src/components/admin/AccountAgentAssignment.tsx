import { useId, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useTranslation } from 'react-i18next'
import { UserCheck } from 'lucide-react'
import type { AdminAgent } from '../../api/admin'
import { assignAccountAgent, getAdminAccountAssignment } from '../../api/accountAssignment'
import { AccountAssignmentController, type AccountAssignmentCurrent } from '../../lib/accountAssignment'
import { agentChoiceLabel } from '../../lib/agentChoices'

export function AccountAgentAssignment({ targetId, agents, onCurrent }: {
  targetId: string; agents: AdminAgent[]; onCurrent: (value: AccountAssignmentCurrent) => void
}) {
  const { t } = useTranslation('admin'), inputId = useId()
  const callback = useRef(onCurrent); callback.current = onCurrent
  const [controller] = useState(() => new AccountAssignmentController(targetId,
    { read: getAdminAccountAssignment, write: assignAccountAgent }, value => callback.current(value)))
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot, controller.getSnapshot)
  useLayoutEffect(() => {
    controller.start()
    window.addEventListener('ildr:before-dashboard-navigation', controller.retire)
    return () => { controller.dispose(); window.removeEventListener('ildr:before-dashboard-navigation', controller.retire) }
  }, [controller])
  const current = state.targetId === targetId ? state.current : null
  const busy = state.stage === 'saving' || state.stage === 'reading'
  const writable = current && ['ready', 'saved'].includes(state.stage) && ['buyer', 'owner', 'admin'].includes(current.role)
  const refreshable = ['inactive', 'read_failed', 'saved_unverified', 'unconfirmed', 'refused'].includes(state.stage)
  const labels = { admin: t('agent_choices.role_admin'), realtor: t('agent_choices.role_realtor') }
  return <section aria-label={t('agent_choices.assigned_agent')} aria-busy={busy} className="min-w-0 space-y-3">
    <h3 className="flex items-center gap-1.5 text-[10.5px] font-bold uppercase tracking-widest text-dim"><UserCheck size={11} aria-hidden="true" />{t('agent_choices.assigned_agent')}</h3>
    {current ? <p className="break-words text-sm font-semibold text-ink">{current.realtorId ? current.realtorName || t('agent_choices.unavailable_current') : t('agent_choices.none')}</p> : null}
    <p role={['denied', 'read_failed', 'saved_unverified', 'unconfirmed', 'refused'].includes(state.stage) ? 'alert' : 'status'} className="text-xs leading-relaxed text-ink2">{t(`assignment_refresh.${state.stage === 'retired' && state.outcome === 'unknown' ? 'unconfirmed' : state.stage}`)}</p>
    {state.stage !== 'denied' && state.stage !== 'retired' ? <>
      <label htmlFor={inputId} className="block text-xs font-semibold text-ink2">{t('agent_choices.assigned_agent')}</label>
      <div className="flex min-w-0 flex-wrap gap-2">
        <select id={inputId} value={state.selected} onChange={event => controller.choose(event.target.value)} disabled={!writable}
          className="min-h-11 min-w-0 flex-1 rounded-lg border border-line bg-white px-3 py-2 text-[13px] text-ink disabled:opacity-60">
          <option value="">{t('agent_choices.none')}</option>
          {state.selected && !agents.some(agent => agent.id === state.selected) ? <option value={state.selected}>{current?.realtorName || t('agent_choices.unavailable_current')}</option> : null}
          {agents.map(agent => <option key={agent.id} value={agent.id}>{agentChoiceLabel(agent, labels)}</option>)}
        </select>
        <button type="button" onClick={() => void controller.save()} disabled={!writable || state.selected === (current?.realtorId ?? '')}
          className="min-h-11 rounded-lg border-0 bg-[#1f7a3d] px-4 py-2 text-[13px] font-semibold text-white cursor-pointer disabled:opacity-40">{t('agent_choices.assign')}</button>
      </div>
      {refreshable ? <button type="button" disabled={busy} onClick={() => void controller.refresh()} className="min-h-11 rounded-lg border border-line bg-white px-3 py-2 text-xs font-semibold text-ink2 cursor-pointer">{t('assignment_refresh.refresh')}</button> : null}
    </> : null}
  </section>
}
