import type { Metadata } from 'next'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'
import { ApplicationForm } from './form'
import { PageIntro } from '@/components/site-primitives'

export const metadata: Metadata = {
  title: 'Send a request — AFROMATIONS',
  description: 'Apply as an artist or bring AFROMATIONS a project.',
}

export default function ApplyPage() {
  return (
    <main className="min-h-screen bg-(--af-black) text-(--af-cream)">
      <Navbar />
      <PageIntro
        eyebrow="AFROMATIONS"
        title="Send a request."
        body="Ask for work, or join as an artist."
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
