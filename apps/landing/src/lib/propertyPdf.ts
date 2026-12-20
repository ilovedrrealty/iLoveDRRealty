import { calculatePropertyDeal, createDealWorksheet, propertyDealComparisons, propertyFinancingComparisons, propertyDealMetricKeys, type DealContext, type DealWorksheet } from './propertyDeal'
import { roiPdfText, wrapRoiPdfText } from './roiPdf'
import { propertyDealShareUrl } from './propertyDealShare'

export type PropertyPdfKind = 'basic' | 'detailed'
type Translate = (key: string) => string
const text = (value: string) => roiPdfText(value.normalize('NFC')).replace(/[^\x20-\x7e\xa1-\xff]/g, ' ').replace(/\s+/g, ' ').trim()
function active(signal: AbortSignal) { if (signal.aborted) throw new DOMException('Canceled', 'AbortError') }

async function photoJpeg(url: string, signal: AbortSignal): Promise<Uint8Array> {
  const { publicPhoto } = await import('../../../../packages/sharing/shareImage')
  const bitmap = await publicPhoto(url, signal)
  const canvas = document.createElement('canvas')
  try {
    const scale = Math.min(1, 1400 / bitmap.width, 1000 / bitmap.height)
    canvas.width = Math.max(1, Math.round(bitmap.width * scale)); canvas.height = Math.max(1, Math.round(bitmap.height * scale))
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('Photo export unavailable')
    ctx.fillStyle = 'white'; ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob(value => value ? resolve(value) : reject(new Error('Photo export unavailable')), 'image/jpeg', 0.84))
    active(signal)
    return new Uint8Array(await blob.arrayBuffer())
  } finally { bitmap.close(); canvas.width = 1; canvas.height = 1 }
}

/** User-triggered local document. Only currently public listing fields/photos enter either format. */
export async function createPropertyPdf(context: DealContext, kind: PropertyPdfKind, locale: 'en' | 'es', t: Translate,
  signal: AbortSignal, worksheet?: DealWorksheet): Promise<Uint8Array> {
  active(signal)
  if (kind !== 'basic' && kind !== 'detailed' || kind === 'detailed' && (context.photos.length > 60 || context.features.length > 500)
    || worksheet && worksheet.listingId !== context.facts.id) throw new Error('Property PDF unavailable')
  const { PDFDocument, PDFName, PDFString, StandardFonts, rgb } = await import('pdf-lib')
  const pdf = await PDFDocument.create(), regular = await pdf.embedFont(StandardFonts.Helvetica), bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const facts = context.facts, title = facts.title ?? t('types.' + facts.type)
  pdf.setTitle(title + ' | ' + t('pdf.' + kind)); pdf.setAuthor('I Love DR Realty'); pdf.setLanguage(locale)
  const navy = rgb(0, 0.06, 0.18), red = rgb(0.72, 0.03, 0.12), dim = rgb(0.27, 0.34, 0.43)
  const margin = 46, width = 520
  let page = pdf.addPage([612, 792]), cursor = 700
  const draw = (value: string, x: number, y: number, size = 10, heavy = false) => page.drawText(text(value), { x, y, size, font: heavy ? bold : regular, color: heavy ? navy : dim })
  const header = () => { draw('I LOVE DR REALTY', margin, 750, 13, true); draw(t('pdf.' + kind), margin, 730, 10); cursor = 700 }
  const ensure = (height: number) => { if (cursor - height < 62) { page = pdf.addPage([612, 792]); header() } }
  const paragraph = (value: string, size = 10, heavy = false) => {
    const font = heavy ? bold : regular
    for (const line of wrapRoiPdfText(text(value), width, str => font.widthOfTextAtSize(str, size))) {
      ensure(size + 8); draw(line, margin, cursor, size, heavy); cursor -= size + 5
    }
    cursor -= 6
  }
  const section = (value: string) => { ensure(62); cursor -= 8; paragraph(value, 14, true) }
  const row = (label: string, value: string) => paragraph(label + ': ' + value)
  const number = (value: number | null, currency: string | null = null) => value === null ? t('unknown')
    : new Intl.NumberFormat(locale === 'es' ? 'es-DO' : 'en-US', { maximumFractionDigits: 2 }).format(value) + (currency ? ' ' + currency : '')
  header(); paragraph(title, 23, true)
  paragraph([t('types.' + facts.type), t('transactions.' + facts.transaction), facts.area].filter(Boolean).join(' / '))
  for (const rate of facts.rates) row(t('numbers.' + ({ sale_price: 'price', per_month: 'price_per_month', per_day: 'price_per_day' }[rate.basis])), number(rate.amount, facts.currency))
  if (!facts.rates.length) paragraph(t('pdf.price_unavailable'))
  if (context.variablePrice) { paragraph(t('variable_price')); row(t('reported_price'), number(context.numbers.price, facts.currency)) }
  if (context.updatedAt) row(t('updated'), new Date(context.updatedAt).toISOString())
  const summaryKeys = kind === 'basic' ? ['bedrooms', 'bathrooms', 'area_sqft', 'lot_size_sqft'] : Object.keys(context.numbers)
  section(t('facts'))
  const monetary = new Set(['price', 'price_per_month', 'price_per_day', 'hoa_fee', 'association_fee'])
  for (const key of summaryKeys) {
    // Variable development amounts are still reported as unconfirmed values, never modeled as a selected unit price.
    const label = key === 'price' && context.variablePrice ? t('reported_price') : t('numbers.' + key)
    const unit = key === 'deal_discount_value' ? context.discountType === 'pct' ? '%' : context.discountType === 'fixed' ? facts.currency : null
      : monetary.has(key) ? facts.currency : null
    row(label, number(context.numbers[key], unit))
  }
  if (kind === 'detailed') {
    if (context.construction) row(t('construction'), context.construction)
    for (const [key, value] of Object.entries(context.flags)) row(t('flags.' + key), value === null ? t('unknown') : t(value ? 'yes' : 'no'))
    for (const [key, value] of Object.entries(context.details)) row(t('details.' + key), value === null || Array.isArray(value) && !value.length ? t('unknown') : Array.isArray(value) ? value.join(', ') : value)
    if (context.features.length) { section(t('features')); for (const feature of context.features) paragraph(feature) }
    const description = locale === 'es' ? context.descriptionEs ?? context.description : context.description
    if (description) { section(t('description')); paragraph(description) }
  }
  section(t('photos'))
  const photos = kind === 'basic' ? context.photos.slice(0, 1) : context.photos
  if (!photos.length) paragraph(t('pdf.no_photo'))
  let failed = context.unavailablePhotos
  for (let index = 0; index < photos.length; index++) {
    active(signal)
    ensure(kind === 'basic' ? 235 : 270)
    try {
      const bytes = await photoJpeg(photos[index], signal)
      const image = await pdf.embedJpg(bytes)
      const scale = Math.min(width / image.width, 225 / image.height)
      const w = image.width * scale, h = image.height * scale
      page.drawImage(image, { x: margin + (width - w) / 2, y: cursor - h, width: w, height: h })
      cursor -= h + 10
      paragraph(t('photo') + ' ' + (index + 1) + ' / ' + context.photos.length, 9)
    } catch (error) {
      active(signal); failed++; paragraph(t('photo') + ' ' + (index + 1) + ': ' + t('pdf.photo_unavailable'))
    }
  }
  if (failed) row(t('pdf.unavailable_photos'), String(failed))
  if (kind === 'basic' && context.photos.length > 1) paragraph(t('pdf.more_photos'))
  if (kind === 'detailed') {
    const state = worksheet ?? createDealWorksheet(context), { result, missing, projection, projectionMissing } = calculatePropertyDeal(state)
    section(t('analysis_title')); paragraph(t('illustrative')); paragraph(t('currency_rule')); paragraph(t('discount_note'))
    row(t('scenario'), t('scenarios.' + state.scenario)); row(t('currency'), state.currency ?? t('unknown'))
    row(t('financing'), state.financing ? t('financing_types.' + state.financing) : t('unknown'))
    section(t('assumptions'))
    for (const [key, input] of Object.entries(state.inputs)) {
      const amount = number(input.value)
      row(t('fields.' + key), amount + ' - ' + t('sources.' + input.source) + (input.confirmed ? '' : ' - ' + t('confirm_required')))
    }
    paragraph(t('reported_roi_note')); paragraph(t('tax_note')); paragraph(t('formula.' + state.scenario))
    if (missing.length) {
      section(t('missing_title')); paragraph(t('incomplete'))
      for (const key of missing) paragraph(key === 'currency' || key === 'financing' ? t(key) : t('fields.' + key))
    } else if (result) {
      section(t('results'))
      for (const key of propertyDealMetricKeys(state.scenario)) {
        const value = result[key]
        const ratio = ['cashOnCash', 'grossYield', 'capRate', 'returnOnCash', 'effectiveInterestPct'].includes(key)
        row(t('metrics.' + key), number(value, ratio || key === 'simplePaybackYears' ? null : state.currency) + (ratio && value !== null ? '%' : ''))
      }
      if (state.scenario !== 'flip') {
        section(t('projection')); paragraph(t('projection_note'))
        if (projectionMissing.length) paragraph(t('missing_title') + ': ' + projectionMissing.map(key => t('fields.' + key)).join(', '))
        for (const year of projection) {
          paragraph(t('year') + ' ' + year.y, 11, true)
          row(t('metrics.annualGross'), number(year.rent, state.currency)); row(t('projection_expenses'), number(year.exp, state.currency)); row(t('metrics.annualCashFlow'), number(year.net, state.currency))
        }
      }
    }
    section(t('comparison'))
    paragraph(t('comparison_note'))
    for (const comparison of propertyDealComparisons(state)) {
      paragraph(t('scenarios.' + comparison.scenario), 12, true)
      if (!comparison.result) {
        paragraph(t('incomplete'))
        paragraph(comparison.missing.map(key => key === 'currency' || key === 'financing' ? t(key) : t('fields.' + key)).join(', '))
      } else {
        const value = comparison.result
        row(t(comparison.scenario === 'flip' ? 'metrics.profit' : 'metrics.annualCashFlow'), number(comparison.scenario === 'flip' ? value.profit : value.annualCashFlow, state.currency))
        const ratio = comparison.scenario === 'flip' ? value.returnOnCash : value.cashOnCash
        row(t(comparison.scenario === 'flip' ? 'metrics.returnOnCash' : 'metrics.cashOnCash'), number(ratio) + (ratio === null ? '' : '%'))
      }
    }
    section(t('financing_comparison')); paragraph(t('financing_comparison_note'))
    for (const comparison of propertyFinancingComparisons(state)) {
      paragraph(t('financing_cases.' + comparison.key), 11, true)
      if (!comparison.result) paragraph(t('missing_title') + ': ' + comparison.missing.map(key => key === 'currency' || key === 'financing' ? t(key) : t('fields.' + key)).join(', '))
      else {
        const value = comparison.result
        row(t(state.scenario === 'flip' ? 'metrics.profit' : 'metrics.annualCashFlow'), number(state.scenario === 'flip' ? value.profit : value.annualCashFlow, state.currency))
      }
    }
  }
  section(t('pdf.open_listing')); paragraph(facts.url, 9)
  const link = pdf.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [margin, cursor + 4, 566, cursor + 26], Border: [0, 0, 0], A: { S: 'URI', URI: PDFString.of(facts.url) } })
  const listingPage = page, listingLink = pdf.context.register(link)
  page.node.set(PDFName.of('Annots'), pdf.context.obj([listingLink]))
  if (kind === 'detailed') {
    let url: string | null = null
    try { url = propertyDealShareUrl(worksheet ?? createDealWorksheet(context), locale) } catch { /* Invalid assumptions still permit a facts/missing-input report. */ }
    if (url) {
      section(t('reopen_scenario')); paragraph(t('reopen_scenario_note'), 9)
      const restore = pdf.context.obj({ Type: 'Annot', Subtype: 'Link', Rect: [margin, cursor + 4, 566, cursor + 32], Border: [0, 0, 0], A: { S: 'URI', URI: PDFString.of(url) } })
      page.node.set(PDFName.of('Annots'), pdf.context.obj([...(page === listingPage ? [listingLink] : []), pdf.context.register(restore)]))
    }
  }
  const pages = pdf.getPages()
  pages.forEach((item, index) => {
    item.drawText('I LOVE DR REALTY  |  ' + (index + 1) + ' / ' + pages.length, { x: margin, y: 35, size: 8, font: regular, color: red })
  })
  active(signal)
  return pdf.save({ useObjectStreams: false })
}

export function savePropertyPdf(bytes: Uint8Array, id: string, kind: PropertyPdfKind, locale: 'en' | 'es') {
  if (!/^[a-f\d]{8}(?:-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(id) || !['basic', 'detailed'].includes(kind) || !['en', 'es'].includes(locale)) throw new Error('Invalid document name')
  const blob = new Blob([new Uint8Array(bytes).buffer], { type: 'application/pdf' }), url = URL.createObjectURL(blob), anchor = document.createElement('a')
  try { anchor.href = url; anchor.download = `ilovedrrealty-${id}-${kind}-${locale}.pdf`; document.body.appendChild(anchor); anchor.click() }
  finally { anchor.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000) }
}
