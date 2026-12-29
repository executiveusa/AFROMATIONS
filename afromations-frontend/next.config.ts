import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  outputFileTracingRoot: process.cwd(),
  images: {
    unoptimized: true,
  },
  // The chat page holds the creator's own AI key, so it may only talk to this site and OpenRouter.
  async headers() {
    return [{ source: '/', headers: [
      { key: 'Content-Security-Policy', value: "connect-src 'self' https://openrouter.ai; frame-ancestors 'none'; base-uri 'self'; form-action 'self'; object-src 'none'" },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    ] }]
  },
  // Thin or empty pages now point at the few that matter. Temporary, so they can come back.
  async redirects() {
    return [
      ['/work', '/dual'],
      ['/studio', '/'],
      ['/hana', '/'],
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
