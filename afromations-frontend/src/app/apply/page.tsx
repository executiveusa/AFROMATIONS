import type { Metadata } from 'next'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'
import { ApplicationForm } from './form'
import { PageIntro } from '@/components/site-primitives'

export const metadata: Metadata = {
  title: 'Hire or join the studio | AFROMATIONS',
  description: 'Apply as an artist or bring AFROMATIONS a project.',
}

export default async function ApplyPage({ searchParams }: { searchParams: Promise<{ path?: string }> }) {
  const artist = (await searchParams).path === 'artist'
  return (
    <main className="min-h-screen bg-(--af-black) text-(--af-cream)">
      <Navbar />
      <PageIntro
        eyebrow="AFROMATIONS"
        title={artist ? 'Join as an artist.' : 'Hire the studio.'}
        body={artist ? 'Show us your work. We reply by email if there is a fit.' : 'Art, animation, murals, events or stories. Tell us what you need.'}
      />

      <section className="border-y border-white/8 px-5 py-16 sm:px-8 sm:py-24 lg:px-12">
        <div className="mx-auto max-w-4xl">
          <div className="border border-white/10 bg-white/[.025] p-5 sm:p-8">
            <ApplicationForm />
          </div>
        </div>
      </section>
      <Footer />
    </main>
  )
}
