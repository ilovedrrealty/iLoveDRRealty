'use client'

import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import geography from '../data/natural-earth-countries-110m-v5.1.2.json'
import { type ListingMapData, type MapBounds } from '../data/searchMap'
import { countryPath, mapPoint, OVERVIEW_BOUNDS, overviewCoverage, panOverview, zoomOverview, type CountryGeometry } from '../data/searchAreaOverview'

const countries = geography.features.map(feature => ({ code: feature.properties.code, name: feature.properties.name,
  path: countryPath(feature.geometry as CountryGeometry) })).filter(country => country.path)
const control = 'min-h-11 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold text-ink cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral'

type Props = {
  areas: ListingMapData['areas']
  available: boolean
  savedCount: number
  ungroupedCount: number
  selectedLocations: string[]
  spatialActive: boolean
  reason: 'missing-key' | 'provider-error'
  onAreaSelect: (locations: string[]) => void
  onClearSpatial?: () => void
}

/** Local area aggregates only: no exact items, geographic filtering or SDK. */
export default function SearchAreaOverviewMap({ areas, available, savedCount, ungroupedCount, selectedLocations,
  spatialActive, reason, onAreaSelect, onClearSpatial }: Props) {
  const { t, i18n } = useTranslation('search')
  const title = useId(), help = useId()
  const drag = useRef<{ id: number; x: number; y: number; bounds: MapBounds } | null>(null)
  const [bounds, setBounds] = useState<MapBounds>({ ...OVERVIEW_BOUNDS })
  const [dragging, setDragging] = useState(false)
  const summary = useMemo(() => overviewCoverage(available && !spatialActive ? areas : []), [areas, available, spatialActive])
  const unknown = spatialActive ? 0 : summary.unknown + (Number.isSafeInteger(ungroupedCount) && ungroupedCount > 0 ? ungroupedCount : 0)
  const number = (value: number) => new Intl.NumberFormat(i18n.language).format(value)

  useEffect(() => { if (!available) { drag.current = null; setDragging(false) } }, [available])

  function down(event: ReactPointerEvent<HTMLDivElement>) {
    if (drag.current || event.isPrimary === false || (event.pointerType === 'mouse' && event.button !== 0)
      || (event.target as Element).closest('button, a')) return
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, bounds }
    event.currentTarget.setPointerCapture(event.pointerId)
    setDragging(true)
  }
  function move(event: ReactPointerEvent<HTMLDivElement>) {
    const start = drag.current
    if (!start || start.id !== event.pointerId) return
    const box = event.currentTarget.getBoundingClientRect()
    if (box.width <= 0 || box.height <= 0) return
    const x = event.clientX - start.x, y = event.clientY - start.y
    if (Math.hypot(x, y) > 4) setBounds(panOverview(start.bounds, -x / box.width, y / box.height))
  }
  function end(event: ReactPointerEvent<HTMLDivElement>) {
    if (drag.current?.id !== event.pointerId) return
    drag.current = null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    setDragging(false)
  }
  function choose(locations: string[]) { if (available) onAreaSelect([...locations]) }

  return <section data-testid="search-area-overview-map" data-reason={reason} className="h-full min-h-0 space-y-3 overflow-y-auto bg-paper2 p-4" aria-labelledby={title} aria-describedby={help}>
    <h3 id={title} className="m-0 text-base font-bold text-ink">{t('map.overview_title')}</h3>
    <p id={help} className="m-0 text-sm leading-relaxed text-ink2">{t('map.overview_help')}</p>
    {spatialActive && <div className="space-y-2 rounded-xl border border-line bg-white p-3 text-sm text-ink2">
      <p className="m-0">{t('map.overview_spatial')}</p>
      {onClearSpatial && <button type="button" className={control} onClick={onClearSpatial}>{t('spatial.clear')}</button>}
    </div>}
    <div role="group" aria-label={t('map.overview_controls')} className="flex flex-wrap gap-2">
      <button type="button" className={`${control} min-w-11`} aria-label={t('map.overview_zoom_in')} title={t('map.overview_zoom_in')}
        onClick={() => setBounds(previous => zoomOverview(previous, 0.7))}><span aria-hidden="true">+</span></button>
      <button type="button" className={`${control} min-w-11`} aria-label={t('map.overview_zoom_out')} title={t('map.overview_zoom_out')}
        onClick={() => setBounds(previous => zoomOverview(previous, 1 / 0.7))}><span aria-hidden="true">−</span></button>
      <button type="button" className={`${control} min-w-11`} aria-label={t('map.overview_reset')} title={t('map.overview_reset')}
        onClick={() => setBounds({ ...OVERVIEW_BOUNDS })}><span aria-hidden="true">↺</span></button>
      {(['north', 'south', 'east', 'west'] as const).map(direction => <button key={direction} type="button" className={`${control} min-w-11`}
        aria-label={t(`map.overview_pan_${direction}`)} title={t(`map.overview_pan_${direction}`)}
        onClick={() => setBounds(previous => panOverview(previous, direction === 'east' ? 0.2 : direction === 'west' ? -0.2 : 0,
          direction === 'north' ? 0.2 : direction === 'south' ? -0.2 : 0))}><span aria-hidden="true">{{ north: '↑', south: '↓', east: '→', west: '←' }[direction]}</span></button>)}
    </div>
    <div data-testid="area-overview-canvas" data-view-west={bounds.west} data-view-east={bounds.east}
      data-view-south={bounds.south} data-view-north={bounds.north} role="region" tabIndex={0}
      aria-label={t('map.overview_canvas')} aria-describedby={help}
      className={`relative isolate w-full overflow-hidden rounded-xl border border-line bg-sky-50 outline-offset-2 focus-visible:outline-2 focus-visible:outline-coral ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      style={{ aspectRatio: '8 / 5', minHeight: 180, touchAction: 'none', userSelect: 'none' }}
      onPointerDown={down} onPointerMove={move} onPointerUp={end} onPointerCancel={end}
      onLostPointerCapture={event => { if (event.target === event.currentTarget && drag.current?.id === event.pointerId) { drag.current = null; setDragging(false) } }}
      onKeyDown={event => {
        if (event.target !== event.currentTarget) return
        const directions: Record<string, [number, number]> = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.2], ArrowDown: [0, -0.2] }
        if (directions[event.key]) { event.preventDefault(); const [east, north] = directions[event.key]; setBounds(previous => panOverview(previous, east, north)) }
        else if (['+', '=', '-', '_'].includes(event.key)) { event.preventDefault(); setBounds(previous => zoomOverview(previous, ['+', '='].includes(event.key) ? 0.7 : 1 / 0.7)) }
        else if (event.key === 'Home') { event.preventDefault(); setBounds({ ...OVERVIEW_BOUNDS }) }
      }}>
      <svg className="absolute inset-0 h-full w-full" role="img" aria-label={t('map.overview_geography')} preserveAspectRatio="none"
        viewBox={`${bounds.west} ${-bounds.north} ${bounds.east - bounds.west} ${bounds.north - bounds.south}`}>
        {countries.map(country => <path key={`${country.code}:${country.name}`} d={country.path} fill={country.code === 'DOM' ? '#d6e9cf' : '#ebe7df'}
          stroke="#8c9986" strokeWidth="0.65" vectorEffect="non-scaling-stroke" fillRule="evenodd"><title>{country.name}</title></path>)}
      </svg>
      {summary.points.map(group => {
        const point = mapPoint(group.point.lat, group.point.lng, bounds)
        return point ? <button key={JSON.stringify(group.locations)} type="button" data-testid="area-overview-marker" data-area-locations={JSON.stringify(group.locations)}
          aria-label={t('map.overview_choose_area', { area: group.locations.join(' / '), count: group.count })}
          className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full cursor-pointer focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
          style={{ left: `${point.left}%`, top: `${point.top}%` }} onClick={() => choose(group.locations)}>
          <span className="flex min-h-8 min-w-8 items-center justify-center rounded-full border-2 border-dashed border-[#5b21b6] bg-white px-1 text-xs font-bold text-[#5b21b6] shadow-sm">{number(group.count)}</span>
        </button> : null
      })}
    </div>
    <p className="m-0 text-xs leading-relaxed text-dim">{t('map.overview_interaction')}</p>
    {available && <div data-testid="area-overview-coverage" className="space-y-2 text-xs leading-relaxed text-ink2">
      <p className="m-0">{t('map.overview_coverage', { count: summary.shown })}</p>
      {savedCount > 0 && <p className="m-0">{t('map.overview_saved', { count: savedCount })}</p>}
      {unknown > 0 && <p className="m-0">{t('map.unplaced', { count: unknown })}</p>}
      {!summary.points.length && <p className="m-0">{t('map.overview_empty')}</p>}
    </div>}
    {available && !!summary.points.length && <div className="rounded-xl border border-line bg-white p-3">
      <h4 className="m-0 text-sm font-semibold text-ink">{t('map.overview_area_choices')}</h4>
      <ul className="mt-2 grid max-h-56 list-none gap-2 overflow-y-auto p-0 pr-1">
        {summary.points.map(area => <li key={JSON.stringify(area.locations)}><button type="button" className={`${control} w-full text-left [overflow-wrap:anywhere]`}
          data-testid="area-overview-area-choice" data-area-locations={JSON.stringify(area.locations)}
          aria-pressed={area.locations.every(location => selectedLocations.includes(location))} onClick={() => choose(area.locations)}>
          {area.location} · {number(area.count)}
        </button></li>)}
      </ul>
    </div>}
    <p className="m-0 text-xs leading-relaxed text-dim">{t('map.overview_attribution')}{' '}
      <a className="underline" href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noopener noreferrer">Natural Earth v5.1.2</a>
    </p>
  </section>
}
