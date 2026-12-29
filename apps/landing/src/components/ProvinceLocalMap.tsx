'use client'
import { useEffect, useMemo, useRef, useState, type PointerEvent } from 'react'
import { areaAncestors, areaById, areaChildren, areaKindLabel, AREA_VERSION, type CanonicalArea, type AreaLevel } from '../lib/canonicalAreas'
import { areaSourceNote, fitAreaShapes, loadAreaDisplay, localPan, localZoom, visibleAreaLabels, type AreaDisplay, type LocalView, type Point } from '../lib/provinceLocalGeometry'
import ProvinceInventoryPopover from './ProvinceInventoryPopover'

const button = 'min-h-11 min-w-11 rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral disabled:opacity-40'
export default function ProvinceLocalMap({ area, locale, onNavigate, focusOnReady = false }: {
  area: CanonicalArea; locale: 'en' | 'es'; onNavigate: (next: CanonicalArea | null) => void; focusOnReady?: boolean
}) {
  const es = locale === 'es', level = (area.children.length ? area.level + 1 : area.level) as AreaLevel
  const [display, setDisplay] = useState<AreaDisplay | null>(null), [error, setError] = useState(false), [retry, setRetry] = useState(0)
  const [view, setView] = useState<LocalView>({ x: 0, y: 0, scale: 1 }), [dragging, setDragging] = useState(false)
  const [hovered, setHovered] = useState<string | null>(null), [focused, setFocused] = useState<string | null>(null), [information, setInformation] = useState(true)
  const [width, setWidth] = useState(800), svg = useRef<SVGSVGElement | null>(null), current = useRef(area.id), currentView = useRef(view)
  const pointers = useRef(new Map<number, Point>()), gesture = useRef<{ view: LocalView; start: Point; distance: number | null; moved: boolean; id: string | null } | null>(null)
  const hoverTimer = useRef<number | null>(null), card = useRef<HTMLDivElement | null>(null), cardEngaged = useRef(false)
  const cardPointer = useRef(false), cardFocus = useRef(false)
  current.current = area.id; currentView.current = view
  const children = useMemo(() => area.children.length ? areaChildren(area.id) : [area], [area])
  const childIDs = useMemo(() => new Set(children.map(child => child.id)), [children])
  const shapes = useMemo(() => display?.level === level ? display.shapes.filter(shape => childIDs.has(shape.id)) : [], [display, level, childIDs])
  const currentPreview = areaById(hovered) ?? areaById(focused) ?? area
  const highlightedShape = shapes.find(shape => shape.id === (hovered ?? focused))
  const names = useMemo(() => new Map(children.map(child => [child.id, child.name])), [children])
  const labels = useMemo(() => visibleAreaLabels(shapes, names, view, width), [shapes, names, view, width])
  const fit = fitAreaShapes(shapes)
  useEffect(() => {
    const expected = area.id, controller = new AbortController()
    let retired = false
    const timer = window.setTimeout(() => controller.abort(), 8000)
    setDisplay(null); setError(false); setHovered(null); setFocused(null); setInformation(true)
    pointers.current.clear(); gesture.current = null; setDragging(false)
    loadAreaDisplay(level, controller.signal).then(value => {
      if (controller.signal.aborted || current.current !== expected) return
      const selected = value.shapes.filter(shape => childIDs.has(shape.id))
      if (selected.length !== children.length) throw new Error('AREA_GEOMETRY_UNAVAILABLE')
      setDisplay(value); setView(fitAreaShapes(selected))
    }).catch(() => { if (!retired && current.current === expected) setError(true) }).finally(() => window.clearTimeout(timer))
    return () => { retired = true; controller.abort(); window.clearTimeout(timer); if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current) }
  }, [area.id, level, retry, childIDs, children.length])
  useEffect(() => {
    const node = svg.current
    if (!node) return
    const update = () => setWidth(node.getBoundingClientRect().width || 800)
    update()
    if (focusOnReady) node.focus()
    const observer = new ResizeObserver(update); observer.observe(node)
    return () => observer.disconnect()
  }, [display])
  function apply(next: LocalView) {
    if (!shapes.length) return
    const left = Math.min(...shapes.map(s => s.box.x)), right = Math.max(...shapes.map(s => s.box.x + s.box.width))
    const top = Math.min(...shapes.map(s => s.box.y)), bottom = Math.max(...shapes.map(s => s.box.y + s.box.height))
    const bounded = { scale: Math.max(1, Math.min(120, next.scale)), x: Math.max(60 - right * next.scale, Math.min(940 - left * next.scale, next.x)), y: Math.max(60 - bottom * next.scale, Math.min(560 - top * next.scale, next.y)) }
    currentView.current = bounded; setView(bounded)
  }
  const cancelHover = () => { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current); hoverTimer.current = null }
  function preview(id: string, pointerType: string) {
    if (pointerType === 'touch' || dragging || pointers.current.size || cardEngaged.current) return
    cancelHover()
    if (!hovered) { setHovered(id); setInformation(true) }
    else if (hovered !== id) hoverTimer.current = window.setTimeout(() => { if (current.current === area.id && !cardEngaged.current) { setHovered(id); setInformation(true) } }, 160)
  }
  function point(event: PointerEvent<SVGSVGElement>): Point | null {
    const box = event.currentTarget.getBoundingClientRect()
    return box.width > 0 && box.height > 0 ? { x: (event.clientX - box.left) / box.width * 1000, y: (event.clientY - box.top) / box.height * 620 } : null
  }
  function down(event: PointerEvent<SVGSVGElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0 || pointers.current.size >= 2) return
    const p = point(event); if (!p) return
    const id = (event.target as Element).closest('[data-area-id]')?.getAttribute('data-area-id') ?? null
    cancelHover(); setHovered(null); setFocused(null)
    pointers.current.set(event.pointerId, p)
    const [a, b] = [...pointers.current.values()]
    gesture.current = b ? { view: currentView.current, start: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.hypot(a.x - b.x, a.y - b.y), moved: true, id: null }
      : { view: currentView.current, start: p, distance: null, moved: false, id: id && childIDs.has(id) ? id : null }
    event.currentTarget.setPointerCapture(event.pointerId); setDragging(true)
  }
  function move(event: PointerEvent<SVGSVGElement>) {
    const start = gesture.current
    if (!start || !pointers.current.has(event.pointerId)) return
    const p = point(event); if (!p) return
    pointers.current.set(event.pointerId, p)
    const [a, b] = [...pointers.current.values()]
    if (b && start.distance) {
      const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      apply(localPan(localZoom(start.view, Math.hypot(a.x - b.x, a.y - b.y) / start.distance, start.start), center.x - start.start.x, center.y - start.start.y))
    } else {
      const dx = p.x - start.start.x, dy = p.y - start.start.y
      if (Math.hypot(dx, dy) > 5) start.moved = true
      if (start.moved) apply(localPan(start.view, dx, dy))
    }
  }
  function end(event: PointerEvent<SVGSVGElement>, canceled = false) {
    if (!pointers.current.has(event.pointerId)) return
    const start = gesture.current; pointers.current.delete(event.pointerId)
    if (!canceled && !pointers.current.size && start && !start.moved && start.id) { const selected = areaById(start.id); if (selected) onNavigate(selected) }
    const remaining = [...pointers.current.values()][0]
    gesture.current = remaining ? { view: currentView.current, start: remaining, distance: null, moved: true, id: null } : null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    setDragging(pointers.current.size > 0)
  }
  return <div data-testid="province-local-map" data-active-area={area.id} data-area-version={AREA_VERSION} data-area-level={area.level}
    onPointerLeave={() => { cancelHover(); if (!cardEngaged.current) setHovered(null) }}>
    <nav data-testid="area-breadcrumbs" aria-label={es ? 'Ruta de áreas' : 'Area breadcrumbs'} className="flex flex-wrap items-center gap-2 border-y border-line bg-paper px-4 py-3 text-xs">
      <button type="button" data-testid="area-country" onClick={() => onNavigate(null)} className={button}>{es ? 'Todo el país' : 'Country overview'}</button>
      {areaAncestors(area).map(ancestor => <button type="button" key={ancestor.id} data-area-crumb={ancestor.id} disabled={ancestor.id === area.id} aria-current={ancestor.id === area.id ? 'location' : undefined} onClick={() => onNavigate(ancestor)} className={button}>{ancestor.name}</button>)}
    </nav>
    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"><div><h3 data-testid="area-current-name" className="font-semibold">{area.name}</h3><p className="mt-1 text-xs text-ink2">{areaKindLabel(area, locale)} · {children.length} {es ? 'áreas en esta vista' : 'areas in this view'}</p></div>
      <div className="flex flex-wrap gap-1.5"><button type="button" data-testid="area-up" disabled={!area.parentId} onClick={() => onNavigate(areaById(area.parentId))} className={button}>{es ? 'Subir un nivel' : 'Up one level'} ↑</button><button type="button" data-testid="area-zoom-in" className={button} onClick={() => apply(localZoom(currentView.current, 1.35))}>+</button><button type="button" data-testid="area-zoom-out" className={button} onClick={() => apply(localZoom(currentView.current, 1 / 1.35))}>−</button><button type="button" data-testid="area-reset-view" className={button} onClick={() => { currentView.current = fit; setView(fit) }}>{es ? 'Ajustar área' : 'Fit area'}</button></div>
    </div>
    {error ? <div role="alert" className="p-6 text-sm"><p>{es ? 'No se pudo cargar la geometría local. No se han sustituido los límites.' : 'Local geometry could not be loaded. No substitute boundaries are shown.'}</p><button type="button" onClick={() => setRetry(n => n + 1)} className={`${button} mt-3`}>{es ? 'Reintentar mapa' : 'Retry map'}</button></div>
      : !display ? <p role="status" className="p-8 text-sm">{es ? 'Cargando límites locales…' : 'Loading local boundaries…'}</p>
        : <div className="bg-[#edf3f5]" style={{ aspectRatio: '1000 / 620' }}><svg ref={svg} data-testid="area-map" data-displayed-level={level} className={`h-full w-full outline-offset-[-3px] focus-visible:outline-2 focus-visible:outline-coral ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`} viewBox="0 0 1000 620" role="group" aria-label={es ? `Mapa local de ${area.name}` : `${area.name} local map`} tabIndex={0} style={{ touchAction: 'none', userSelect: 'none' }}
          onPointerDown={down} onPointerMove={move} onPointerUp={event => end(event)} onPointerCancel={event => end(event, true)} onLostPointerCapture={event => { if (pointers.current.has(event.pointerId)) end(event, true) }}
          onKeyDown={event => { if (event.target !== event.currentTarget) return
            const steps: Record<string, [number, number]> = { ArrowLeft: [60, 0], ArrowRight: [-60, 0], ArrowUp: [0, 50], ArrowDown: [0, -50] }
            if (steps[event.key]) { event.preventDefault(); apply(localPan(currentView.current, ...steps[event.key])) }
            else if (['+', '=', '-', '_'].includes(event.key)) { event.preventDefault(); apply(localZoom(currentView.current, ['+', '='].includes(event.key) ? 1.35 : 1 / 1.35)) }
            else if (event.key === 'Home') { event.preventDefault(); apply(fit) }
          }}>
          <g data-testid="area-view-transform" transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
            {shapes.map((shape, index) => { const child = areaById(shape.id)!; return <path key={shape.id} data-area-id={shape.id} data-area-control d={shape.path} fill={hovered === shape.id || focused === shape.id ? '#e10f1f' : '#527e95'} stroke={hovered === shape.id || focused === shape.id ? '#ffe1a1' : '#fff'} strokeWidth={hovered === shape.id || focused === shape.id ? 3 : 1} fillRule="evenodd" vectorEffect="non-scaling-stroke" role="button" aria-label={`${child.name} · ${areaKindLabel(child, locale)}`} aria-pressed={child.id === area.id} tabIndex={focused === shape.id || !focused && index === 0 ? 0 : -1}
              className="cursor-pointer outline-none focus-visible:stroke-gold" onPointerEnter={event => preview(shape.id, event.pointerType)} onPointerMove={event => { if (!hovered) preview(shape.id, event.pointerType) }} onPointerLeave={cancelHover}
              onFocus={event => { if (event.currentTarget.matches(':focus-visible')) { setHovered(null); setFocused(shape.id); setInformation(true) } }}
              onBlur={event => { if (!card.current?.contains(event.relatedTarget as Node)) setFocused(null) }}
              onClick={event => { if (event.detail === 0) onNavigate(child) }}
              onKeyDown={event => {
                if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onNavigate(child) }
                else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
                  event.preventDefault(); const at = shapes.findIndex(p => p.id === shape.id)
                  const next = event.key === 'Home' ? shapes[0] : event.key === 'End' ? shapes.at(-1) : shapes[(at + (['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1) + shapes.length) % shapes.length]
                  if (next) svg.current?.querySelector<SVGPathElement>(`[data-area-id="${next.id}"]`)?.focus()
                }
              }}><title>{child.name}</title></path> })}
            {highlightedShape ? <path data-testid="area-hover-preview" d={highlightedShape.path} transform={`translate(${highlightedShape.box.x + highlightedShape.box.width / 2} ${highlightedShape.box.y + highlightedShape.box.height / 2}) scale(1.18) translate(${-highlightedShape.box.x - highlightedShape.box.width / 2} ${-highlightedShape.box.y - highlightedShape.box.height / 2})`} fill="#e10f1f" fillRule="evenodd" stroke="#ffe1a1" strokeWidth={3.5} vectorEffect="non-scaling-stroke" className="motion-reduce:transform-none" aria-hidden="true" focusable="false" pointerEvents="none" style={{ pointerEvents: 'none', filter: 'drop-shadow(0 0 7px rgba(225,15,31,.5)) drop-shadow(0 4px 6px rgba(6,24,49,.3))' }} /> : null}
            {labels.map(label => <g key={label.id} data-area-label={label.id} data-label-name={label.name} pointerEvents="none" aria-hidden="true">
              <title>{label.name}</title>
              {Math.hypot(label.point.x - label.anchor.x, label.point.y - label.anchor.y) > label.fontSize * 0.75 ? <line x1={label.anchor.x} y1={label.anchor.y} x2={label.point.x} y2={label.point.y} stroke="#456679" strokeWidth={1} vectorEffect="non-scaling-stroke" /> : null}
              <text data-label-text x={label.point.x} y={label.point.y} textAnchor="middle" dominantBaseline="middle" fontSize={label.fontSize} fontWeight={600} fill="#fff" stroke="#122c3c" strokeWidth={label.fontSize / 7} paintOrder="stroke">{label.lines.map((line, index) => <tspan key={index} x={label.point.x} dy={index ? label.fontSize * 1.25 : -(label.lines.length - 1) * label.fontSize * 0.625}>{line}{index < label.lines.length - 1 ? ' ' : ''}</tspan>)}</text>
            </g>)}
          </g>
        </svg></div>}
    <p className="border-t border-line px-4 py-3 text-xs leading-relaxed text-ink2">{es ? 'Arrastra directamente con el ratón o el dedo. Todas las áreas de la vista están rotuladas; selecciona una para ver su nombre completo. ' : 'Drag directly with your mouse or finger. All areas in this view are labeled; select one for its full name. '}{areaSourceNote(locale)}</p>
    <div className="grid gap-3 border-t border-line p-3 sm:grid-cols-2">
      <div><h4 className="mb-2 text-xs font-semibold">{es ? 'Áreas de esta vista' : 'Areas in this view'}</h4><ul aria-label={es ? 'Lista de áreas locales' : 'Local area list'} className="grid max-h-56 gap-1.5 overflow-y-auto">{children.map(child => <li key={child.id}><button type="button" data-area-list={child.id} onClick={() => onNavigate(child)} className={`${button} w-full text-left`}>{child.name}<span className="mt-1 block text-[10px] font-normal text-ink2">{areaKindLabel(child, locale)}</span></button></li>)}</ul></div>
      <div ref={card} onPointerEnter={() => { cancelHover(); cardPointer.current = true; cardEngaged.current = true }} onPointerLeave={() => { cardPointer.current = false; cardEngaged.current = cardFocus.current }} onFocusCapture={event => { cancelHover(); cardFocus.current = event.target.matches(':focus-visible'); cardEngaged.current = cardPointer.current || cardFocus.current }} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) { cardFocus.current = false; cardEngaged.current = cardPointer.current; if (!cardEngaged.current) { setHovered(null); setFocused(null) } } }}>
        {information ? <ProvinceInventoryPopover key={currentPreview.id} area={currentPreview} locale={locale} onExplore={currentPreview.children.length ? () => onNavigate(currentPreview) : undefined} onClose={() => { cancelHover(); setInformation(false); setHovered(null); setFocused(null); cardPointer.current = false; cardFocus.current = false; cardEngaged.current = false; svg.current?.focus() }} /> : <button type="button" className={`${button} w-full`} onClick={() => setInformation(true)}>{es ? 'Mostrar inmuebles y datos del área' : 'Show area properties and facts'}</button>}
      </div>
    </div>
  </div>
}
