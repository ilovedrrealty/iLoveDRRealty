export type LandingLocale = 'en' | 'es'

export function supportedLandingLocale(value: unknown): LandingLocale | null {
  return value === 'en' || value === 'es' ? value : null
}

/** Dedicated language URLs win over the visitor's preference. Neutral pages start in English on SSR. */
export function landingRouteLocale(pathname: string | null): LandingLocale | null {
  if (!pathname) return null
  if (/^\/es(?:\/|$)/.test(pathname)) return 'es'
  if (/^\/explore\/?$/.test(pathname)) return 'en'
  if (/^\/(?:article|real-estate)(?:\/|$)/.test(pathname) || /^\/cabarete-real-estate\/?$/.test(pathname)) return 'en'
  return null
}
