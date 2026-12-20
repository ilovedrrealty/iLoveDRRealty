'use client'

import { createContext, startTransition, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { I18nextProvider } from 'react-i18next'
import { createLandingI18n, type LandingTranslations } from '../i18n'
import { supportedLandingLocale, type LandingLocale } from '../lib/landingLocale'

type LanguageAction = (locale: LandingLocale) => Promise<void>
type CopyAction = (translations: LandingTranslations) => void
const Actions = createContext<{ language: LanguageAction; copy: CopyAction } | null>(null)

export function useLandingLanguage(): LanguageAction {
  const actions = useContext(Actions)
  if (!actions) throw new Error('Language actions require the website locale provider')
  return actions.language
}

export function useLandingCopy(): CopyAction {
  const actions = useContext(Actions)
  if (!actions) throw new Error('Website copy requires the website locale provider')
  return actions.copy
}

export default function I18nProvider({ children, routeLocale = null }: { children: React.ReactNode; routeLocale?: LandingLocale | null }) {
  const [selected, setSelected] = useState<LandingLocale>(routeLocale ?? 'en')
  const [translations, setTranslations] = useState<LandingTranslations>({})
  const locale = routeLocale ?? selected
  const instance = useMemo(() => createLandingI18n(locale, translations), [locale, translations])
  const language = useCallback<LanguageAction>(async next => {
    if (!supportedLandingLocale(next)) throw new Error('Unsupported website language')
    // Context updates are transitions; an exposed external translation store is
    // never mutated while another streamed boundary may still be hydrating.
    startTransition(() => setSelected(next))
    try { localStorage.setItem('ildr_lang', next) } catch { /* Preference storage is optional. */ }
  }, [])
  const copy = useCallback<CopyAction>(next => {
    const value = structuredClone(next ?? {})
    startTransition(() => setTranslations(value))
  }, [])
  const actions = useMemo(() => ({ language, copy }), [language, copy])
  useEffect(() => {
    if (routeLocale) { void language(routeLocale); return }
    try {
      const saved = supportedLandingLocale(localStorage.getItem('ildr_lang'))
      if (saved) void language(saved)
    } catch { /* SSR and hydration retain the same supported initial language. */ }
  }, [routeLocale, language])
  useEffect(() => {
    document.documentElement.lang = locale
    // react-i18next caches a same-language translator across context changes.
    // Invalidate it only after React commits the new, already-built instance.
    // This emits a notification; no exposed language or resource store changes.
    instance.emit('languageChanged', locale)
  }, [instance, locale])
  return <Actions.Provider value={actions}><I18nextProvider i18n={instance}>{children}</I18nextProvider></Actions.Provider>
}
