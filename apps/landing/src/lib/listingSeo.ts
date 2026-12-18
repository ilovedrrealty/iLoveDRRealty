export type ListingSeoInput = {
  title?: string | null
  description?: string | null
  type?: string | null
  transaction?: string | null
  price?: number | string | null
  currency?: string | null
  construction_status?: string | null
  location?: string | null
  images?: string[] | null
  share_image_url?: string | null
  bedrooms?: number | null
  area_sqft?: number | null
}

const TITLE_MAX = 60
const DESCRIPTION_MAX = 155

function plainText(value: string | null | undefined): string {
  return (value || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/\s+/g, ' ')
    .trim()
}

function labelType(type?: string | null): string {
  const raw = (type || 'Property').replace(/[_-]+/g, ' ').trim() || 'Property'
  return raw.replace(/\p{L}[\p{L}\p{N}]*/gu, word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
}

function salePrice(listing: ListingSeoInput): { currency: 'USD' | 'DOP'; price: number } | null {
  const construction = listing.construction_status?.trim().toLowerCase().replace(/[\s-]+/g, '_')
  const price = Number(listing.price)
  if (construction === 'pre_construction' || construction === 'under_construction' || !Number.isFinite(price) || price <= 0) return null
  return { price, currency: listing.currency?.toUpperCase() === 'DOP' ? 'DOP' : 'USD' }
}

function formatPrice(price: number): string {
  const digits = Number.isInteger(price) ? 0 : 2
  return price.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** Removes partner codes such as "GC 2151" from a public heading. */
export function listingHeading(title: string): string {
  return title
    .replace(/\((?:gc|ref|id|code)\s*[-#:]*\s*\d+\)/gi, ' ')
    .replace(/\bgc\s*[-#:]*\s*\d+\b/gi, ' ')
    .replace(/\s+[·|]\s*(?:gc\s*)?\d{3,}\s*$/gi, ' ')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([,.;:])/g, '$1')
    .replace(/^[,.\s]+|[\s,.;:·|—–-]+$/g, '')
    .trim()
}

export function listingMetaTitle(listing: ListingSeoInput): string {
  const rent = listing.transaction === 'rent'
  const type = labelType(listing.type)
  const area = (listing.location || 'Dominican Republic').replace(/\s+/g, ' ').trim()
  const terms = salePrice(listing)
  const priceLabel = terms ? `${terms.currency === 'DOP' ? 'RD$' : 'US$'}${formatPrice(terms.price)}${rent ? '/mo' : ''}` : ''
  const beds = listing.bedrooms && listing.bedrooms > 0 ? `${listing.bedrooms} bd` : ''
  const tail = [beds, priceLabel].filter(Boolean).join(' | ')
  const suffix = tail ? ` | ${tail}` : ''
  const verb = rent ? 'for Rent' : 'for Sale'
  const build = (name: string) => `${type} ${verb} in ${name}, DR${suffix}`
  let name = area
  let title = build(name)
  if (title.length <= TITLE_MAX) return title
  const words = name.split(/\s+/)
  while (words.length > 1 && build(words.join(' ')).length > TITLE_MAX) words.pop()
  name = words.join(' ')
  title = build(name)
  while (title.length > TITLE_MAX && name.length > 1) {
    name = name.slice(0, -1).trimEnd()
    title = build(name)
  }
  if (title.length <= TITLE_MAX) return title
  const room = TITLE_MAX - suffix.length
  const head = `${type} ${verb} in ${area}, DR`.slice(0, Math.max(0, room)).trimEnd()
  title = `${head}${suffix}`
  return title.length <= TITLE_MAX ? title : (suffix.trim() || title).slice(0, TITLE_MAX)
}

function firstSentence(value: string | null | undefined): string {
  const text = plainText(value)
  if (!text) return ''
  const match = text.match(/^.{1,180}?[.!?]/)
  return (match ? match[0] : text).trim()
}

export function listingMetaDescription(listing: ListingSeoInput): string {
  const type = labelType(listing.type).toLowerCase()
  const area = (listing.location || 'the Dominican Republic').replace(/\s+/g, ' ').trim()
  const beds = listing.bedrooms && listing.bedrooms > 0 ? `${listing.bedrooms} bed ` : ''
  const size = listing.area_sqft && listing.area_sqft > 0
    ? `${Math.round(listing.area_sqft).toLocaleString('en-US')} sq ft`
    : ''
  const lead = `${beds}${type} in ${area}, Dominican Republic${size ? `, ${size}` : ''}.`
  const sentence = firstSentence(listing.description)
  const tail = ' Verified listing, bilingual support.'
  const full = `${lead}${sentence ? ` ${sentence}` : ''}${tail}`
  if (full.length <= DESCRIPTION_MAX) return full
  const budget = DESCRIPTION_MAX - lead.length - tail.length - 1
  if (sentence && budget >= 24) {
    const clip = sentence.slice(0, budget).replace(/\s+\S*$/, '').replace(/[.\s]+$/, '')
    const next = `${lead} ${clip}.${tail}`
    if (next.length <= DESCRIPTION_MAX) return next
  }
  const shorter = `${lead}${tail}`
  return shorter.length <= DESCRIPTION_MAX ? shorter : shorter.slice(0, DESCRIPTION_MAX).trimEnd()
}

export function listingSourceWords(description: string | null | undefined): number {
  const words = plainText(description).match(/[\p{L}\p{N}]+/gu)
  return words ? new Set(words.map(word => word.toLowerCase())).size : 0
}

export function listingNoindex(listing: ListingSeoInput): boolean {
  const hasPhoto = (listing.images?.length ?? 0) > 0 || Boolean(listing.share_image_url)
  return !hasPhoto || listingSourceWords(listing.description) < 100
}

export function listingSupportCopy(description: string | null | undefined): string[] {
  const source = plainText(description)
  const support = [
    'This property listing is published by I Love DR Realty. The team started in Cabarete, Dominican Republic, at El Kaoba Hotel & Residence, and helps buyers, sellers and renters in English and Spanish.',
    'Every listing on the platform is reviewed by the admin team before it goes live. Prices are subject to change, so the team confirms the current details with you before you decide.',
    'Foreign buyers can generally purchase property in the Dominican Republic without residency. A purchase does not grant residence or extend a visitor stay. Americans can generally acquire Dominican real estate, subject to applicable law and the rights attached to the particular parcel.',
    'Law 16-95 establishes national treatment for foreign investment, subject to its exceptions and other applicable laws. Have independent counsel verify the title, access, zoning and coastal restrictions, and review the contract in English and Spanish before you pay a deposit.',
    'The general transfer charge is 3%. Budget separately for attorney fees, notary fees and registration, and read the closing costs guide before you rely on any example. The ROI calculator models rent, vacation rental and flip scenarios and shows a 5-year cash flow projection from the numbers you enter. It does not promise a return.',
    'You can call (809) 610-8094 or message the team on WhatsApp. Area guides for Cabarete, Sosúa, Puerto Plata, Samaná, Las Terrenas, Santiago and Punta Cana link to current search results.',
  ]
  return source ? [source, ...support] : support
}

export function addressRegionFor(location: string | null | undefined): string | undefined {
  const key = (location || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
  if (!key) return undefined
  if (['cabarete', 'sosua', 'puerto plata', 'playa dorada', 'costambar', 'cofresi'].some(name => key.includes(name))) return 'Puerto Plata'
  if (key.includes('punta cana') || key.includes('cap cana') || key.includes('bavaro') || key.includes('uvero alto')) return 'La Altagracia'
  if (key.includes('samana') || key.includes('las terrenas') || key.includes('las galeras')) return 'Samaná'
  if (key.includes('santiago')) return 'Santiago'
  return undefined
}
