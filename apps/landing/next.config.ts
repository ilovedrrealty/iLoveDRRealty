import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Server rendering (not a fully static export) so sitemap.ts can revalidate
  // daily and newly published listings are reachable without another deploy.
  trailingSlash: true,
  images: { unoptimized: true },
}

export default nextConfig
