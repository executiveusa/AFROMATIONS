import type { Metadata } from 'next'
import Link from 'next/link'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'
import { PageIntro } from '@/components/site-primitives'

export const metadata: Metadata = {
  title: 'Community — AFROMATIONS',
  description: 'AFROMATIONS community projects, artist opportunities, and creative collaboration pathways.',
}

export default function CommunityPage() {
  return (
    <main className="min-h-screen bg-(--af-black) text-(--af-cream)">
      <Navbar />
      <PageIntro
        eyebrow="Community"
        title="Community"
        body="Murals, events and youth projects in Seattle."
      />

      <section className="px-5 py-20 sm:px-8 sm:py-28 lg:px-12">
        <div className="mx-auto max-w-7xl">
          <h2 className="max-w-3xl text-3xl font-bold tracking-[-.04em] sm:text-5xl" style={{fontFamily:'Sora, sans-serif'}}>Have a project?</h2>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link href="/apply?path=project" className="af-btn-primary inline-flex min-h-12 items-center justify-center rounded-full px-7 text-sm font-semibold">I Have a Project</Link>
            <Link href="/apply?path=artist" className="af-btn-secondary inline-flex min-h-12 items-center justify-center rounded-full border px-7 text-sm font-semibold">I’m an Artist</Link>
          </div>
        </div>
      </section>
      <Footer />
    </main>
  )
}
