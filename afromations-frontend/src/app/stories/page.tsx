import type { Metadata } from 'next'
import Link from 'next/link'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'
import { PageIntro, SectionLabel } from '@/components/site-primitives'

export const metadata: Metadata = {
  title: 'Stories — AFROMATIONS',
  description: 'Artist interviews, behind-the-scenes work, DUAL development, and studio field notes from AFROMATIONS.',
}

export default function StoriesPage() {
  return (
    <main className="min-h-screen bg-(--af-black) text-(--af-cream)">
      <Navbar />
      <PageIntro
        eyebrow="Stories"
        title="The people, process, and worlds behind the work."
        body="Artist interviews, behind-the-scenes production, DUAL development, studio process, and community field notes live here."
      />

      <section className="border-t border-white/8 px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <div className="mx-auto max-w-7xl">
          <h2 className="max-w-3xl text-3xl font-bold tracking-[-.04em] sm:text-5xl" style={{fontFamily:'Sora, sans-serif'}}>The first stories are in the works.</h2>
          <Link href="/apply?path=project" className="af-btn-primary mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-7 text-sm font-semibold">Bring Us a Project</Link>
        </div>
      </section>
      <Footer />
    </main>
  )
}
