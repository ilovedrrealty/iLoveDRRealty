import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  output: 'export',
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
