import type { MetadataRoute } from 'next'

export const dynamic = 'force-static'

// Landing robots are crawl-friendly on every build, including previews, so the
// public site can be checked before production. app.ilovedrrealty.com keeps its
// own Disallow: / file in the dashboard app.
const PRIVATE = [
  '/api/',
  '/admin/',
  '/account/',
  '/dashboard',
  '/login',
  '/signup',
  '/forgot-password',
  '/reset-password',
  '/verify',
  '/*?*sort=',
  '/*?*page=',
]

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: '/', disallow: PRIVATE },
    sitemap: 'https://ilovedrrealty.com/sitemap.xml',
  }
}
