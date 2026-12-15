import catalogData from './learningCatalog.json'

export type Localized = { en: string; es: string }
export type LearningSource = { id: string; title: string | Localized; url: string; authority: string; verifiedAt: string; note?: string }
export type LearningQuestion = { id: string; question: Localized; options: Localized[]; correctIndex: number; explanation: Localized }
export type LearningScenario = { situation: Localized; task: Localized; modelAnswer: Localized }
export type LearningModule = {
  id: string; title: Localized; summary: Localized; objective: Localized; minutes: number; level: string
  roles: string[]; sourceIds: string[]; learningPoints: Localized[]; checklist: Localized[]; quiz: LearningQuestion[]
  kind: 'course' | 'guide'
  scenario?: LearningScenario
}
export type LearningTerm = { id: string; term: Localized; definition: Localized; example: Localized; category: string; sourceIds: string[] }
export type LearningCatalog = { version: string; reviewedAt: string; sources: LearningSource[]; modules: LearningModule[]; glossary: LearningTerm[] }
export const learningCatalog: LearningCatalog = {
  ...catalogData,
  modules: catalogData.modules.map(module => ({ ...module, kind: module.kind === 'guide' ? 'guide' : 'course' })),
}
export const learningTracks = ['all', 'realtor', 'buyer', 'seller', 'investor', 'renter', 'landlord', 'property_manager', 'professional'] as const
export type LearningTrack = typeof learningTracks[number]
export const localize = (value: Localized, language: string) => language.startsWith('es') ? value.es : value.en
export const normalizeLearningSearch = (value: string) => value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
export function modulesForTrack(track: string) {
  return learningCatalog.modules.filter(module => {
    if (track === 'all' || track === 'admin') return true
    if (module.id === 'role-admin-platform-workflow') return false
    if (['buyer', 'seller'].includes(track) && [
      'dr-foundations', 'dr-service-marketing', 'dr-rentals-current-law', 'dr-property-operations', 'dr-aml-payment-integrity',
    ].includes(module.id)) return false
    return module.roles.includes(track) || module.roles.includes('all')
  })
}
export function searchModules(track: string, search: string) {
  const query = normalizeLearningSearch(search.trim())
  return modulesForTrack(track).filter(module => !query || normalizeLearningSearch([
    module.title.en, module.title.es, module.summary.en, module.summary.es,
    ...module.learningPoints.flatMap(point => [point.en, point.es]),
    ...module.checklist.flatMap(point => [point.en, point.es]),
    ...(module.scenario ? [module.scenario.situation.en, module.scenario.situation.es, module.scenario.task.en, module.scenario.task.es] : []),
  ].join(' ')).includes(query))
}
export function searchTerms(category: string, search: string) {
  const query = normalizeLearningSearch(search.trim())
  return learningCatalog.glossary.filter(term => (!category || term.category === category) && (!query || normalizeLearningSearch([
    term.term.en, term.term.es, term.definition.en, term.definition.es,
  ].join(' ')).includes(query)))
}
