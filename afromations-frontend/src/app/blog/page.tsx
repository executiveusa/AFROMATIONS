'use client'

import { useI18n } from '@/lib/i18n'

export default function BlogPage() {
  const { t } = useI18n()

  return (
    <main className="min-h-screen bg-(--af-black)">
      {/* Nav back link */}
      <nav className="fixed top-0 left-0 right-0 z-50 border-b border-white/5 bg-(--af-black)/90 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <a href="/" className="flex items-center gap-2 text-sm font-bold tracking-widest text-(--af-red)">
            {t('nav.brand')}
            <span className="text-[10px] tracking-[0.3em] text-(--af-grey-light) uppercase">{t('nav.brand.sub')}</span>
          </a>
          <a
            href="/"
            className="text-xs tracking-wider text-(--af-grey-light) transition-colors hover:text-(--af-cream)"
          >
            ← Back
          </a>
        </div>
      </nav>

      <div className="mx-auto max-w-4xl px-6 pt-28 pb-20">
        {/* Header */}
        <p className="mb-3 text-[10px] font-medium tracking-[0.4em] text-(--af-red) uppercase">
          {t('blog.eyebrow')}
        </p>
        <h1
          className="text-3xl font-bold tracking-tight text-(--af-cream) sm:text-5xl"
          style={{ fontFamily: 'Sora, sans-serif' }}
        >
          {t('blog.title')}
        </h1>
        <p className="mt-4 max-w-lg text-sm leading-relaxed text-(--af-grey-light)">
          {t('blog.description')}
        </p>

        {/* IP & Legal Education Categories */}
        <div className="mt-10 mb-2">
          <p className="text-[10px] tracking-[0.4em] text-(--af-red) uppercase mb-4">IP &amp; Legal Education</p>
          <div className="flex flex-wrap gap-2">
            {[
              { label: 'AI & Copyright', href: '/blog/ai-copyright' },
              { label: 'Character Protection', href: '/blog/character-protection' },
              { label: 'Artist Contracts', href: '/blog/artist-contracts' },
              { label: 'Provenance', href: '/blog/provenance' },
              { label: 'Licensing', href: '/blog/licensing' },
              { label: 'Auctions', href: '/blog/auctions' },
            ].map((cat) => (
              <a
                key={cat.href}
                href={cat.href}
                className="rounded-full border border-white/10 px-4 py-1.5 text-xs text-(--af-grey-light) hover:border-(--af-red)/40 hover:text-(--af-cream) transition-colors"
              >
                {cat.label}
              </a>
            ))}
          </div>
        </div>

        <p className="mt-12 text-sm text-(--af-grey-light)">{t('blog.empty')}</p>
      </div>
    </main>
  )
}
