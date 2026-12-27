import type { Metadata } from 'next'

export const SITE = 'https://ilovedrrealty.com'

const LOCATION_SLUGS = ['cabarete', 'sosua', 'samana-las-terrenas', 'santiago', 'puerto-plata', 'punta-cana']

/** Trailing-slash path. Next resolves it against metadataBase into an absolute canonical. */
export function canonicalPath(path: string): string {
  if (!path || path === '/') return '/'
  const [pathname, query] = path.split('?')
  const withLead = pathname.startsWith('/') ? pathname : `/${pathname}`
  const slashed = withLead.endsWith('/') ? withLead : `${withLead}/`
  return query ? `${slashed}?${query}` : slashed
}

export function languagePair(pathname: string): { en: string; es: string } | null {
  const path = canonicalPath(pathname.split('?')[0] || '/')
  if (path === '/explore/' || path === '/es/explore/') return { en: '/explore/', es: '/es/explore/' }
  if (path === '/' || path === '/es/bienes-raices-republica-dominicana/') {
    return { en: '/', es: '/es/bienes-raices-republica-dominicana/' }
  }
  const enLocation = path.match(/^\/real-estate\/([^/]+)\/$/)
  if (enLocation && LOCATION_SLUGS.includes(enLocation[1])) {
    return { en: path, es: `/es/bienes-raices/${enLocation[1]}/` }
  }
  const esLocation = path.match(/^\/es\/bienes-raices\/([^/]+)\/$/)
  if (esLocation && LOCATION_SLUGS.includes(esLocation[1])) {
    return { en: `/real-estate/${esLocation[1]}/`, es: path }
  }
  const enArticle = path.match(/^\/article\/([^/]+)\/$/)
  if (enArticle) return { en: path, es: `/es/article/${enArticle[1]}/` }
  const esArticle = path.match(/^\/es\/article\/([^/]+)\/$/)
  if (esArticle) return { en: `/article/${esArticle[1]}/`, es: path }
  if (path === '/cabarete-real-estate/' || path === '/es/bienes-raices-cabarete/') {
    return { en: '/real-estate/cabarete/', es: '/es/bienes-raices/cabarete/' }
  }
  return null
}

export function publicMetadata(input: {
  title: string
  description: string
  path: string
  languages?: Record<string, string>
  locale?: 'en_US' | 'es_DO'
  noindex?: boolean
}): Metadata {
  const path = canonicalPath(input.path)
  const languages = input.languages
    ? Object.fromEntries(Object.entries(input.languages).map(([code, href]) => [code, canonicalPath(href)]))
    : undefined
  return {
    title: { absolute: input.title },
    description: input.description,
    alternates: {
      canonical: path,
      ...(languages ? { languages } : {}),
    },
    openGraph: {
      title: input.title,
      description: input.description,
      url: path,
      locale: input.locale ?? 'en_US',
      siteName: 'I Love DR Realty',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title: input.title,
      description: input.description,
    },
    ...(input.noindex ? { robots: { index: false, follow: true } } : {}),
  }
}

export function breadcrumbJsonLd(items: { name: string; path?: string }[]) {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      ...(item.path ? { item: `${SITE}${canonicalPath(item.path)}` } : {}),
    })),
  }
}
