import catalogue from '../data/drAreaCatalogue.json'
import type { ProvinceISO } from '../data/drProvinceProfiles'

export type AreaLevel = 2 | 3 | 4
export type CanonicalArea = Readonly<{
  id: string; name: string; sourceName: string; level: AreaLevel; parentId: string | null
  provinceId: string; provinceISO: ProvinceISO
  kind: 'province' | 'municipality' | 'municipal_district' | 'municipal_seat'; children: readonly string[]
  population?: number; populationYear?: 2022; populationSource?: string; populationEdition?: number
}>
export const AREA_MATCH = 'recorded_or_verified' as const
export const AREA_ASSOCIATION_VERSION = 'public-area-labels-v1-20261227' as const
export type AreaMatch = typeof AREA_MATCH
export type AppliedArea = Readonly<{ id: string; version: string; parent_id: string | null; level: AreaLevel; match_mode?: AreaMatch; association_version?: typeof AREA_ASSOCIATION_VERSION }>
export const AREA_VERSION = catalogue.version
export const CANONICAL_AREAS = catalogue.areas as readonly CanonicalArea[]
const byId = new Map(CANONICAL_AREAS.map(area => [area.id, area]))
export const areaById = (id: string | null | undefined): CanonicalArea | null => typeof id === 'string' ? byId.get(id) ?? null : null
export const provinceArea = (iso: string | null | undefined): CanonicalArea | null => CANONICAL_AREAS.find(area => area.level === 2 && area.provinceISO === iso) ?? null
export const areaChildren = (id: string): readonly CanonicalArea[] => areaById(id)?.children.map(child => byId.get(child)!).filter(Boolean) ?? []
export function areaAncestors(area: CanonicalArea): readonly CanonicalArea[] {
  const result: CanonicalArea[] = [area]
  for (let count = 0; result[0].parentId && count < 3; count++) {
    const parent = areaById(result[0].parentId)
    if (!parent) return []
    result.unshift(parent)
  }
  return result
}
export function readCanonicalAreaQuery(params: URLSearchParams): { area: CanonicalArea | null; invalid: boolean; matchMode?: AreaMatch } {
  const fields = ['area_id', 'area_version', 'area_match', 'area_association_version']
  if ([...params.keys()].some(key => /^area_(?:id|version|match|association_version)(?:\[|$)/.test(key) && !fields.includes(key))) return { area: null, invalid: true }
  const ids = params.getAll('area_id'), versions = params.getAll('area_version')
  const modes = params.getAll('area_match'), associations = params.getAll('area_association_version')
  if (!ids.length && !versions.length && !modes.length && !associations.length) return { area: null, invalid: false }
  if (params.toString().length > 2048 || ids.length !== 1 || versions.length !== 1 || versions[0] !== AREA_VERSION || params.has('spatial')) return { area: null, invalid: true }
  if ((modes.length || associations.length) && (modes.length !== 1 || modes[0] !== AREA_MATCH || associations.length !== 1 || associations[0] !== AREA_ASSOCIATION_VERSION)) return { area: null, invalid: true }
  const area = areaById(ids[0])
  return { area, invalid: !area, ...(area && modes.length ? { matchMode: AREA_MATCH } : {}) }
}
export function readExplorerAreaQuery(search: string): { area: CanonicalArea | null; invalid: boolean } {
  if (search.length > 2048) return { area: null, invalid: true }
  const params = new URLSearchParams(search), canonical = readCanonicalAreaQuery(params), provinces = params.getAll('province')
  if (canonical.invalid || provinces.length > 1) return { area: null, invalid: true }
  if (canonical.area) {
    if (provinces.length && canonical.area.provinceISO !== provinces[0]) return { area: null, invalid: true }
    return canonical
  }
  if (!provinces.length) return { area: null, invalid: false }
  const area = provinceArea(provinces[0])
  return { area, invalid: !area }
}
export function canonicalAreaPath(area: CanonicalArea, purpose: 'sale' | 'rent' = 'sale'): string {
  const params = new URLSearchParams({ purpose, area_id: area.id, area_version: AREA_VERSION, area_match: AREA_MATCH, area_association_version: AREA_ASSOCIATION_VERSION })
  return `/search/?${params}`
}
export function explorerAreaPath(area: CanonicalArea | null, locale: 'en' | 'es'): string {
  const base = locale === 'es' ? '/es/explore/' : '/explore/'
  if (!area) return base
  const params = new URLSearchParams({ province: area.provinceISO })
  if (area.level > 2) { params.set('area_id', area.id); params.set('area_version', AREA_VERSION) }
  return `${base}?${params}`
}
export function validateAppliedArea(value: unknown, requested: CanonicalArea, matchMode?: AreaMatch): AppliedArea {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('AREA_SCOPE_UNAVAILABLE')
  const row = value as Record<string, unknown>
  const keys = matchMode ? 'association_version,id,level,match_mode,parent_id,version' : 'id,level,parent_id,version'
  if ((matchMode !== undefined && matchMode !== AREA_MATCH) || Object.keys(row).sort().join(',') !== keys || row.id !== requested.id || row.version !== AREA_VERSION || row.parent_id !== requested.parentId || row.level !== requested.level
    || (matchMode && (row.match_mode !== AREA_MATCH || row.association_version !== AREA_ASSOCIATION_VERSION))) throw new Error('AREA_SCOPE_UNAVAILABLE')
  return { id: requested.id, version: AREA_VERSION, parent_id: requested.parentId, level: requested.level, ...(matchMode ? { match_mode: AREA_MATCH, association_version: AREA_ASSOCIATION_VERSION } : {}) }
}
export const areaKindLabel = (area: CanonicalArea, locale: 'en' | 'es'): string => ({
  province: locale === 'es' ? 'Provincia / distrito nacional' : 'Province / national district',
  municipality: locale === 'es' ? 'Municipio' : 'Municipality',
  municipal_district: locale === 'es' ? 'Distrito municipal' : 'Municipal district',
  municipal_seat: locale === 'es' ? 'Área de la cabecera municipal' : 'Municipal seat area',
})[area.kind]
