'use client'
import { useEffect } from 'react'
import { useLandingLanguage } from './I18nProvider'

// Dedicated routes are already rendered in their locale by the scoped provider.
// Persist that choice through its React-state action, never a shared i18next store.
export default function EsLangSync({ lang = 'es' }: { lang?: 'en' | 'es' }) {
  const changeLanguage = useLandingLanguage()
  useEffect(() => { void changeLanguage(lang) }, [changeLanguage, lang])
  return null
}
