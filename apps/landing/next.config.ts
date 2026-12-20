import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  // Server rendering (not a fully static export) so sitemap.ts can revalidate
  // daily and newly published listings are reachable without another deploy.
  trailingSlash: true,
  images: { unoptimized: true },
  webpack(config, { dev, isServer }) {
    // Avoid Next 15's missing client reference when a concatenated module gets id 0.
    if (!dev && !isServer) {
      config.optimization ??= {}
      config.optimization.concatenateModules = false
    }
    return config
  },
}

export default nextConfig
