import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { useTranslation } from 'react-i18next'
import type { DirectoryLocationStatus, DirectoryMapSummary } from '../../api/directoryMaps'
import geography from '../../data/natural-earth-countries-110m-v5.1.2.json'
import { countryPath, directoryMapViews, fitMapAreas, mapPoint, panMapBounds, zoomMapBounds, type CountryGeometry, type MapBounds } from '../../lib/directoryMapGeometry'
import { professionalButton, professionalPrimary } from './ProfessionalFields'

const countries = geography.features.map(feature => ({ ...feature.properties,
  path: countryPath(feature.geometry as CountryGeometry),
})).filter(country => country.path)

type Props = {
  summary: DirectoryMapSummary
  selectedArea: string
  locationStatus: DirectoryLocationStatus
  onArea: (key: string) => void
  onLocationStatus: (status: DirectoryLocationStatus) => void
  onClear: () => void
}

export function DirectoryAreaMap({ summary, selectedArea, locationStatus, onArea, onLocationStatus, onClear }: Props) {
  const { t } = useTranslation('professionals', { keyPrefix: 'directory_map' })
  const titleId = useId()
  const helpId = useId()
  const [view, setView] = useState<'dominican_republic' | 'caribbean'>('dominican_republic')
  const [bounds, setBounds] = useState<MapBounds>({ ...directoryMapViews.dominican_republic })
  const [dragging, setDragging] = useState(false)
  const canvas = useRef<HTMLDivElement>(null)
  const currentBounds = useRef(bounds)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const gesture = useRef<{ bounds: MapBounds; x: number; y: number; distance: number } | null>(null)
  const dragged = useRef(false)
  currentBounds.current = bounds
  const selected = summary.areas.find(area => area.area_key === selectedArea)
  const visibleAreas = summary.areas.filter(area => mapPoint(area.latitude, area.longitude, bounds))

  useEffect(() => {
    const element = canvas.current
    if (!element) return
    const wheel = (event: WheelEvent) => {
      // Ordinary page scrolling stays available. Ctrl/Command+wheel is an explicit map gesture.
      if (!event.ctrlKey && !event.metaKey) return
      event.preventDefault()
      const rect = element.getBoundingClientRect()
      if (rect.width <= 0 || rect.height <= 0) return
      setBounds(previous => zoomMapBounds(previous, Math.exp(Math.max(-100, Math.min(100, event.deltaY)) * 0.003),
        (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height))
    }
    element.addEventListener('wheel', wheel, { passive: false })
    return () => element.removeEventListener('wheel', wheel)
  }, [])

  function resetView(nextView = view) {
    setView(nextView); setBounds({ ...directoryMapViews[nextView] })
    pointers.current.clear(); gesture.current = null; setDragging(false)
  }
  function startGesture() {
    const points = [...pointers.current.values()].slice(0, 2)
    if (!points.length) { gesture.current = null; setDragging(false); return }
    const second = points[1] ?? points[0]
    gesture.current = { bounds: currentBounds.current, x: (points[0].x + second.x) / 2,
      y: (points[0].y + second.y) / 2, distance: points.length === 2 ? Math.hypot(points[0].x - second.x, points[0].y - second.y) : 0 }
  }
  function pointerDown(event: ReactPointerEvent<HTMLDivElement>) {
    dragged.current = false
    if (event.pointerType === 'mouse' && event.button !== 0) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    // Keep a marker tap's native button click, while still tracking fingers that start on markers.
    if (!(event.target as Element).closest('button, a')) event.currentTarget.setPointerCapture(event.pointerId)
    if (pointers.current.size > 1) dragged.current = true
    setDragging(true); startGesture()
  }
  function pointerMove(event: ReactPointerEvent<HTMLDivElement>) {
    if (!pointers.current.has(event.pointerId) || !gesture.current) return
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    const points = [...pointers.current.values()].slice(0, 2), second = points[1] ?? points[0]
    const x = (points[0].x + second.x) / 2, y = (points[0].y + second.y) / 2
    const initial = gesture.current, rect = event.currentTarget.getBoundingClientRect()
    if (rect.width <= 0 || rect.height <= 0) return
    const distance = points.length === 2 ? Math.hypot(points[0].x - second.x, points[0].y - second.y) : 0
    if (Math.hypot(x - initial.x, y - initial.y) > 4 || Math.abs(distance - initial.distance) > 4) {
      dragged.current = true
      for (const pointerId of pointers.current.keys()) if (!event.currentTarget.hasPointerCapture(pointerId)) event.currentTarget.setPointerCapture(pointerId)
    }
    const zoomed = initial.distance > 0 && distance > 0 ? zoomMapBounds(initial.bounds, initial.distance / distance,
      (initial.x - rect.left) / rect.width, (initial.y - rect.top) / rect.height) : initial.bounds
    setBounds(panMapBounds(zoomed, -(x - initial.x) / rect.width, (y - initial.y) / rect.height))
  }
  function pointerEnd(event: ReactPointerEvent<HTMLDivElement>) {
    pointers.current.delete(event.pointerId)
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    startGesture()
  }
  function chooseArea(key: string) {
    const area = summary.areas.find(item => item.area_key === key)
    if (area) setBounds(previous => fitMapAreas([area], previous))
    onArea(key)
  }
  return <section className="min-w-0 space-y-4 rounded-2xl border border-line bg-white p-4 sm:p-5" aria-labelledby={titleId} aria-describedby={helpId}>
    <h2 id={titleId} className="text-lg font-bold text-ink">{t('title')}</h2>
    <p id={helpId} className="text-sm leading-relaxed text-ink2">{t('help')}</p>
    <div className="flex flex-wrap gap-2" role="group" aria-label={t('location_filter')}>
      {(['all', 'mapped', 'unmapped'] as const).map(status => <button type="button" key={status}
        className={locationStatus === status && !selectedArea ? professionalPrimary : professionalButton}
        aria-pressed={locationStatus === status && !selectedArea} onClick={() => onLocationStatus(status)}>
        {t(`counts.${status}`, { count: status === 'all' ? summary.total : status === 'mapped' ? summary.mapped_total : summary.unmapped_total })}
      </button>)}
      <button type="button" className={professionalButton} onClick={onClear}>{t('clear_all')}</button>
    </div>
    <p className="text-xs text-dim">{t('scope_help')}</p>
    {selectedArea && <p role="status" className="flex flex-wrap items-center gap-2 text-sm text-ink">
      <span>{t('selected', { area: selected?.label ?? selectedArea })}</span>
      <button type="button" className={professionalButton} onClick={() => onArea('')}>{t('clear_area')}</button>
    </p>}
    <div className="flex flex-wrap gap-2" role="group" aria-label={t('map_view')}>
      {(['dominican_republic', 'caribbean'] as const).map(value => <button type="button" key={value}
        className={professionalButton} aria-pressed={view === value} onClick={() => resetView(value)}>{t(`views.${value}`)}</button>)}
    </div>
    <div role="group" aria-label={t('controls')} className="flex flex-wrap gap-2">
      <button type="button" className={professionalButton} onClick={() => setBounds(previous => zoomMapBounds(previous, 0.7))}>{t('zoom_in')}</button>
      <button type="button" className={professionalButton} onClick={() => setBounds(previous => zoomMapBounds(previous, 1 / 0.7))}>{t('zoom_out')}</button>
      <button type="button" className={professionalButton} onClick={() => resetView()}>{t('reset_view')}</button>
      <button type="button" className={professionalButton} disabled={!summary.areas.length} onClick={() => setBounds(previous => fitMapAreas(summary.areas, previous))}>{t('fit_results')}</button>
      {(['north', 'south', 'east', 'west'] as const).map(direction => <button key={direction} type="button" className={professionalButton}
        onClick={() => setBounds(previous => panMapBounds(previous, direction === 'east' ? 0.2 : direction === 'west' ? -0.2 : 0,
          direction === 'north' ? 0.2 : direction === 'south' ? -0.2 : 0))}>{t(`pan_${direction}`)}</button>)}
    </div>
    <p className="text-xs text-dim">{t('interaction_help')}</p>
    <div ref={canvas} data-testid="directory-map-canvas" tabIndex={0} role="region" aria-label={t('map_canvas')} aria-describedby={helpId}
      className={`relative isolate w-full overflow-hidden rounded-xl border border-line bg-sky-50 outline-offset-2 focus-visible:outline-2 focus-visible:outline-coral ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      style={{ aspectRatio: '8 / 5', touchAction: 'none', userSelect: 'none' }}
      onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerEnd} onPointerCancel={pointerEnd}
      onLostPointerCapture={event => {
        // A marker's implicit touch capture can transfer here; its bubbling loss is not a canvas loss.
        if (event.target === event.currentTarget && !event.currentTarget.hasPointerCapture(event.pointerId) && pointers.current.has(event.pointerId)) {
          pointers.current.delete(event.pointerId); startGesture()
        }
      }}
      onClickCapture={event => { if (event.detail > 0 && dragged.current) { event.preventDefault(); event.stopPropagation() } }}
      onDoubleClick={event => {
        if ((event.target as Element).closest('button, a')) return
        const rect = event.currentTarget.getBoundingClientRect()
        if (rect.width <= 0 || rect.height <= 0) return
        event.preventDefault(); setBounds(previous => zoomMapBounds(previous, 0.5, (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height))
      }}
      onKeyDown={event => {
        if (event.target !== event.currentTarget) return
        const directions: Record<string, [number, number]> = { ArrowLeft: [-0.2, 0], ArrowRight: [0.2, 0], ArrowUp: [0, 0.2], ArrowDown: [0, -0.2] }
        if (directions[event.key]) { event.preventDefault(); const [east, north] = directions[event.key]; setBounds(previous => panMapBounds(previous, east, north)) }
        else if (['+', '=', '-', '_'].includes(event.key)) { event.preventDefault(); setBounds(previous => zoomMapBounds(previous, ['+', '='].includes(event.key) ? 0.7 : 1 / 0.7)) }
        else if (event.key === 'Home') { event.preventDefault(); resetView() }
      }}>
      <svg className="absolute inset-0 h-full w-full" role="img" aria-label={t('geography')} preserveAspectRatio="none"
        viewBox={`${bounds.west} ${-bounds.north} ${bounds.east - bounds.west} ${bounds.north - bounds.south}`}>
        {countries.map(country => <path key={country.code} d={country.path} fill={country.code === 'DOM' ? '#d6e9cf' : '#ebe7df'}
          stroke="#8c9986" strokeWidth="0.65" vectorEffect="non-scaling-stroke" fillRule="evenodd"><title>{country.name}</title></path>)}
        <text x="-70.5" y="-18.75" textAnchor="middle" fontSize="0.12" fill="#334155">{t('country_labels.dominican_republic')}</text>
        <text x="-73.2" y="-18.9" textAnchor="middle" fontSize="0.14" fill="#475569">{t('country_labels.haiti')}</text>
        <text x="-66.5" y="-18.1" textAnchor="middle" fontSize="0.14" fill="#475569">{t('country_labels.puerto_rico')}</text>
      </svg>
      {summary.areas.map(area => {
        const point = mapPoint(area.latitude, area.longitude, bounds)
        return point ? <button key={area.area_key} data-testid="directory-map-marker" data-area-key={area.area_key} type="button" title={t('area_button', { area: area.label, count: area.record_count })}
          aria-label={t('area_button', { area: area.label, count: area.record_count })} aria-pressed={selectedArea === area.area_key}
          className="absolute flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full focus-visible:z-10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral"
          style={{ left: `${point.left}%`, top: `${point.top}%` }} onClick={() => chooseArea(area.area_key)}>
          <span className={`flex min-h-7 min-w-7 items-center justify-center rounded-full border-2 border-white px-1 text-xs font-bold shadow-sm ${selectedArea === area.area_key ? 'bg-ink text-white' : 'bg-coral text-white'}`}>{area.record_count}</span>
        </button> : null
      })}
    </div>
    {!!summary.areas.length && <p role="status" className="text-xs text-dim">{visibleAreas.length ? t('view_count', { count: visibleAreas.length, total: summary.areas.length }) : t('none_in_view')}</p>}
    {!summary.areas.length ? <p className="text-sm text-ink2">{t('no_references')}</p> : <>
      <p className="text-xs text-dim">{t('multiple_help')}</p>
      <ul className="grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-3" aria-label={t('area_choices')}>
        {summary.areas.map(area => <li key={area.area_key} className="min-w-0"><button type="button"
          className={`${selectedArea === area.area_key ? professionalPrimary : professionalButton} w-full min-w-0 !justify-start text-left [overflow-wrap:anywhere]`}
          aria-pressed={selectedArea === area.area_key} onClick={() => chooseArea(area.area_key)}>
          <span>{area.label} · {area.record_count}<span className="block text-xs font-normal">{t(`purposes.${area.purpose}`)}</span></span>
        </button></li>)}
      </ul>
    </>}
    <p className="text-xs leading-relaxed text-dim">{t('attribution')} <a className="underline" href="https://www.naturalearthdata.com/about/terms-of-use/" target="_blank" rel="noopener noreferrer">Natural Earth v5.1.2</a>. {t('reference_source')}</p>
  </section>
}
