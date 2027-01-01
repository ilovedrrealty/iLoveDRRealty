import { useEffect, useState } from 'react'
import { ClipboardList, Plus, Search } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { getRealtorLeads, updateRealtorLeadStatus, type Lead } from '../../api/leads'
import { FilterPills } from '../admin/shared'
import { LeadDetailPanel } from '../../components/admin/LeadDetailPanel'
import { SellerValuationLead } from '../shared/SellerValuationLead'
import { parsePhone } from '../../utils/phone'
import type { UserInfo } from '../../lib/auth'

const TONE = '#1f7a3d'

const TYPE_LABEL: Record<string, string> = {
  property_inquiry: 'Inquiry',
  booking:          'Booking',
  buyer_interest:   'Buyer',
  seller_interest:  'Seller',
  rental_interest:  'Renter',
}

const TYPE_COLOR: Record<string, string> = {
  property_inquiry: '#1f7a3d',
  booking:          '#0d9488',
  buyer_interest:   '#e10f1f',
  seller_interest:  '#f0a800',
  rental_interest:  '#006BFF',
}

const STATUS_LABEL: Record<string, string> = {
  new:       'New',
  assigned:  'Assigned',
  schedule:  'Schedule',
  contacted: 'Contacted',
  closed:    'Closed',
}

const STATUS_COLOR: Record<string, string> = {
  new:       '#64748b',
  assigned:  '#0d9488',
  schedule:  '#006BFF',
  contacted: '#1f7a3d',
  closed:    '#94a3b8',
}

const TYPE_PILLS   = ['All', 'Inquiry', 'Booking', 'Buyer', 'Seller', 'Renter'] as const
const STATUS_PILLS = ['All', 'New', 'Assigned', 'Schedule', 'Contacted', 'Closed'] as const

const TYPE_PILL_MAP: Record<string, string> = {
  Inquiry: 'property_inquiry',
  Booking: 'booking',
  Buyer:   'buyer_interest',
  Seller:  'seller_interest',
  Renter:  'rental_interest',
}
const STATUS_PILL_MAP: Record<string, string> = {
  New: 'new', Assigned: 'assigned', Schedule: 'schedule', Contacted: 'contacted', Closed: 'closed',
}

const COLS    = 'grid-cols-[100px_1fr_1fr_1.2fr_110px]'
const HEADERS = ['Type', 'Contact', 'Property', 'Message', 'Status'] as const

function fmtUserCode(code: string | null): string {
  if (!code) return ''
  return '#' + code.padStart(7, '0')
}

function LeadAvatar({ name, avatarUrl, color }: { name: string; avatarUrl: string | null; color: string }) {
  const [imgError, setImgError] = useState(false)
  if (avatarUrl && !imgError) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setImgError(true)}
        className="w-8 h-8 rounded-full object-cover shrink-0"
      />
    )
  }
  return (
    <div className="w-8 h-8 rounded-full grid place-items-center text-white text-xs font-bold shrink-0" style={{ background: color }}>
      {name[0]?.toUpperCase() ?? '?'}
    </div>
  )
}

const TYPE_KEY: Record<string, string> = {
  property_inquiry: 'inquiry',
  booking:          'booking',
  buyer_interest:   'buyer',
  seller_interest:  'seller',
  rental_interest:  'renter',
}

function fmtRelative(iso: string, t: (key: string, opts?: Record<string, unknown>) => string): string {
  const diff = Date.now() - new Date(iso).getTime()
  const m = Math.floor(diff / 60_000)
  if (m < 1) return t('rel.just_now')
  if (m < 60) return t('rel.mins_ago', { count: m })
  const h = Math.floor(m / 60)
  if (h < 24) return t('rel.hrs_ago', { count: h })
  const d = Math.floor(h / 24)
  if (d < 30) return t('rel.days_ago', { count: d })
  return t('rel.months_ago', { count: Math.floor(d / 30) })
}

function TypeBadge({ type, hasValuationRequest }: { type: string; hasValuationRequest?: boolean }) {
  const { t } = useTranslation('realtor')
  const color = TYPE_COLOR[type] ?? '#64748b'
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold"
      style={{ background: `${color}18`, color }}
    >
      {hasValuationRequest ? t('request_label', { ns: 'seller_valuation' }) : t(`hot_leads.type_${TYPE_KEY[type] ?? type}`, { defaultValue: TYPE_LABEL[type] ?? type })}
    </span>
  )
}

function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation('realtor')
  const color = STATUS_COLOR[status] ?? '#64748b'
  return (
    <span
      className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold"
      style={{ background: `${color}18`, color }}
    >
      {t(`leads_page.status_${status}`, { defaultValue: STATUS_LABEL[status] ?? status })}
    </span>
  )
}

export function RealtorLeads({ go, user, onOpenTransaction }: { go?: (v: string) => void; user?: UserInfo; onOpenTransaction?: (leadId: string) => void }) {
  const { t } = useTranslation('realtor')
  const [leads,        setLeads]        = useState<Lead[]>([])
  const [loading,      setLoading]      = useState(true)
  const [typeFilter,   setTypeFilter]   = useState('All')
  const [statusFilter, setStatusFilter] = useState('All')
  const [query,        setQuery]        = useState('')
  const [selectedLead, setSelectedLead] = useState<Lead | null>(null)
  const [valuationLeadId, setValuationLeadId] = useState<string | null>(null)

  useEffect(() => {
    getRealtorLeads()
      .then(data => setLeads(data))
      .catch(() => {})
      .finally(() => setLoading(false))
  }, [])

  const filtered = leads.filter(l => {
    if (typeFilter   !== 'All' && l.type   !== TYPE_PILL_MAP[typeFilter])     return false
    if (statusFilter !== 'All' && l.status !== STATUS_PILL_MAP[statusFilter]) return false
    if (query.trim()) {
      const q = query.toLowerCase()
      return (
        l.name.toLowerCase().includes(q) ||
        (l.email?.toLowerCase().includes(q) ?? false) ||
        (l.phone?.toLowerCase().includes(q) ?? false) ||
        (l.property_title?.toLowerCase().includes(q) ?? false) ||
        (l.message?.toLowerCase().includes(q) ?? false)
      )
    }
    return true
  })

  const counts = {
    new:       leads.filter(l => l.status === 'new').length,
    assigned:  leads.filter(l => l.status === 'assigned').length,
    contacted: leads.filter(l => l.status === 'contacted').length,
    closed:    leads.filter(l => l.status === 'closed').length,
  }

  function handleStatusUpdate(leadId: string, status: string) {
    const now = new Date().toISOString()
    setLeads(prev => prev.map(l => {
      if (l.id !== leadId) return l
      return {
        ...l,
        status: status as Lead['status'],
        contacted_at: status === 'contacted' ? (l.contacted_at ?? now) : l.contacted_at,
        closed_at:    status === 'closed'    ? (l.closed_at    ?? now) : l.closed_at,
      }
    }))
    setSelectedLead(prev => {
      if (prev?.id !== leadId) return prev
      return {
        ...prev,
        status: status as Lead['status'],
        contacted_at: status === 'contacted' ? (prev.contacted_at ?? now) : prev.contacted_at,
        closed_at:    status === 'closed'    ? (prev.closed_at    ?? now) : prev.closed_at,
      }
    })
  }

  const kpis = [
    { label: t('leads_page.kpi_new'),       value: counts.new,       sub: t('leads_page.kpi_new_sub'),       accent: counts.new > 0 ? '#e10f1f' : undefined as string | undefined },
    { label: t('leads_page.kpi_assigned'),  value: counts.assigned,  sub: t('leads_page.kpi_assigned_sub'),  accent: undefined as string | undefined },
    { label: t('leads_page.kpi_contacted'), value: counts.contacted, sub: t('leads_page.kpi_contacted_sub'), accent: undefined },
    { label: t('leads_page.kpi_closed'),    value: counts.closed,    sub: t('leads_page.kpi_closed_sub'),    accent: undefined },
  ]

  if (valuationLeadId) return <SellerValuationLead leadId={valuationLeadId} onBack={() => setValuationLeadId(null)} />

  return (
    <div className="flex flex-col gap-4">

      {/* KPI cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {loading
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="bg-paper border border-line rounded-xl px-4 py-4 animate-pulse space-y-2">
                <div className="h-2.5 bg-line-soft rounded w-2/3" />
                <div className="h-7 bg-line-soft rounded w-1/2" />
                <div className="h-2.5 bg-line-soft rounded w-3/4" />
              </div>
            ))
          : kpis.map(k => (
              <div key={k.label} className="bg-paper border border-line rounded-xl px-4 py-4">
                <div className="text-[11px] font-bold uppercase tracking-[.07em] text-dim mb-2">{k.label}</div>
                <div
                  className="text-[28px] font-bold leading-none"
                  style={{ color: k.accent ?? 'var(--ink, #1a1e2e)' }}
                >
                  {k.value}
                </div>
                <div className="text-[11px] text-dim mt-1.5 truncate">{k.sub}</div>
              </div>
            ))
        }
      </div>

      {/* Main card */}
      <div className="bg-paper border border-line rounded-2xl overflow-hidden">

        {/* Toolbar */}
        <div className="px-4 sm:px-5.5 py-4 border-b border-line space-y-3">
          <div className="font-sans text-[17px] font-bold text-ink">
            {t('leads_page.title')}
            {!loading && leads.length > 0 && (
              <span className="ml-2 text-[13px] font-normal text-dim">({filtered.length})</span>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {/* Search — left */}
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-line bg-white w-55">
              <Search size={13} className="text-dim shrink-0" />
              <input
                value={query}
                onChange={e => setQuery(e.target.value)}
                placeholder={t('leads_page.search_ph')}
                className="text-[12.5px] border-0 outline-none bg-transparent text-ink placeholder:text-dim flex-1 min-w-0"
              />
            </div>
            {/* Pills — right */}
            <div className="flex items-center gap-3 ml-auto flex-wrap">
              <FilterPills
                options={[...TYPE_PILLS]}
                labels={[t('leads_page.filter_all'), t('leads_page.filter_type_inquiry'), t('leads_page.filter_type_booking'), t('leads_page.filter_type_buyer'), t('leads_page.filter_type_seller'), t('leads_page.filter_type_renter')]}
                value={typeFilter}
                onChange={setTypeFilter}
              />
              <div className="w-px h-4 bg-line shrink-0" />
              <FilterPills
                options={[...STATUS_PILLS]}
                labels={[t('leads_page.filter_all'), t('leads_page.filter_status_new'), t('leads_page.filter_status_assigned'), t('leads_page.filter_status_schedule'), t('leads_page.filter_status_contacted'), t('leads_page.filter_status_closed')]}
                value={statusFilter}
                onChange={setStatusFilter}
              />
            </div>
          </div>
        </div>

        {/* Table header */}
        <div className={`hidden lg:grid ${COLS} gap-3 py-2.5 px-5.5 border-b border-line bg-nav/5`}>
          {[t('leads_page.header_type'), t('leads_page.header_contact'), t('leads_page.header_property'), t('leads_page.header_message'), t('leads_page.header_status')].map((h, i) => (
            <div key={i} className="text-[11px] font-bold text-dim uppercase tracking-[.06em]">{h}</div>
          ))}
        </div>

        {loading ? (
          <>
            <div className="hidden lg:block divide-y divide-line-soft">
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className={`grid ${COLS} gap-3 py-3.5 px-5.5 animate-pulse items-center`}>
                  <div className="h-5 bg-line-soft rounded-full w-16" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 bg-line-soft rounded w-3/4" />
                    <div className="h-2.5 bg-line-soft rounded w-1/2" />
                  </div>
                  <div className="h-3 bg-line-soft rounded w-2/3" />
                  <div className="h-3 bg-line-soft rounded w-4/5" />
                  <div className="h-5 bg-line-soft rounded-full w-16" />
                </div>
              ))}
            </div>
            <div className="lg:hidden divide-y divide-line-soft">
              {Array.from({ length: 4 }).map((_, i) => (
                <div key={i} className="px-4 py-4 flex flex-col gap-2 animate-pulse">
                  <div className="flex items-center justify-between">
                    <div className="h-5 bg-line-soft rounded-full w-16" />
                    <div className="h-3 bg-line-soft rounded w-12" />
                  </div>
                  <div className="space-y-1.5">
                    <div className="h-3.5 bg-line-soft rounded w-1/2" />
                    <div className="h-3 bg-line-soft rounded w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          </>
        ) : filtered.length === 0 ? (
          <div className="py-12 flex flex-col items-center gap-3 text-center px-6">
            <div className="w-11 h-11 rounded-2xl flex items-center justify-center" style={{ background: `${TONE}18` }}>
              <ClipboardList size={20} style={{ color: TONE }} />
            </div>
            <div>
              {query.trim() ? (
                <>
                  <div className="text-[13.5px] font-semibold text-ink mb-0.5">{t('leads_page.no_results_title', { query })}</div>
                  <div className="text-[11.5px] text-dim">{t('leads_page.no_results_sub')}</div>
                </>
              ) : leads.length === 0 ? (
                <>
                  <div className="text-[13.5px] font-semibold text-ink mb-0.5">{t('leads_page.no_leads_title')}</div>
                  <div className="text-[11.5px] text-dim">{t('leads_page.no_leads_sub')}</div>
                  <button
                    onClick={() => go?.('submit-listing')}
                    className="mt-3 flex items-center gap-1.5 py-1.75 px-4 rounded-full text-[12.5px] font-bold cursor-pointer border-0 text-white"
                    style={{ background: TONE }}
                  >
                    <Plus size={13} strokeWidth={2.5} /> {t('leads_page.add_listing')}
                  </button>
                </>
              ) : (
                <>
                  <div className="text-[13.5px] font-semibold text-ink mb-0.5">{t('leads_page.no_match_title')}</div>
                  <div className="text-[11.5px] text-dim">{t('leads_page.no_match_sub')}</div>
                </>
              )}
            </div>
          </div>
        ) : (
          <>
            {/* Desktop table */}
            <div className="hidden lg:block divide-y divide-line-soft">
              {filtered.map(lead => (
                <div
                  key={lead.id}
                  onClick={() => setSelectedLead(lead)}
                  className={`grid ${COLS} gap-3 py-3.5 px-5.5 items-center hover:bg-line-soft/40 transition-colors cursor-pointer`}
                >
                  <div><TypeBadge type={lead.type} hasValuationRequest={lead.has_valuation_request} /></div>
                  <div className="flex items-center gap-2.5 min-w-0">
                    <LeadAvatar name={lead.name} avatarUrl={lead.from_user_avatar_url} color={TYPE_COLOR[lead.type] ?? '#64748b'} />
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-ink truncate">{lead.name}</div>
                      {lead.from_user_code && (
                        <div className="text-[10.5px] font-mono font-semibold" style={{ color: TONE }}>{fmtUserCode(lead.from_user_code)}</div>
                      )}
                      {lead.email && <div className="text-[11px] text-dim truncate">{lead.email}</div>}
                      {!lead.email && !lead.phone && <div className="text-[11px] text-dim truncate">{t('lead_panel.not_provided', { ns: 'admin' })}</div>}
                      {lead.phone && (() => { const ph = parsePhone(lead.phone); return <div className="flex items-center gap-1 text-[11px] text-dim">{ph.country && <img src={`https://flagcdn.com/w20/${ph.country.toLowerCase()}.png`} alt={ph.country} className="w-3.5 h-auto shrink-0 rounded-xs" />}<span className="truncate">{ph.formatted}</span></div> })()}
                    </div>
                  </div>
                  <div className="text-[12.5px] text-ink2 truncate">
                    {lead.property_title ?? <span className="text-dim italic">{t('leads_page.no_property')}</span>}
                  </div>
                  <div className="text-[12px] text-ink2 line-clamp-2">{lead.message ?? '—'}</div>
                  <div className="flex flex-col gap-1">
                    <StatusBadge status={lead.status} />
                    <div className="text-[10.5px] text-dim">{fmtRelative(lead.created_at, t)}</div>
                  </div>
                </div>
              ))}
            </div>

            {/* Mobile cards */}
            <div className="lg:hidden divide-y divide-line">
              {filtered.map(lead => (
                <div
                  key={lead.id}
                  onClick={() => setSelectedLead(lead)}
                  className="px-4 py-4 flex flex-col gap-2 cursor-pointer hover:bg-line-soft/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <TypeBadge type={lead.type} hasValuationRequest={lead.has_valuation_request} />
                    <div className="text-[11px] text-dim">{fmtRelative(lead.created_at, t)}</div>
                  </div>
                  <div className="flex items-center gap-2.5">
                    <LeadAvatar name={lead.name} avatarUrl={lead.from_user_avatar_url} color={TYPE_COLOR[lead.type] ?? '#64748b'} />
                    <div className="min-w-0">
                      <div className="text-[13.5px] font-semibold text-ink truncate">{lead.name}</div>
                      {lead.from_user_code && (
                        <div className="text-[10.5px] font-mono font-semibold" style={{ color: TONE }}>{fmtUserCode(lead.from_user_code)}</div>
                      )}
                      <div className="text-[11.5px] text-dim truncate">{lead.email || (lead.phone ? parsePhone(lead.phone).formatted : t('lead_panel.not_provided', { ns: 'admin' }))}</div>
                    </div>
                  </div>
                  {lead.property_title && (
                    <div className="text-[12px] text-ink2">{lead.property_title}</div>
                  )}
                  {lead.message && (
                    <div className="text-[12px] text-ink2 line-clamp-2">{lead.message}</div>
                  )}
                  <StatusBadge status={lead.status} />
                </div>
              ))}
            </div>
          </>
        )}
      </div>

      <LeadDetailPanel
        allowContactShare={!!user && selectedLead?.assigned_realtor_id === user.id}
        lead={selectedLead}
        allowManualFollowUp={!!user && selectedLead?.assigned_realtor_id === user.id}
        realtors={[]}
        onClose={() => setSelectedLead(null)}
        onAssigned={() => {}}
        onStatusUpdated={handleStatusUpdate}
        allowedStatuses={['contacted', 'closed']}
        updateStatusFn={updateRealtorLeadStatus}
        calendlyUrl={user?.calendly_url ?? undefined}
        onOpenValuation={setValuationLeadId}
        onOpenTransaction={onOpenTransaction && selectedLead?.assigned_realtor_id === user?.id ? onOpenTransaction : undefined}
      />
    </div>
  )
}
