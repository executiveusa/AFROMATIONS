import type { Metadata, Viewport } from 'next'
import { I18nProvider } from '@/lib/i18n'
import './globals.css'

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: '#0a0a0a',
}

export const metadata: Metadata = {
  title: 'AFROMATIONS | Anime art from Seattle',
  description: 'Characters, murals and animation. Tell Hana what you need.',
  keywords: [
    'AFROMATIONS',
    'anime studio',
    'animation studio',
    'original IP',
    'manga',
    'artist collaboration',
    'Seattle artists',
    'community art',
  ],
  openGraph: {
    title: 'AFROMATIONS',
    description: 'Anime art from Seattle.',
    type: 'website',
  },
  twitter: {
    card: 'summary',
    title: 'AFROMATIONS',
    description: 'Anime art from Seattle.',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <head>
        <link
          href="https://fonts.googleapis.com/css2?family=DM+Sans:ital,opsz,wght@0,9..40,300;0,9..40,400;0,9..40,500;0,9..40,700;1,9..40,400&family=Sora:wght@400;600;700;800&family=Caveat:wght@400;500;600;700&family=Italianno&family=Tangerine:wght@400;700&family=Parisienne&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="grain">
        <I18nProvider>{children}</I18nProvider>
      </body>
    </html>
  )
}
