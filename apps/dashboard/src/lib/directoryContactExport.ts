import { getProfessional, getProfessionals } from '../api/professionals'
import { getTradeContact, listTradeContacts, TRADE_CONTACT_PAGE_SIZE, type TradeContact, type TradeContactFilters } from '../api/tradeContacts'
import { professionalLabel, professionalOptionLabels, professionalServiceLabels, type ProfessionalOptions, type PublicProfessional } from '../../../../packages/professionals/src'
import { collectContactExport, type ContactExportRequest, type ContactExportRow } from './contactExport'

export const professionalExportFields = ['business_name', 'contact_name', 'categories', 'service_areas', 'languages', 'description', 'phone', 'email', 'whatsapp', 'website'] as const
export const tradeExportFields = ['name', 'category', 'subtype', 'province', 'locality', 'service_area', 'contact_name', 'contact_title', 'phone', 'email', 'website', 'address', 'postal_code', 'source_authority', 'source_url', 'verified_on', 'verification_status'] as const

/** Allowlisted public-consented projection; never use the Admin professional draft API. */
export function professionalExportRow(profile: PublicProfessional, options: ProfessionalOptions, language: string): ContactExportRow {
  return { id: profile.id, values: {
    business_name: profile.business_name, contact_name: profile.contact_name,
    categories: professionalServiceLabels(profile, options.categories, language).join(' · '),
    service_areas: professionalOptionLabels(profile.service_area_ids, options.areas, language).join(' · '),
    languages: professionalOptionLabels(profile.languages, options.languages, language).join(' · '),
    description: professionalLabel(profile.descriptions, language), phone: profile.public_phone, email: profile.public_email,
    whatsapp: profile.public_whatsapp, website: profile.website_url,
  } }
}

/** Admin directory contacts only. Private account owners and arbitrary source notes are excluded. */
export function tradeContactExportRow(entry: TradeContact): ContactExportRow {
  return { id: entry.id, values: Object.fromEntries(tradeExportFields.map(field => [field, entry[field] ?? ''])) }
}

export function exportProfessionals(request: ContactExportRequest, filters: Parameters<typeof getProfessionals>[0], options: ProfessionalOptions, language: string) {
  return collectContactExport(request, 24,
    async (offset, signal) => { const next = await getProfessionals({ ...filters, limit: 24, offset }, signal); return { total: next.total, items: next.items.map(profile => professionalExportRow(profile, options, language)) } },
    async (id, signal) => professionalExportRow(await getProfessional(id, signal), options, language))
}

export function exportTradeContacts(request: ContactExportRequest, filters: TradeContactFilters) {
  return collectContactExport(request, TRADE_CONTACT_PAGE_SIZE,
    async (offset, signal) => { const next = await listTradeContacts(filters, offset, signal); return { total: next.total, items: next.items.map(tradeContactExportRow) } },
    async (id, signal) => tradeContactExportRow(await getTradeContact(id, signal)))
}
