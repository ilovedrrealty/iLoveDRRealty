'use client'
import Link from 'next/link'
import { canonicalAreaPath, areaKindLabel, type CanonicalArea } from '../lib/canonicalAreas'
import { useAreaInventory } from '../hooks/useAreaInventory'
import { PROVINCE_PROFILES } from '../data/drProvinceProfiles'
import { PROVINCE_HIGHLIGHTS } from '../data/drProvinceHighlights'

export default function ProvinceInventoryPopover({ area, locale, onExplore, onClose, compact = false }: {
  area: CanonicalArea; locale: 'en' | 'es'; onExplore?: () => void; onClose?: () => void; compact?: boolean
}) {
  const state = useAreaInventory(area), es = locale === 'es', profile = PROVINCE_PROFILES.find(value => value.iso === area.provinceISO)!
  const highlights = PROVINCE_HIGHLIGHTS[area.provinceISO], number = (n: number) => new Intl.NumberFormat(es ? 'es-DO' : 'en-US').format(n)
  return <section data-testid="area-inventory-popover" data-area-id={area.id} data-inventory-state={state.status}
    className={`min-w-0 rounded-2xl border border-white/30 bg-ink text-white shadow-xl ${compact ? 'p-3' : 'p-4'}`} aria-label={`${area.name} · ${es ? 'Inmuebles en venta' : 'Properties for sale'}`}
    onKeyDown={event => { if (event.key === 'Escape' && onClose) { event.stopPropagation(); onClose() } }}>
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[10px] font-semibold uppercase tracking-wide text-white/65">{areaKindLabel(area, locale)}</p><h3 data-testid="area-preview-name" className="mt-1 break-words text-base font-semibold"><span data-testid={area.level === 2 ? 'province-preview-name' : undefined}>{area.name}</span></h3></div>
      {onClose ? <button type="button" onClick={onClose} aria-label={es ? 'Cerrar información del área' : 'Close area information'} className="min-h-9 min-w-9 rounded-lg border border-white/30 focus-visible:outline-2 focus-visible:outline-gold">×</button> : null}</div>
    {compact && area.population !== undefined ? <p className="mt-1 text-[11px] text-white/75">{es ? 'Población2022' : 'Population2022'}: {number(area.population)}</p> : null}
    <div role="status" aria-live="polite" data-testid="area-sale-count" className="mt-2 min-h-6 text-sm font-semibold">
      {state.status === 'ready' && state.value ? `${number(state.value.total)} ${es ? 'inmuebles en venta' : 'properties for sale'}`
        : state.status === 'error' ? es ? 'Conteo no disponible' : 'Count unavailable' : es ? 'Consultando inmuebles en venta…' : 'Checking properties for sale…'}
    </div>
    {state.status === 'error' ? <button type="button" onClick={state.retry} className="mt-2 min-h-10 rounded-lg border border-white/30 px-3 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-gold">{es ? 'Reintentar conteo' : 'Retry count'}</button> : null}
    {compact ? <p data-testid="area-public-coverage" className="mt-1 text-[10px] text-white/75">{es ? 'Área registrada o ubicación pública revisada.' : 'Recorded area or reviewed public map location.'}{state.status === 'ready' && state.value ? <span data-testid="area-count-freshness"> · {new Intl.DateTimeFormat(es ? 'es-DO' : 'en-US', { hour: '2-digit', minute: '2-digit' }).format(state.value.checkedAt)}</span> : null}</p>
      : <p data-testid="area-public-coverage" className="mt-2 text-[11px] leading-relaxed text-white/70">{es ? 'Incluye anuncios por su área registrada o una ubicación pública revisada. Las ubicaciones exactas solo aparecen cuando son públicas. No se asignan áreas no reconocidas. Los resultados se actualizan al abrirlos.' : 'Includes listings by their recorded area or a reviewed public map location. Exact map locations appear only when public. Unrecognized area labels are not assigned. Results refresh when opened.'}</p>}
    {!compact && state.status === 'ready' && state.value ? <p data-testid="area-count-freshness" className="mt-1 text-[10px] text-white/60">{es ? 'Consultado ' : 'Checked '}{new Intl.DateTimeFormat(es ? 'es-DO' : 'en-US', { hour: '2-digit', minute: '2-digit' }).format(state.value.checkedAt)}{es ? '; el inventario puede cambiar.' : '; inventory can change.'}</p> : null}
    <Link data-testid="area-sale-link" href={canonicalAreaPath(area)} className="mt-3 flex min-h-11 items-center justify-center rounded-xl bg-coral px-3 py-2 text-center text-sm font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-gold">{es ? `Ver inmuebles en venta en ${area.name}` : `View homes for sale in ${area.name}`} →</Link>
    {onExplore && !compact ? <button type="button" data-testid="area-explore-children" onClick={onExplore} className="mt-2 min-h-11 w-full rounded-xl border border-white/30 px-3 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-gold">{es ? 'Explorar áreas locales' : 'Explore local areas'} ↓</button> : null}
    {!compact ? <div className="mt-3 border-t border-white/20 pt-3 text-xs leading-relaxed">
      {area.population !== undefined && area.populationSource ? <p data-testid="area-census-population" className="font-semibold">{es ? 'Población de esta área · Censo2022' : 'This area’s population · Census2022'}: {number(area.population)} · <a href={area.populationSource} target="_blank" rel="noopener noreferrer" className="underline">ONE{area.populationEdition ? ` · ${area.populationEdition}` : ''} ↗</a></p>
        : <><p data-testid="area-census-population" className="font-semibold">{es ? 'Población local no publicada en este conjunto.' : 'Local population is not recorded in this dataset.'}</p><p className="mt-1 text-white/65">{es ? `Contexto provincial: ${profile.name}` : `Province context: ${profile.name}`} · Censo2022: {number(profile.population)}. {es ? 'No es la población de esta subdivisión.' : 'This is not the population of this subdivision.'}</p></>}
      <p className="mt-2 text-white/85">{area.level > 2 ? `${es ? 'En la provincia' : 'In the province'}: ` : ''}{highlights.knownFor[locale]}</p>
    </div> : null}
  </section>
}
