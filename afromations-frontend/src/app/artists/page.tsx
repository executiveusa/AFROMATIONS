import type { Metadata } from 'next'
import Link from 'next/link'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'
import { PageIntro, SectionLabel } from '@/components/site-primitives'

export const metadata: Metadata = {
  title: 'Artists — AFROMATIONS',
  description: 'The AFROMATIONS artist network: real creators, real work, real places, and future paid creative opportunities.',
}

export default function ArtistsPage() {
  return (
    <main className="min-h-screen bg-(--af-black) text-(--af-cream)">
      <Navbar />
      <PageIntro
        eyebrow="Artists"
        title="Real names. Real work. Real places."
        body="AFROMATIONS is building a visible artist network around credited creative work, collaboration, and future paid opportunities. Artist profiles are added only with each artist's approval."
      />

      <section className="border-t border-white/8 px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <div className="mx-auto max-w-7xl">
          <SectionLabel>Join the network</SectionLabel>
          <h2 className="mt-4 max-w-4xl text-3xl font-bold tracking-[-.04em] sm:text-5xl" style={{ fontFamily: 'Sora, sans-serif', textWrap: 'balance' }}>
            Build your creative world into something sustainable.
          </h2>
          <p className="mt-6 max-w-2xl text-sm leading-7 text-(--af-grey-light)">
            The artist pathway can support portfolio presentation, production, publishing, commissions, merchandise, licensing preparation, and practical operations.
          </p>
          <Link href="/apply?path=artist" className="af-btn-primary mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-7 text-sm font-semibold">Apply as an Artist</Link>
        </div>
      </section>
      <Footer />
    </main>
  )
}
