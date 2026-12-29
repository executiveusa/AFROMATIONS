import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  images: {
    unoptimized: true,
  },
  // Thin or empty pages now point at the few that matter. Temporary, so they can come back.
  async redirects() {
    return [
      ['/work', '/dual'],
      ['/studio', '/'],
      ['/stories', '/'],
      ['/store/:path*', '/'],
      ['/artists', '/apply?path=artist'],
    ].map(([source, destination]) => ({ source, destination, permanent: false }))
  },
  transpilePackages: ['tegaki', '@yui540/comimi'],
  webpack(config) {
    config.module.rules.push({
      test: /\.ttf$/,
      type: 'asset/resource',
      generator: {
        filename: 'static/fonts/[hash][ext]',
      },
    })
    return config
  },
}

export default nextConfig
