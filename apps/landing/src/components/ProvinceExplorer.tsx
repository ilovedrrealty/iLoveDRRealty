'use client'

import Link from 'next/link'
import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { PROVINCE_PROFILES, type ProvinceProfile } from '../data/drProvinceProfiles'
import countryDisplay from '../../public/data/area-explorer/provinces-v1.json'
import sources from '../data/drProvinceSources.json'
import { PROVINCE_HIGHLIGHTS } from '../data/drProvinceHighlights'
import areaSources from '../data/drAreaSources.json'
import ProvinceInventoryPopover from './ProvinceInventoryPopover'
import ProvinceLocalMap from './ProvinceLocalMap'
import { AREA_VERSION, areaById, canonicalAreaPath, explorerAreaPath, provinceArea, readExplorerAreaQuery, type CanonicalArea } from '../lib/canonicalAreas'
import { areaLabelAnchor, countryAreaLabels, countryLabelVariants, countryLabelMeasurementKey, type CountryLabelFootprints } from '../lib/provinceLocalGeometry'
import { buildProvinceMap, constrainExplorerView, EXPLORER_HEIGHT, EXPLORER_WIDTH, explorerMetricValue, explorerRank,
  filterProvinces, focusProvince, INITIAL_EXPLORER_VIEW, panExplorer, provinceExplorerPath,
  provinceShareUrl, provinceWhatsAppUrl, zoomExplorer,
  type CoastalFilter, type ExplorerLocale, type ExplorerMetric, type ExplorerView } from '../lib/provinceExplorerGeometry'

const profiles = PROVINCE_PROFILES
const countryGeometry = { type: 'FeatureCollection', features: countryDisplay.features.map(feature => ({ ...feature, properties: { iso: areaById(feature.properties.area_id)?.provinceISO } })) }
const shapes = countryDisplay.version === AREA_VERSION ? buildProvinceMap(countryGeometry, profiles.map(profile => profile.iso)) : null
const regions = [...new Set(profiles.map(profile => profile.region))].sort((a, b) => a.localeCompare(b, 'es'))
const regionColors = ['#527e95', '#779991', '#4c8293', '#8d8faa', '#6d9dba', '#9a947b', '#648e7a', '#827e9c', '#4c9c9b', '#9e877f']
const bands = ['#e6eff2', '#b8d8df', '#79b6c5', '#39869b', '#174e69']
const EMPTY_COUNTRY_FOOTPRINTS: CountryLabelFootprints = new Map()
const control = 'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink shadow-sm hover:border-sea motion-safe:transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral disabled:cursor-not-allowed disabled:opacity-45'

const copy = {
  en: {
    eyebrow: 'A closer look at the Dominican Republic', title: 'A place for your next chapter.',
    intro: 'Explore 31 provinces and the Distrito Nacional. Compare geography, people and scale, then take a closer look at the places that interest you.',
    snapshot: '2022 statistical snapshot', mapped: '32 territories', public: 'Explore without signing in',
    layers: 'Choose a map view', geography: 'Regions', population: 'Population', density: 'Density', area: 'Area',
    search: 'Find a province or region', placeholder: 'Try Puerto Plata, Samaná or Cibao…', region: 'Region', allRegions: 'All regions',
    coast: 'Coastal classification', allCoasts: 'All territories', coastal: 'Listed as coastal', inland: 'Not in the coastal inventory',
    clearFilters: 'Clear filters', results: 'territories shown', noResults: 'No territories match these filters. Try a different name or clear the filters.',
    map: 'Interactive province map', mapHelp: 'Drag to pan or use the controls. On the map, arrow keys pan, + / − zoom and Home resets. Focus a province and press Enter to open its profile.',
    zoomIn: 'Zoom in', zoomOut: 'Zoom out', reset: 'Reset map', north: 'Pan north', south: 'Pan south', east: 'Pan east', west: 'Pan west',
    zoom: 'Zoom', regionalLegend: 'Official regional grouping', numericLegend: 'Relative bands across the full 2022 dataset',
    mapFailed: 'The map geometry is unavailable. You can still explore every territory using the list below.',
    labelsPreparing: 'Preparing map labels…',
    labelsUnavailable: 'The names could not all be placed clearly in this view. Zoom in or filter the map for a closer look. Every territory remains available in the list below.',
    mapViewport: 'Scrollable province map', wideMapHelp: 'This labeled map is wider than the screen. Drag to explore it, or focus the map frame and use the arrow keys to scroll. Home returns to the start.',
    capitalLegend: 'Gold DN: Santo Domingo, the national capital (Distrito Nacional). Santo Domingo province is a separate territory.',
    choose: 'Choose a province', chooseHelp: 'Select a shape on the map or a name below to open its sourced profile.',
    selected: 'Selected', district: 'National district', province: 'Province', seat: 'Administrative seat', unknown: 'Not recorded',
    people: 'people', perKm: 'people / km²', census: 'Census population', areaFact: 'Reported area', densityFact: 'Derived density',
    rank: 'National position', rankNote: 'Positions compare all 32 territories in this dataset. Equal values share a position; filtering does not change it.',
    densityNote: 'Density is population divided by reported area, rounded to one decimal. It is not a current estimate.',
    coastalYes: 'Included in the 2025 coastal inventory', coastalNo: 'Not included in the 2025 coastal inventory', coastalUnknown: 'Coastal classification not recorded',
    coastalNote: 'This is a province-scale classification, not a statement about a particular property or beach access.',
    focus: 'Zoom to this province', clearSelection: 'Clear selection', outside: 'This selection is outside your current filters.',
    factsSources: 'Facts & sources', source: 'Source', regionSource: 'Regional framework', boundarySource: 'Boundary source',
    boundaryNote: 'Generalized boundaries are for exploration. Reported areas come from ONE, not measurements of these shapes.',
    editions: 'Population and area: ONE General Census 2022. Administrative seats and coastal classification retain their separate source years.',
    list: 'Explore the territories', name: 'Name', selectedLink: 'The province link was not recognized. Choose a territory below.',
    shareTitle: 'Share this province', share: 'Share', copy: 'Copy link', whatsapp: 'Open WhatsApp', link: 'Public province link',
    copied: 'Province link copied.', shared: 'The device share dialog completed.', pending: 'Waiting for your device…', canceled: 'Sharing was canceled. Your link is still available below.',
    manual: 'Use the public link below to copy or share manually.', failed: 'The link could not be copied or shared. Use the public link below.',
    properties: 'Explore property options', sale: 'For sale in this map area', rent: 'Rentals in this map area',
    propertyNote: 'Includes listings by their recorded area within this territory and its subdivisions, or a reviewed public map location within its boundary. Exact map locations appear only when public. Unrecognized area labels are not assigned. Inventory can change after a count is checked.',
    professionals: 'Find property professionals', professionalAction: 'Sign in to the professionals directory',
    professionalNote: 'After signing in, use the directory’s own service and location filters. This province selection does not imply directory coverage.',
    languages: 'Language', sourceYear: 'Source year', returnMap: 'Back to the map',
    preview: 'Province preview', previewHint: 'Select to open the full sourced profile.',
  },
  es: {
    eyebrow: 'República Dominicana, en perspectiva', title: 'Un lugar para tu próxima etapa.',
    intro: 'Explora las 31 provincias y el Distrito Nacional. Compara su geografía, población y escala para conocer mejor las zonas que te interesan.',
    snapshot: 'Datos estadísticos de 2022', mapped: '32 territorios', public: 'Explora sin iniciar sesión',
    layers: 'Elige una vista del mapa', geography: 'Regiones', population: 'Población', density: 'Densidad', area: 'Superficie',
    search: 'Busca una provincia o región', placeholder: 'Prueba Puerto Plata, Samaná o Cibao…', region: 'Región', allRegions: 'Todas las regiones',
    coast: 'Clasificación costera', allCoasts: 'Todos los territorios', coastal: 'Incluidos en el inventario costero', inland: 'Fuera del inventario costero',
    clearFilters: 'Quitar filtros', results: 'territorios visibles', noResults: 'No hay territorios con estos filtros. Prueba otro nombre o quita los filtros.',
    map: 'Mapa interactivo de provincias', mapHelp: 'Arrastra para mover el mapa o utiliza los controles. Con el mapa enfocado, las flechas lo mueven, + / − cambian el zoom e Inicio restablece la vista. Enfoca una provincia y pulsa Entrar para abrir su ficha.',
    zoomIn: 'Acercar', zoomOut: 'Alejar', reset: 'Restablecer mapa', north: 'Mover al norte', south: 'Mover al sur', east: 'Mover al este', west: 'Mover al oeste',
    zoom: 'Zoom', regionalLegend: 'Agrupación regional oficial', numericLegend: 'Bandas relativas del conjunto completo de 2022',
    mapFailed: 'La geometría del mapa no está disponible. Puedes explorar todos los territorios en la lista inferior.',
    labelsPreparing: 'Preparando los nombres del mapa…',
    labelsUnavailable: 'No se han podido colocar todos los nombres con claridad en esta vista. Acerca el mapa o aplica filtros para ver más detalle. Todos los territorios siguen disponibles en la lista inferior.',
    mapViewport: 'Mapa de provincias desplazable', wideMapHelp: 'Este mapa rotulado es más ancho que la pantalla. Arrastra para explorarlo o enfoca el marco y usa las flechas para desplazarte. Inicio vuelve al comienzo.',
    capitalLegend: 'DN dorado: Santo Domingo, la capital nacional (Distrito Nacional). La provincia Santo Domingo es un territorio distinto.',
    choose: 'Elige una provincia', chooseHelp: 'Selecciona una zona del mapa o un nombre de la lista para abrir su ficha con fuentes.',
    selected: 'Seleccionada', district: 'Distrito nacional', province: 'Provincia', seat: 'Cabecera administrativa', unknown: 'Sin dato',
    people: 'habitantes', perKm: 'habitantes / km²', census: 'Población censada', areaFact: 'Superficie publicada', densityFact: 'Densidad calculada',
    rank: 'Posición nacional', rankNote: 'Las posiciones comparan los 32 territorios de este conjunto. Los valores iguales comparten posición; los filtros no la cambian.',
    densityNote: 'La densidad es la población dividida entre la superficie publicada, redondeada a un decimal. No es una estimación actual.',
    coastalYes: 'Incluida en el inventario costero de 2025', coastalNo: 'No incluida en el inventario costero de 2025', coastalUnknown: 'Clasificación costera sin dato',
    coastalNote: 'Es una clasificación territorial; no describe un inmueble concreto ni garantiza acceso a una playa.',
    focus: 'Acercar a esta provincia', clearSelection: 'Quitar selección', outside: 'Esta selección está fuera de los filtros actuales.',
    factsSources: 'Datos y fuentes', source: 'Fuente', regionSource: 'Marco regional', boundarySource: 'Fuente de los límites',
    boundaryNote: 'Los límites generalizados sirven para explorar. Las superficies publicadas proceden de la ONE, no de medir estas formas.',
    editions: 'Población y superficie: Informe General del Censo ONE 2022. Las cabeceras y la clasificación costera conservan sus propios años de referencia.',
    list: 'Explora los territorios', name: 'Nombre', selectedLink: 'No se reconoció el enlace de provincia. Elige un territorio de la lista.',
    shareTitle: 'Comparte esta provincia', share: 'Compartir', copy: 'Copiar enlace', whatsapp: 'Abrir WhatsApp', link: 'Enlace público de provincia',
    copied: 'Enlace de provincia copiado.', shared: 'Se completó el diálogo para compartir del dispositivo.', pending: 'Esperando al dispositivo…', canceled: 'Se canceló la acción. El enlace sigue disponible abajo.',
    manual: 'Utiliza el enlace público de abajo para copiarlo o compartirlo manualmente.', failed: 'No se pudo copiar o compartir. Utiliza el enlace público de abajo.',
    properties: 'Explora opciones inmobiliarias', sale: 'En venta en esta área del mapa', rent: 'Alquileres en esta área del mapa',
    propertyNote: 'Incluye anuncios por su área registrada en este territorio y sus subdivisiones, o por una ubicación pública revisada dentro del límite. Las ubicaciones exactas solo aparecen cuando son públicas. No se asignan áreas no reconocidas. El inventario puede cambiar después del conteo.',
    professionals: 'Encuentra profesionales inmobiliarios', professionalAction: 'Entrar al directorio de profesionales',
    professionalNote: 'Después de iniciar sesión, utiliza los filtros de servicio y ubicación del directorio. Seleccionar una provincia aquí no implica que haya cobertura en ella.',
    languages: 'Idioma', sourceYear: 'Año de referencia', returnMap: 'Volver al mapa',
    preview: 'Vista previa de la provincia', previewHint: 'Selecciona para abrir la ficha completa con fuentes.',
  },
} as const

type Pointer = { x: number; y: number }
type Gesture = { view: ExplorerView; point: Pointer; distance: number | null; moved: boolean; iso: string | null; scroll?: { x: number; y: number; client: Pointer; unit: number } }

export default function ProvinceExplorer({ locale }: { locale: ExplorerLocale }) {
  const text = copy[locale], uid = useId(), mapTitle = `${uid}-map`, mapHelp = `${uid}-help`, labelHelp = `${uid}-labels`, viewportHelp = `${uid}-scroll`, profileId = `${uid}-profile`
  const [selected, setSelected] = useState<string | null>(null), [hovered, setHovered] = useState<string | null>(null)
  const [activeArea, setActiveArea] = useState<CanonicalArea | null>(null), [viewportWidth, setViewportWidth] = useState(800)
  const wideCountry = viewportWidth < 800, mapWidth = wideCountry ? 1120 : viewportWidth
  const countryHeight = EXPLORER_HEIGHT
  const [navigationRevision, setNavigationRevision] = useState(0), [focusLocal, setFocusLocal] = useState(false)
  const [focusPreview, setFocusPreview] = useState<string | null>(null)
  const [previewPoint, setPreviewPoint] = useState<Pointer | null>(null), [previewPosition, setPreviewPosition] = useState<Pointer | null>(null)
  const [focused, setFocused] = useState<string>('DO-01'), [metric, setMetric] = useState<ExplorerMetric>('geography')
  const [query, setQuery] = useState(''), [region, setRegion] = useState(''), [coastal, setCoastal] = useState<CoastalFilter>('all')
  const [view, setView] = useState<ExplorerView>({ ...INITIAL_EXPLORER_VIEW }), [dragging, setDragging] = useState(false)
  const [invalidLink, setInvalidLink] = useState(false), [message, setMessage] = useState<string | null>(null), [sharing, setSharing] = useState(false)
  const svg = useRef<SVGSVGElement | null>(null), pointers = useRef(new Map<number, Pointer>()), gesture = useRef<Gesture | null>(null)
  const mapViewport = useRef<HTMLDivElement | null>(null), clientPointers = useRef(new Map<number, Pointer>())
  const countryMeasurementSvg = useRef<SVGSVGElement | null>(null)
  const [countryMeasurements, setCountryMeasurements] = useState<{ context: string; status: 'ready' | 'failed'; signature: string; footprints: CountryLabelFootprints } | null>(null)
  const previewCard = useRef<HTMLDivElement | null>(null), previewId = `${uid}-preview`
  const hoverTimer = useRef<number | null>(null), previewEngaged = useRef(false), activeShareURL = useRef<string | null>(null)
  const previewPointer = useRef(false), previewFocus = useRef(false)
  const currentView = useRef(view), busyShare = useRef(false), mounted = useRef(true), activeSelection = useRef(selected), activeLocale = useRef(locale)
  activeSelection.current = selected; activeLocale.current = locale
  const visible = useMemo(() => filterProvinces(profiles, query, region, coastal), [query, region, coastal])
  const visibleIds = useMemo(() => new Set(visible.map(profile => profile.iso as string)), [visible])
  const profile = profiles.find(item => item.iso === selected) ?? null, shape = shapes?.find(item => item.iso === selected)
  const previewIso = hovered ?? focusPreview
  const hover = !dragging && previewIso && visibleIds.has(previewIso) ? profiles.find(item => item.iso === previewIso) : undefined
  const hoverShape = hover ? shapes?.find(item => item.iso === hover.iso) : null
  const selectedShape = selected && visibleIds.has(selected) ? shapes?.find(item => item.iso === selected) : null
  const showLocal = Boolean(activeArea && visibleIds.has(activeArea.provinceISO))
  const hoverCenter = hoverShape ? { x: hoverShape.box.x + hoverShape.box.width / 2, y: hoverShape.box.y + hoverShape.box.height / 2 } : null
  const number = (value: number, digits = 0) => new Intl.NumberFormat(locale === 'es' ? 'es-DO' : 'en-US', { maximumFractionDigits: digits }).format(value)
  const metricText = (item: ProvinceProfile) => {
    const value = explorerMetricValue(item, metric)
    return metric === 'geography' ? item.region : value === null ? text.unknown : number(value, metric === 'population' ? 0 : metric === 'area' ? 2 : 1)
      + (metric === 'area' ? ' km²' : metric === 'density' ? ` ${text.perKm}` : ` ${text.people}`)
  }
  const values = profiles.map(item => explorerMetricValue(item, metric)).filter((value): value is number => value !== null).sort((a, b) => a - b)
  const thresholds = [1, 2, 3, 4].map(part => values[Math.max(0, Math.ceil(values.length * part / 5) - 1)] ?? 0)
  const fill = (item: ProvinceProfile) => metric === 'geography' ? regionColors[regions.indexOf(item.region) % regionColors.length]
    : bands[thresholds.filter(limit => (explorerMetricValue(item, metric) ?? -1) > limit).length]
  const rows = [...visible].sort((a, b) => metric === 'geography' ? a.name.localeCompare(b.name, locale)
    : (explorerMetricValue(b, metric) ?? -1) - (explorerMetricValue(a, metric) ?? -1) || a.name.localeCompare(b.name, locale))
  const shareUrl = activeArea ? `https://ilovedrrealty.com${explorerAreaPath(activeArea, locale)}` : selected ? provinceShareUrl(selected, locale) : null
  activeShareURL.current = shareUrl
  const whatsapp = activeArea && activeArea.level > 2 && shareUrl ? `https://wa.me/?${new URLSearchParams({ text: `${activeArea.name}: ${shareUrl}` })}` : selected ? provinceWhatsAppUrl(selected, locale) : null
  const selectedCanonical = activeArea ?? provinceArea(selected)
  const sale = selectedCanonical ? canonicalAreaPath(selectedCanonical, 'sale') : null, rent = selectedCanonical ? canonicalAreaPath(selectedCanonical, 'rent') : null
  const labelNames = useMemo(() => new Map(profiles.map(item => [item.iso as string, item.iso === 'DO-01' ? 'Santo Domingo (capital)' : item.name])), [])
  const labelShapes = useMemo(() => (shapes ?? []).map(item => ({ id: item.iso, path: item.path, box: item.box, label: areaLabelAnchor(item) })), [shapes])
  const labelFontCss = mapWidth < 640 ? 10 : 12, measurementScale = mapWidth / EXPLORER_WIDTH * view.scale
  const measurementContext = JSON.stringify([mapWidth, view.scale, labelFontCss, locale])
  const measurementVariants = useMemo(() => {
    const variants = new Map<string, { key: string; lines: readonly string[]; weight: 600 | 700 }>()
    for (const [id, name] of labelNames) for (const variant of countryLabelVariants(name)) {
      const weight = id === 'DO-01' ? 700 : 600, key = countryLabelMeasurementKey(variant.lines, labelFontCss, weight)
      variants.set(key, { key, lines: variant.lines, weight })
    }
    return [...variants.values()]
  }, [labelNames, labelFontCss])
  const countryMeasurementPhase = countryMeasurements?.context === measurementContext ? countryMeasurements.status : 'pending'
  const countryMeasurementsReady = countryMeasurementPhase === 'ready'
  const countryFootprints = countryMeasurements?.context === measurementContext && countryMeasurements.status === 'ready' ? countryMeasurements.footprints : EMPTY_COUNTRY_FOOTPRINTS
  const labelLayout = useMemo(() => countryAreaLabels(labelShapes.filter(item => visibleIds.has(item.id)), labelNames, view, mapWidth, countryHeight, ['DO-01'], countryFootprints), [labelShapes, visibleIds, labelNames, view, mapWidth, countryHeight, countryFootprints])
  const mapLabels = labelLayout.labels
  const labelStatus = countryMeasurementsReady ? labelLayout.status : countryMeasurementPhase === 'failed' ? 'invalid' : 'measuring'

  useEffect(() => {
    const root = countryMeasurementSvg.current
    if (!root) return
    let canceled = false, frame: number | null = null
    const failed = () => setCountryMeasurements({ context: measurementContext, status: 'failed', signature: '', footprints: EMPTY_COUNTRY_FOOTPRINTS })
    const measure = () => {
      frame = null
      if (canceled || document.fonts.status === 'loading') return
      try {
      const nodes = [...root.querySelectorAll<SVGTextElement>('text[data-country-measure-key]')]
      const footprints = new Map<string, { x: number; y: number; width: number; height: number }>(), styles: string[][] = []
      if (nodes.length !== measurementVariants.length) { failed(); return }
      for (const node of nodes) {
        const key = node.getAttribute('data-country-measure-key'), matrix = node.getScreenCTM()
        if (!key || !matrix || !measurementVariants.some(variant => variant.key === key)) { failed(); return }
        const css = getComputedStyle(node), unit = Math.hypot(matrix.a, matrix.b), origin = new DOMPoint(0, 0).matrixTransform(matrix), rect = node.getBoundingClientRect()
        const stroke = css.stroke === 'none' ? 0 : parseFloat(css.strokeWidth) * unit
        const box = { x: rect.left - origin.x - stroke / 2, y: rect.top - origin.y - stroke / 2, width: rect.width + stroke, height: rect.height + stroke }
        if (![unit, stroke, ...Object.values(box)].every(Number.isFinite) || unit <= 0 || stroke < 0 || box.width <= 0 || box.height <= 0
          || Math.abs(parseFloat(css.fontSize) * unit - labelFontCss) > .05) { failed(); return }
        footprints.set(key, box)
        styles.push([key, css.fontFamily, css.fontWeight, css.fontStyle, css.fontStretch, css.fontVariant, css.fontFeatureSettings, css.fontKerning, css.letterSpacing, css.wordSpacing])
      }
      if (footprints.size !== measurementVariants.length) { failed(); return }
      const signature = JSON.stringify([measurementContext, styles, [...footprints]])
      setCountryMeasurements(previous => previous?.context === measurementContext && previous.status === 'ready' && previous.signature === signature ? previous : { context: measurementContext, status: 'ready', signature, footprints })
      } catch { failed() }
    }
    const schedule = () => { if (!canceled) { if (frame !== null) cancelAnimationFrame(frame); frame = requestAnimationFrame(measure) } }
    const invalidate = () => { if (!canceled) { setCountryMeasurements(null); void document.fonts.ready.then(schedule) } }
    setCountryMeasurements(null)
    document.fonts.addEventListener('loading', invalidate)
    document.fonts.addEventListener('loadingdone', invalidate)
    document.fonts.addEventListener('loadingerror', invalidate)
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(invalidate)
    for (const node of root.querySelectorAll<SVGTextElement>('text[data-country-measure-key]')) observer?.observe(node)
    void document.fonts.ready.then(schedule)
    return () => {
      canceled = true
      if (frame !== null) cancelAnimationFrame(frame)
      observer?.disconnect()
      document.fonts.removeEventListener('loading', invalidate)
      document.fonts.removeEventListener('loadingdone', invalidate)
      document.fonts.removeEventListener('loadingerror', invalidate)
    }
  }, [measurementContext, measurementVariants, labelFontCss])

  const inlinePreview = viewportWidth < 640

  useEffect(() => {
    mounted.current = true
    const read = () => { const parsed = readExplorerAreaQuery(window.location.search), iso = parsed.area?.provinceISO ?? null
      activeSelection.current = iso; activeShareURL.current = parsed.area ? `https://ilovedrrealty.com${explorerAreaPath(parsed.area, locale)}` : null
      setSelected(iso); setActiveArea(parsed.area); setInvalidLink(parsed.invalid); setMessage(null); setHovered(null); setFocusPreview(null)
      setNavigationRevision(value => value + 1); setFocusLocal(false)
    }
    read(); window.addEventListener('popstate', read)
    return () => { mounted.current = false; pointers.current.clear(); clientPointers.current.clear(); gesture.current = null; if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current); window.removeEventListener('popstate', read) }
  }, [locale])
  useEffect(() => { if (!visibleIds.has(focused)) setFocused(visible[0]?.iso ?? 'DO-01') }, [visibleIds, focused, visible])
  useEffect(() => {
    if (hovered && !visibleIds.has(hovered)) setHovered(null)
    if (focusPreview && !visibleIds.has(focusPreview)) setFocusPreview(null)
  }, [visibleIds, hovered, focusPreview])
  useEffect(() => { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current) }, [visibleIds])
  useEffect(() => {
    if (inlinePreview || !hover || !mapViewport.current || !previewCard.current) { setPreviewPosition(null); return }
    const place = () => {
      if (!mapViewport.current || !previewCard.current) return
      const map = mapViewport.current.getBoundingClientRect(), card = previewCard.current.getBoundingClientRect()
      const right = Math.max(12, map.width - card.width - 12), bottom = Math.max(12, map.height - card.height - 12)
      const next = previewPoint ? { x: Math.max(12, Math.min(right, previewPoint.x + 18)), y: Math.max(12, Math.min(bottom, previewPoint.y + 18)) } : { x: 12, y: bottom }
      setPreviewPosition(previous => previous?.x === next.x && previous.y === next.y ? previous : next)
    }
    place()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(place); observer.observe(mapViewport.current); observer.observe(previewCard.current)
    return () => observer.disconnect()
  }, [hover, metric, locale, previewPoint, inlinePreview])
  useEffect(() => {
    const node = mapViewport.current
    if (!node || typeof ResizeObserver === 'undefined') return
    const update = () => { const width = node.getBoundingClientRect().width; setViewportWidth(Math.min(node.clientWidth || width, width) || 800) }
    update(); const observer = new ResizeObserver(update); observer.observe(node)
    return () => observer.disconnect()
  }, [showLocal])

  function applyView(next: ExplorerView) { currentView.current = constrainExplorerView(next); setView(currentView.current) }
  function resetMap() { applyView({ ...INITIAL_EXPLORER_VIEW }); mapViewport.current?.scrollTo({ left: 0, top: 0, behavior: 'auto' }) }
  function panMap(dx: number, dy: number) {
    const before = currentView.current
    if (wideCountry && mapViewport.current && svg.current) {
      const unit = svg.current.getBoundingClientRect().width / EXPLORER_WIDTH
      const left = mapViewport.current.scrollLeft, top = mapViewport.current.scrollTop
      mapViewport.current.scrollBy({ left: -dx * unit, top: -dy * unit, behavior: 'auto' })
      if (before.scale > 1) applyView(panExplorer(before, dx + (mapViewport.current.scrollLeft - left) / unit, dy + (mapViewport.current.scrollTop - top) / unit))
    } else applyView(panExplorer(before, dx, dy))
  }
  function choose(iso: string | null) {
    if (iso !== null && !profiles.some(item => item.iso === iso)) return
    openArea(provinceArea(iso))
  }
  function openArea(area: CanonicalArea | null) {
    const iso = area?.provinceISO ?? null, path = explorerAreaPath(area, locale)
    activeShareURL.current = area ? `https://ilovedrrealty.com${path}` : null
    activeSelection.current = iso; setSelected(iso); if (iso) setFocused(iso)
    setActiveArea(area); setHovered(null); setFocusPreview(null); setPreviewPoint(null); previewEngaged.current = false; previewPointer.current = false; previewFocus.current = false
    setNavigationRevision(value => value + 1); setFocusLocal(Boolean(area))
    if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current)
    pointers.current.clear(); clientPointers.current.clear(); gesture.current = null; setDragging(false)
    const target = shapes?.find(item => item.iso === iso)
    applyView(target ? focusProvince(target) : { ...INITIAL_EXPLORER_VIEW })
    setInvalidLink(false); setMessage(null)
    if (`${window.location.pathname}${window.location.search}` !== path) window.history.pushState(window.history.state, '', path)
  }
  function clearFilters() { setQuery(''); setRegion(''); setCoastal('all') }
  function point(event: ReactPointerEvent<SVGSVGElement>): Pointer | null {
    const box = event.currentTarget.getBoundingClientRect()
    return box.width > 0 && box.height > 0 ? { x: (event.clientX - box.left) / box.width * EXPLORER_WIDTH,
      y: (event.clientY - box.top) / box.height * countryHeight } : null
  }
  function down(event: ReactPointerEvent<SVGSVGElement>) {
    if (event.pointerType === 'mouse' && event.button !== 0 || pointers.current.size >= 2) return
    const p = point(event); if (!p) return
    setHovered(null); setFocusPreview(null); setPreviewPoint(null)
    const iso = (event.target as Element).closest('[data-province-iso]')?.getAttribute('data-province-iso') ?? null
    clientPointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    pointers.current.set(event.pointerId, p)
    if (wideCountry) {
      const box = event.currentTarget.getBoundingClientRect()
      for (const [id, client] of clientPointers.current) pointers.current.set(id, { x: (client.x - box.left) / box.width * EXPLORER_WIDTH, y: (client.y - box.top) / box.height * countryHeight })
    }
    const [a, b] = [...pointers.current.values()]
    gesture.current = b ? { view: currentView.current, point: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }, distance: Math.hypot(a.x - b.x, a.y - b.y), moved: true, iso: null }
      : { view: currentView.current, point: p, distance: null, moved: false, iso: iso && visibleIds.has(iso) ? iso : null,
        ...(wideCountry && mapViewport.current ? { scroll: { x: mapViewport.current.scrollLeft, y: mapViewport.current.scrollTop, client: { x: event.clientX, y: event.clientY }, unit: event.currentTarget.getBoundingClientRect().width / EXPLORER_WIDTH } } : {}) }
    event.currentTarget.setPointerCapture(event.pointerId); setDragging(true)
  }
  function move(event: ReactPointerEvent<SVGSVGElement>) {
    if (!pointers.current.has(event.pointerId) || !gesture.current) return
    const p = point(event); if (!p) return
    clientPointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY })
    pointers.current.set(event.pointerId, p)
    const start = gesture.current, [a, b] = [...pointers.current.values()]
    if (b && start.distance !== null && start.distance > 0) {
      const center = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
      applyView(panExplorer(zoomExplorer(start.view, Math.hypot(a.x - b.x, a.y - b.y) / start.distance, start.point), center.x - start.point.x, center.y - start.point.y))
    } else {
      const dx = start.scroll ? (event.clientX - start.scroll.client.x) / start.scroll.unit : p.x - start.point.x
      const dy = start.scroll ? (event.clientY - start.scroll.client.y) / start.scroll.unit : p.y - start.point.y
      if (Math.hypot(dx, dy) > 5) start.moved = true
      if (start.moved) {
        if (start.scroll && mapViewport.current) {
          mapViewport.current.scrollLeft = start.scroll.x - dx * start.scroll.unit
          mapViewport.current.scrollTop = start.scroll.y - dy * start.scroll.unit
          if (start.view.scale > 1) applyView(panExplorer(start.view, dx + (mapViewport.current.scrollLeft - start.scroll.x) / start.scroll.unit, dy + (mapViewport.current.scrollTop - start.scroll.y) / start.scroll.unit))
        } else applyView(panExplorer(start.view, dx, dy))
      }
    }
  }
  function end(event: ReactPointerEvent<SVGSVGElement>, canceled = false) {
    if (!pointers.current.has(event.pointerId)) return
    const start = gesture.current
    pointers.current.delete(event.pointerId)
    clientPointers.current.delete(event.pointerId)
    if (!canceled && pointers.current.size === 0 && start && !start.moved && start.iso) choose(start.iso)
    const remainingEntry = [...pointers.current.entries()][0], remaining = remainingEntry?.[1], client = remainingEntry && clientPointers.current.get(remainingEntry[0])
    gesture.current = remaining ? { view: currentView.current, point: remaining, distance: null, moved: true, iso: null,
      ...(wideCountry && mapViewport.current && client ? { scroll: { x: mapViewport.current.scrollLeft, y: mapViewport.current.scrollTop, client, unit: event.currentTarget.getBoundingClientRect().width / EXPLORER_WIDTH } } : {}) } : null
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId)
    setDragging(pointers.current.size > 0)
  }
  function previewAt(event: ReactPointerEvent<SVGPathElement>) {
    if (event.pointerType === 'touch' || dragging || pointers.current.size > 0) return
    const box = mapViewport.current?.getBoundingClientRect()
    if (!box) return
    setPreviewPoint({ x: event.clientX - box.left, y: event.clientY - box.top })
  }
  function previewProvince(iso: string, event: ReactPointerEvent<SVGPathElement>) {
    if (event.pointerType === 'touch' || dragging || pointers.current.size || previewEngaged.current) return
    if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current)
    if (!hovered || hovered === iso) { setHovered(iso); if (hovered !== iso) previewAt(event) }
    else { const x = event.clientX, y = event.clientY; hoverTimer.current = window.setTimeout(() => {
      const box = mapViewport.current?.getBoundingClientRect()
      if (!previewEngaged.current && box) { setHovered(iso); setPreviewPoint({ x: x - box.left, y: y - box.top }) }
    }, 160) }
  }
  async function share(native: boolean) {
    if (!selected || !shareUrl || busyShare.current) return
    const iso = selected, language = locale, expectedURL = shareUrl
    busyShare.current = true; setSharing(true); setMessage(null)
    try {
      if (native && typeof navigator.share === 'function') await navigator.share({ title: profile?.name ?? text.shareTitle, url: shareUrl })
      else if (!native && navigator.clipboard?.writeText) await navigator.clipboard.writeText(shareUrl)
      else { setMessage(text.manual); return }
      if (mounted.current && activeSelection.current === iso && activeLocale.current === language && activeShareURL.current === expectedURL) setMessage(native ? text.shared : text.copied)
    } catch (error) {
      if (mounted.current && activeSelection.current === iso && activeLocale.current === language && activeShareURL.current === expectedURL)
        setMessage(error && typeof error === 'object' && 'name' in error && error.name === 'AbortError' ? text.canceled : text.failed)
    } finally { busyShare.current = false; if (mounted.current) setSharing(false) }
  }

  return <main className="bg-paper2 pb-14 text-ink" data-province-explorer data-locale={locale}>
    <svg ref={countryMeasurementSvg} aria-hidden="true" focusable="false" width={1} height={1}
      style={{ position: 'absolute', left: 0, top: 0, width: 1, height: 1, opacity: 0, overflow: 'hidden', pointerEvents: 'none' }}>
      <g transform={`scale(${measurementScale})`}>
        {measurementVariants.map(variant => {
          const fontSize = labelFontCss / measurementScale
          return <text key={variant.key} data-country-measure-key={variant.key} x={0} y={0} textAnchor="middle" dominantBaseline="middle" fontSize={fontSize} fontWeight={variant.weight} fill="#fff" stroke="#122c3c" strokeWidth={fontSize / 7} paintOrder="stroke">
            {variant.lines.map((line, index) => <tspan key={index} x={0} dy={index ? fontSize * 1.25 : -(variant.lines.length - 1) * fontSize * 0.625}>{line}{index < variant.lines.length - 1 ? ' ' : ''}</tspan>)}
          </text>
        })}
      </g>
    </svg>
    <header className="relative overflow-hidden bg-ink text-white">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(48,143,152,0.38),transparent_65%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-24 top-12 h-96 w-96 rounded-full border border-white/10" />
      <div className="relative mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-14">
        <nav aria-label={text.languages} className="mb-6 flex justify-end gap-2 text-sm font-semibold">
          <Link href={activeArea ? explorerAreaPath(activeArea, 'en') : provinceExplorerPath(selected, 'en') ?? '/explore/'} hrefLang="en" aria-current={locale === 'en' ? 'page' : undefined} className="inline-flex min-h-11 items-center rounded-full border border-white/30 px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">English</Link>
          <Link href={activeArea ? explorerAreaPath(activeArea, 'es') : provinceExplorerPath(selected, 'es') ?? '/es/explore/'} hrefLang="es" aria-current={locale === 'es' ? 'page' : undefined} className="inline-flex min-h-11 items-center rounded-full border border-white/30 px-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">Español</Link>
        </nav>
        <p className="text-xs font-bold uppercase tracking-[.18em] text-[#ffd7ca]">{text.eyebrow}</p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">{text.title}</h1>
        <p className="mt-5 max-w-3xl leading-relaxed text-white/85">{text.intro}</p>
        <div className="mt-6 flex flex-wrap gap-2 text-xs font-semibold">{[text.mapped, text.snapshot, text.public].map(label => <span key={label} className="rounded-full border border-white/20 bg-white/5 px-3 py-2">{label}</span>)}</div>
      </div>
    </header>

    <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
      <section aria-label={text.layers} className="flex flex-wrap gap-2">
        {(['geography', 'population', 'density', 'area'] as const).map(layer => <button type="button" key={layer} data-province-metric={layer} aria-pressed={metric === layer} onClick={() => { if (activeArea) openArea(null); setMetric(layer) }}
          className={`${control} ${metric === layer ? '!border-ink !bg-ink !text-white' : ''}`}>{text[layer]}</button>)}
      </section>
      <form className="mt-4 grid items-end gap-3 rounded-2xl border border-line bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-[minmax(0,1.4fr)_1fr_1fr_auto]" onSubmit={event => event.preventDefault()}>
        <label className="block text-xs font-semibold" htmlFor={`${uid}-search`}>{text.search}<input id={`${uid}-search`} data-testid="province-search" value={query} maxLength={120} placeholder={text.placeholder} onChange={event => setQuery(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm font-normal outline-offset-2 focus-visible:outline-coral" /></label>
        <label className="block text-xs font-semibold" htmlFor={`${uid}-region`}>{text.region}<select id={`${uid}-region`} data-testid="province-region" value={region} onChange={event => setRegion(event.target.value)} className="mt-2 min-h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm font-normal focus-visible:outline-coral"><option value="">{text.allRegions}</option>{regions.map(value => <option key={value} value={value}>{value}</option>)}</select></label>
        <label className="block text-xs font-semibold" htmlFor={`${uid}-coast`}>{text.coast}<select id={`${uid}-coast`} data-testid="province-coast" value={coastal} onChange={event => setCoastal(event.target.value as CoastalFilter)} className="mt-2 min-h-11 w-full rounded-xl border border-line bg-paper px-3 text-sm font-normal focus-visible:outline-coral"><option value="all">{text.allCoasts}</option><option value="coastal">{text.coastal}</option><option value="inland">{text.inland}</option></select></label>
        <button type="button" className={control} onClick={clearFilters} disabled={!query && !region && coastal === 'all'}>{text.clearFilters}</button>
      </form>
      <p role="status" className="my-4 min-h-6 text-sm font-medium text-ink2" data-testid="province-status">{invalidLink ? text.selectedLink : `${number(visible.length)} ${text.results}${profile ? ` · ${text.selected}: ${profile.name}` : ''}`}</p>

      <div className="grid min-w-0 gap-5 xl:grid-cols-12">
        <section className="min-w-0 self-start xl:col-span-8" aria-labelledby={mapTitle}>
          <div className="overflow-hidden rounded-3xl border border-line bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
              <h2 id={mapTitle} className="font-semibold">{showLocal && activeArea ? `${text.map} · ${activeArea.name}` : text.map}</h2><span className="rounded-full bg-paper2 px-3 py-1 text-xs font-semibold">{showLocal ? locale === 'es' ? 'Límites de referencia2021' : 'Boundary reference2021' : <>{text.zoom} {number(view.scale, 1)}×</>}</span>
            </div>
            {showLocal && activeArea ? <ProvinceLocalMap key={`${activeArea.id}:${navigationRevision}`} area={activeArea} locale={locale} onNavigate={openArea} focusOnReady={focusLocal} /> : <>
            <div className="flex flex-wrap gap-1.5 px-3 py-3" role="group" aria-label={text.map}>
              <button type="button" className={control} aria-label={text.zoomIn} disabled={view.scale >= 12} onClick={() => applyView(zoomExplorer(currentView.current, 1.35))}>+</button>
              <button type="button" className={control} aria-label={text.zoomOut} disabled={view.scale <= 1} onClick={() => applyView(zoomExplorer(currentView.current, 1 / 1.35))}>−</button>
              <button type="button" className={control} onClick={resetMap}>{text.reset}</button>
              {(['north', 'south', 'west', 'east'] as const).map(direction => <button type="button" key={direction} className={control} aria-label={text[direction]} onClick={() => panMap(direction === 'east' ? -90 : direction === 'west' ? 90 : 0, direction === 'south' ? -75 : direction === 'north' ? 75 : 0)}><span aria-hidden="true">{{ north: '↑', south: '↓', west: '←', east: '→' }[direction]}</span></button>)}
            </div>
            <div className="border-t border-line px-4 py-3">
              <p data-testid="province-capital-legend" className="flex items-start gap-2 text-xs leading-relaxed text-ink2"><span aria-hidden="true" className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full border border-[#962b27] bg-[#ffd290]" /><span>{text.capitalLegend}</span></p>
              {wideCountry ? <p id={viewportHelp} data-testid="province-map-scroll-help" className="mt-2 text-xs leading-relaxed text-ink2">{text.wideMapHelp}</p> : null}
            </div>
            {shapes ? <div className="relative isolate bg-[#edf3f5]" onPointerLeave={() => { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current); if (!previewEngaged.current) setHovered(null) }}>
              <div ref={mapViewport} data-testid="province-map-scrollport" data-map-presentation={wideCountry ? 'wide' : 'fit'} data-map-canvas-width={mapWidth} data-map-viewport-width={viewportWidth} role="region" aria-label={text.mapViewport} aria-describedby={wideCountry ? `${viewportHelp} ${mapHelp}` : mapHelp} tabIndex={wideCountry ? 0 : -1} className={`${wideCountry ? 'overflow-auto' : 'overflow-hidden'} outline-offset-[-3px] focus-visible:outline-2 focus-visible:outline-coral`} style={wideCountry ? { maxHeight: 'min(70svh, 620px)' } : undefined}
                onKeyDown={event => { if (!wideCountry || event.target !== event.currentTarget) return
                  const moves: Record<string, [number, number]> = { ArrowLeft: [-120, 0], ArrowRight: [120, 0], ArrowUp: [0, -120], ArrowDown: [0, 120] }
                  if (moves[event.key]) { event.preventDefault(); event.currentTarget.scrollBy({ left: moves[event.key][0], top: moves[event.key][1], behavior: 'auto' }) }
                  else if (event.key === 'Home' || event.key === 'End') { event.preventDefault(); event.currentTarget.scrollTo({ left: event.key === 'Home' ? 0 : event.currentTarget.scrollWidth, top: event.key === 'Home' ? 0 : event.currentTarget.scrollHeight, behavior: 'auto' }) }
                }}>
              <svg ref={svg} data-testid="province-map" data-hovered-province={hovered ?? ''} data-focused-province={focusPreview ?? ''} data-selected-province={selected ?? ''} data-label-layout={labelStatus} data-label-unplaced={labelLayout.unplaced.length} aria-busy={countryMeasurementPhase === 'pending'} className={`block h-auto outline-offset-[-3px] focus-visible:outline-2 focus-visible:outline-coral ${dragging ? 'cursor-grabbing' : 'cursor-grab'}`} viewBox={`0 0 ${EXPLORER_WIDTH} ${countryHeight}`} role="group" tabIndex={0} aria-labelledby={mapTitle} aria-describedby={[mapHelp, wideCountry ? viewportHelp : '', labelStatus === 'placed' ? '' : labelHelp].filter(Boolean).join(' ')}
                style={{ width: mapWidth, maxWidth: 'none', touchAction: 'none', userSelect: 'none' }} onPointerDown={down} onPointerMove={move} onPointerUp={event => end(event)} onPointerCancel={event => end(event, true)}
                onLostPointerCapture={event => { if (pointers.current.has(event.pointerId)) end(event, true) }}
                onKeyDown={event => { if (event.target !== event.currentTarget) return
                  const moves: Record<string, [number, number]> = { ArrowLeft: [90, 0], ArrowRight: [-90, 0], ArrowUp: [0, 75], ArrowDown: [0, -75] }
                  if (moves[event.key]) { event.preventDefault(); panMap(...moves[event.key]) }
                  else if (['+', '=', '-', '_'].includes(event.key)) { event.preventDefault(); applyView(zoomExplorer(currentView.current, ['+', '='].includes(event.key) ? 1.35 : 1 / 1.35)) }
                  else if (event.key === 'Home') { event.preventDefault(); resetMap() }
                }}>
                <g transform={`translate(${view.x} ${view.y}) scale(${view.scale})`}>
                  {shapes.map(item => { const data = profiles.find(value => value.iso === item.iso)!, enabled = visibleIds.has(item.iso)
                    return <path key={item.iso} data-province-iso={item.iso} d={item.path} fill={enabled ? selected === item.iso && metric === 'geography' ? '#fff0d8' : fill(data) : '#d5dfe3'} fillRule="evenodd" vectorEffect="non-scaling-stroke" stroke={selected === item.iso ? '#dc6149' : '#ffffff'} strokeWidth={selected === item.iso ? 3 : hovered === item.iso ? 2 : 0.8}
                      role="button" aria-label={`${data.name} · ${metricText(data)}`} aria-pressed={selected === item.iso} aria-disabled={!enabled} aria-controls={profileId} tabIndex={enabled && focused === item.iso ? 0 : -1}
                      aria-describedby={hover?.iso === item.iso ? previewId : undefined}
                      className={`outline-none focus-visible:stroke-[#dc6149] focus-visible:[stroke-width:3px] ${enabled ? 'cursor-pointer hover:brightness-95 motion-safe:transition-[fill,stroke]' : 'pointer-events-none'}`}
                      onPointerEnter={event => { if (enabled) previewProvince(item.iso, event) }}
                      onPointerMove={event => { if (enabled && !hovered) previewProvince(item.iso, event) }}
                      onPointerLeave={() => { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current) }}
                      onFocus={event => { if (enabled) { setFocused(item.iso); if (event.currentTarget.matches(':focus-visible')) { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current); setHovered(null); setFocusPreview(item.iso); setPreviewPoint(null) } } }}
                      onBlur={event => { if (!previewCard.current?.contains(event.relatedTarget as Node)) setFocusPreview(current => current === item.iso ? null : current) }}
                      onClick={event => { if (enabled && event.detail === 0) choose(item.iso) }}
                      onKeyDown={event => { if (!enabled) return
                        if (event.key === 'Escape') { event.preventDefault(); setHovered(null); setFocusPreview(null); setPreviewPoint(null) }
                        else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); choose(item.iso) }
                        else if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', 'End'].includes(event.key)) {
                          event.preventDefault(); const ids = visible.map(value => value.iso), at = ids.indexOf(item.iso as typeof ids[number])
                          const next = event.key === 'Home' ? ids[0] : event.key === 'End' ? ids.at(-1) : ids[(at + (['ArrowLeft', 'ArrowUp'].includes(event.key) ? -1 : 1) + ids.length) % ids.length]
                          if (next) { setFocused(next); svg.current?.querySelector<SVGPathElement>(`[data-province-iso="${next}"]`)?.focus() }
                        }
                      }}><title>{`${data.name}: ${metricText(data)}`}</title></path>
                  })}
                  {selectedShape ? <path data-testid="province-selected-highlight" data-highlight-iso={selectedShape.iso} d={selectedShape.path} fill="none" stroke="#e10f1f" strokeWidth={4} fillRule="evenodd" vectorEffect="non-scaling-stroke"
                    aria-hidden="true" focusable="false" pointerEvents="none" style={{ pointerEvents: 'none', filter: 'drop-shadow(0 0 4px rgba(242,190,113,.9)) drop-shadow(0 0 7px rgba(225,15,31,.45))' }} /> : null}
                  {hover && hoverShape && hoverCenter ? <g data-testid="province-preview-layer" aria-hidden="true" focusable="false" pointerEvents="none" style={{ pointerEvents: 'none' }}>
                    <path data-testid="province-hover-preview" data-highlight-iso={hover.iso} data-preview-scale="1.23" d={hoverShape.path}
                      transform={`translate(${hoverCenter.x} ${hoverCenter.y}) scale(1.23) translate(${-hoverCenter.x} ${-hoverCenter.y})`}
                      fill={metric === 'geography' ? '#e10f1f' : fill(hover)} fillRule="evenodd" vectorEffect="non-scaling-stroke" stroke="#ffe1a1" strokeWidth={3.5}
                      aria-hidden="true" focusable="false" pointerEvents="none" className="motion-reduce:transform-none"
                      style={{ pointerEvents: 'none', filter: 'drop-shadow(0 0 8px rgba(225,15,31,.55)) drop-shadow(0 8px 10px rgba(6,24,49,.32))' }} />
                  </g> : null}
                  {mapLabels.map(label => <g key={label.id} data-province-label={label.id} data-label-name={label.name} data-label-display={label.display} data-anchor-x={label.anchor.x} data-anchor-y={label.anchor.y} data-label-box-x={label.box.x} data-label-box-y={label.box.y} data-label-box-width={label.box.width} data-label-box-height={label.box.height} aria-hidden="true" pointerEvents="none">
                    <title>{label.name}</title>
                    {label.leader ? <line data-label-leader={label.id} x1={label.leader.start.x} y1={label.leader.start.y} x2={label.leader.end.x} y2={label.leader.end.y} stroke="#456679" strokeWidth={1} vectorEffect="non-scaling-stroke" /> : null}
                    <text data-label-text x={label.point.x} y={label.point.y} textAnchor="middle" dominantBaseline="middle" fontSize={label.fontSize} fontWeight={label.id === 'DO-01' ? 700 : 600} fill={label.id === 'DO-01' ? '#ffe1a1' : '#fff'} stroke="#122c3c" strokeWidth={label.fontSize / 7} paintOrder="stroke" data-testid={label.id === 'DO-01' ? 'national-capital-label' : undefined}>{label.lines.map((line, index) => <tspan key={index} x={label.point.x} dy={index ? label.fontSize * 1.25 : -(label.lines.length - 1) * label.fontSize * 0.625}>{line}{index < label.lines.length - 1 ? ' ' : ''}</tspan>)}</text>
                    {label.id === 'DO-01' ? <circle cx={label.anchor.x} cy={label.anchor.y} r={label.fontSize / 4} fill="#ffd290" stroke="#962b27" strokeWidth={label.fontSize / 10} /> : null}
                  </g>)}
                </g>
              </svg>
              </div>
              {countryMeasurementPhase === 'pending' ? <p id={labelHelp} data-testid="province-label-layout-preparing" role="status" className="border-t border-line bg-white px-4 py-3 text-sm leading-relaxed text-ink2">{text.labelsPreparing}</p> : labelStatus !== 'placed' ? <p id={labelHelp} data-testid="province-label-layout-unavailable" role="status" className="border-t border-line bg-white px-4 py-3 text-sm leading-relaxed text-ink2">{text.labelsUnavailable}</p> : null}
              {hover ? <div ref={previewCard} id={previewId} role="region" aria-label={`${text.preview}: ${hover.name}`} data-testid="province-hover-card" data-preview-iso={hover.iso} data-preview-kind={hovered ? 'pointer' : 'focus'}
                className={inlinePreview ? "relative mx-3 my-3 rounded-2xl shadow-xl" : "absolute z-10 overflow-y-auto rounded-2xl shadow-xl"}
                onPointerEnter={() => { previewPointer.current = true; previewEngaged.current = true; if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current) }} onPointerLeave={() => { previewPointer.current = false; previewEngaged.current = previewFocus.current }}
                onFocusCapture={event => { previewFocus.current = event.target.matches(':focus-visible'); previewEngaged.current = previewPointer.current || previewFocus.current }} onBlurCapture={event => { if (!event.currentTarget.contains(event.relatedTarget as Node)) { previewFocus.current = false; previewEngaged.current = previewPointer.current; if (!previewEngaged.current) { setHovered(null); setFocusPreview(null) } } }}
                style={inlinePreview ? { width: 'calc(100% - 24px)' } : { width: 'min(300px, calc(100% - 24px))', maxHeight: 'calc(100% - 24px)', left: previewPosition?.x ?? 12, top: previewPosition?.y, bottom: previewPosition ? undefined : 12 }}>
                <ProvinceInventoryPopover key={hover.iso} area={provinceArea(hover.iso)!} locale={locale} compact onExplore={() => choose(hover.iso)} onClose={() => { if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current); setHovered(null); setFocusPreview(null); previewEngaged.current = false; previewPointer.current = false; previewFocus.current = false; svg.current?.focus() }} />
              </div> : null}
            </div> : <p role="alert" className="p-5 text-sm leading-relaxed">{text.mapFailed}</p>}
            <div className="border-t border-line p-4">
              <p id={mapHelp} className="text-xs leading-relaxed text-ink2">{text.mapHelp}</p>
              {metric === 'geography' ? <details className="mt-3 text-xs"><summary className="min-h-8 cursor-pointer font-semibold">{text.regionalLegend}</summary><ul className="mt-2 flex flex-wrap gap-x-4 gap-y-2">{regions.map((value, index) => <li key={value} className="flex items-center gap-2"><span aria-hidden="true" className="h-2.5 w-2.5 rounded-full" style={{ background: regionColors[index % regionColors.length] }} />{value}</li>)}</ul></details>
                : <div className="mt-3"><p className="text-xs font-semibold">{text.numericLegend}</p><div className="mt-2 flex h-2.5 overflow-hidden rounded-full" aria-hidden="true">{bands.map(color => <span key={color} className="flex-1" style={{ background: color }} />)}</div><div className="mt-1 flex justify-between text-xs text-ink2"><span>{number(values[0] ?? 0, metric === 'population' ? 0 : 1)}</span><span>{number(values.at(-1) ?? 0, metric === 'population' ? 0 : 1)}</span></div></div>}
            </div>
            </>}
          </div>
        </section>

        <aside id={profileId} data-testid="province-profile" className="min-w-0 xl:col-span-4 xl:row-span-2" aria-label={text.factsSources}>
          <div className="rounded-3xl border border-line bg-white p-5 shadow-sm sm:p-6 xl:sticky xl:top-28">
            {profile ? <>
              {activeArea && activeArea.level > 2 ? <div className="mb-5 rounded-2xl border border-line bg-paper2 p-3"><h2 data-testid="area-selected-name" className="text-xl font-semibold">{activeArea.name}</h2><p className="mt-1 text-xs leading-relaxed text-ink2">{locale === 'es' ? `Área local seleccionada. Los datos provinciales siguientes corresponden a ${profile.name}, no a esta subdivisión.` : `Selected local area. The province facts below describe ${profile.name}, not this subdivision.`}</p></div> : null}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-semibold"><span className="rounded-full bg-[#edf5f5] px-3 py-1.5 text-[#23666b]">{profile.iso === 'DO-01' ? text.district : text.province}</span><span className="text-ink2">{profile.iso}</span></div>
              <h2 className="mt-4 text-3xl font-semibold tracking-tight" data-testid="province-selected-name">{profile.name}</h2><p className="mt-2 text-sm font-medium text-ink2">{profile.region}</p>
              {!visibleIds.has(profile.iso) ? <p className="mt-3 rounded-xl bg-paper2 p-3 text-xs leading-relaxed">{text.outside} <button type="button" onClick={clearFilters} className="font-semibold text-sea underline">{text.clearFilters}</button></p> : null}
              <dl className="mt-5 grid gap-3">
                {([{ metric: 'population', label: text.census, value: profile.population, year: profile.populationYear, url: profile.sources.population, unit: text.people, digits: 0 },
                  { metric: 'area', label: text.areaFact, value: profile.areaKm2, year: profile.areaYear, url: profile.sources.area, unit: 'km²', digits: 2 },
                  { metric: 'density', label: text.densityFact, value: profile.densityPerKm2, year: 2022, url: profile.sources.population, unit: text.perKm, digits: 1 }] as const).map(fact => <div key={fact.metric} className="rounded-2xl border border-line bg-paper p-3.5">
                  <dt className="flex justify-between gap-2 text-xs font-semibold text-ink2"><span>{fact.label}</span><a href={fact.url} target="_blank" rel="noopener noreferrer" className="text-sea underline">{fact.year} ↗</a></dt>
                  <dd className="mt-1.5 text-2xl font-semibold tracking-tight">{number(fact.value, fact.digits)} <span className="text-xs font-normal tracking-normal text-ink2">{fact.unit}</span></dd>
                  <dd className="mt-1 text-xs text-ink2">{text.rank}: #{explorerRank(profiles, profile.iso, fact.metric)} / 32</dd>
                </div>)}
                <div className="border-b border-line py-2"><dt className="text-xs font-semibold text-ink2">{text.seat}</dt><dd className="mt-1 text-sm">{profile.capital ?? text.unknown}{profile.capitalYear && profile.sources.capital ? <> · <a href={profile.sources.capital} target="_blank" rel="noopener noreferrer" className="text-sea underline">{profile.capitalYear} ↗</a></> : null}</dd></div>
              </dl>
              <p className="mt-3 text-xs leading-relaxed text-ink2">{text.rankNote}</p><p className="mt-2 text-xs leading-relaxed text-ink2">{text.densityNote}</p>
              <div className="mt-4 rounded-xl border border-line p-3 text-xs leading-relaxed"><p className="font-semibold">{profile.coastal === null ? text.coastalUnknown : profile.coastal ? text.coastalYes : text.coastalNo}{profile.sources.coastal ? <> · <a href={profile.sources.coastal} target="_blank" rel="noopener noreferrer" className="text-sea underline">{text.source} ↗</a></> : null}</p><p className="mt-1.5 text-ink2">{text.coastalNote}</p></div>
              <div className="mt-4 flex flex-wrap gap-2"><button type="button" className={control} disabled={!shape} onClick={() => openArea(provinceArea(profile.iso))}>{text.focus}</button><button type="button" className={control} onClick={() => choose(null)}>{text.clearSelection}</button></div>
              <section data-testid="province-highlights" className="mt-5 border-t border-line pt-4" aria-label={locale === 'es' ? 'Qué distingue esta provincia' : 'What this province is known for'}>
                <h3 className="font-semibold">{locale === 'es' ? 'Conoce la provincia' : 'Discover the province'}</h3>
                {activeArea && activeArea.level > 2 ? <p className="mt-2 text-xs text-ink2">{locale === 'es' ? 'Contexto provincial: estos lugares no se atribuyen a cada subdivisión local.' : 'Province context: these places are not assigned to every local subdivision.'}</p> : null}
                <p className="mt-2 text-sm leading-relaxed">{PROVINCE_HIGHLIGHTS[profile.iso].knownFor[locale]}</p>
                <ul className="mt-3 space-y-3">{PROVINCE_HIGHLIGHTS[profile.iso].attractions.map((place, index) => <li key={index} className="rounded-xl bg-paper p-3 text-xs leading-relaxed"><strong className="text-sm">{place.name[locale]}</strong><p className="mt-1 text-ink2">{place.summary[locale]}</p>
                  {place.sharedWithISOs.length ? <p className="mt-1 text-ink2">{locale === 'es' ? 'Sitio compartido con: ' : 'Shared site with: '}{place.sharedWithISOs.map(iso => profiles.find(item => item.iso === iso)?.name ?? iso).join(', ')}</p> : null}
                  {place.currentAccess === 'UNVERIFIED_AFTER_OFFICIAL_TEMPORARY_CLOSURE_NOTICE' ? <p className="mt-1 font-semibold">{locale === 'es' ? 'Confirma el acceso: se documentó un cierre temporal oficial; no se verificó la reapertura.' : 'Confirm access: an official temporary closure was documented; reopening was not verified.'}</p> : place.currentAccess === 'REGULATED_VERIFY_CURRENT_RULES' ? <p className="mt-1 font-semibold">{locale === 'es' ? 'Acceso regulado: confirma las reglas vigentes.' : 'Regulated access: confirm current rules.'}</p> : null}
                  <a href={place.sources[0].url} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-8 items-center font-semibold text-sea underline">{text.source} ↗</a>
                </li>)}</ul><p className="mt-3 text-[11px] leading-relaxed text-ink2">{locale === 'es' ? 'Las fuentes documentan el lugar y su asociación territorial; no garantizan horarios, seguridad ni acceso actual.' : 'Sources document the place and its area association; they do not guarantee current hours, safety or access.'}</p>
              </section>

              <section className="mt-6 border-t border-line pt-5" aria-label={text.shareTitle} aria-busy={sharing}>
                <h3 className="font-semibold">{text.shareTitle}</h3><div className="mt-3 flex flex-wrap gap-2"><button type="button" className={control} disabled={sharing} onClick={() => { void share(false) }}>{text.copy}</button><button type="button" className={control} disabled={sharing} onClick={() => { void share(true) }}>{text.share}</button>{whatsapp ? <a href={whatsapp} target="_blank" rel="noopener noreferrer" className={control}>{text.whatsapp} ↗</a> : null}</div>
                <p role="status" aria-live="polite" data-testid="province-share-status" className="mt-2 min-h-5 text-xs font-medium leading-relaxed text-ink2">{sharing ? text.pending : message}</p>
                <label className="mt-3 block text-xs font-semibold" htmlFor={`${uid}-share`}>{text.link}<input id={`${uid}-share`} readOnly value={shareUrl ?? ''} className="mt-2 min-h-11 w-full rounded-xl border border-line bg-paper px-3 text-xs font-normal" onFocus={event => event.currentTarget.select()} /></label>
              </section>
              <section className="mt-6 border-t border-line pt-5" aria-label={text.properties}><h3 className="font-semibold">{text.properties}</h3><div className="mt-3 grid gap-2">{sale ? <Link data-testid="selected-area-sale-link" href={sale} className={`${control} !border-coral !bg-coral !text-white`}>{text.sale} · {selectedCanonical?.name} ↗</Link> : null}{rent ? <Link href={rent} className={control}>{text.rent} · {selectedCanonical?.name} ↗</Link> : null}</div><p className="mt-2 text-xs leading-relaxed text-ink2">{text.propertyNote}</p><p className="mt-2 text-[11px] leading-relaxed text-ink2">{areaSources.caution[locale]} <a href={areaSources.dataset} target="_blank" rel="noopener noreferrer" className="text-sea underline">HDX / OCHA · {areaSources.license} ↗</a></p></section>
              <section className="mt-5 border-t border-line pt-5" aria-label={text.professionals}><h3 className="font-semibold">{text.professionals}</h3><Link href="/login/?directory=professionals" className={`${control} mt-3 w-full`}>{text.professionalAction} ↗</Link><p className="mt-2 text-xs leading-relaxed text-ink2">{text.professionalNote}</p></section>
              <a href={profile.sources.region} target="_blank" rel="noopener noreferrer" className="mt-5 inline-flex min-h-11 items-center text-xs font-semibold text-sea underline">{text.regionSource} ↗</a>
            </> : <div className="py-9"><div aria-hidden="true" className="mb-6 grid h-14 w-14 place-items-center rounded-2xl border border-line bg-paper2 text-2xl text-sea">⌖</div><h2 className="text-2xl font-semibold">{text.choose}</h2><p className="mt-3 text-sm leading-relaxed text-ink2">{text.chooseHelp}</p></div>}
          </div>
        </aside>

        <section className="min-w-0 rounded-3xl border border-line bg-white p-4 shadow-sm sm:p-5 xl:col-span-8" aria-label={text.list}>
          <h2 className="text-lg font-semibold">{text.list}</h2>
          {rows.length ? <ul className="mt-3 grid max-h-[420px] gap-2 overflow-y-auto pr-1 sm:grid-cols-2">{rows.map(item => <li key={item.iso}><button type="button" data-province-list={item.iso} aria-controls={profileId} aria-pressed={selected === item.iso} onClick={() => choose(item.iso)} className={`flex min-h-16 w-full items-center justify-between gap-3 rounded-xl border px-3 py-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-coral motion-safe:transition-colors ${selected === item.iso ? 'border-coral bg-[#fff1eb]' : 'border-line bg-paper hover:border-sea'}`}>
            <span><span className="block text-sm font-semibold">{item.name}</span><span className="mt-1 block text-xs text-ink2">{metricText(item)}</span></span><span className="shrink-0 text-xs font-bold text-sea">{metric === 'geography' ? '↗' : `#${explorerRank(profiles, item.iso, metric)}`}</span>
          </button></li>)}</ul> : <p className="mt-4 rounded-xl bg-paper2 p-4 text-sm leading-relaxed">{text.noResults}</p>}
          {metric !== 'geography' ? <p className="mt-3 text-xs leading-relaxed text-ink2">{text.rankNote}</p> : null}
        </section>
      </div>
      <footer className="mt-7 rounded-2xl border border-line bg-white p-5 text-xs leading-relaxed text-ink2"><h2 className="font-semibold text-ink">{text.factsSources}</h2><p className="mt-2">{text.editions}</p><p className="mt-2">{areaSources.caution[locale]}</p><div className="mt-3 flex flex-wrap gap-4"><a href={sources.population.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-sea underline">ONE · 2022 ↗</a><a href={areaSources.dataset} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-sea underline">HDX / OCHA · {areaSources.validFrom} ↗</a><a href={areaSources.licenseURL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-sea underline">{areaSources.license} ↗</a></div><details className="mt-3"><summary className="min-h-8 cursor-pointer font-semibold">{locale === 'es' ? 'Fuente del mapa anterior' : 'Earlier map source'}</summary><a href={sources.geometry.metadataURL} target="_blank" rel="noopener noreferrer" className="text-sea underline">geoBoundaries · Natural Earth · {sources.geometry.representedYear} · Public Domain ↗</a></details></footer>
    </div>
  </main>
}
