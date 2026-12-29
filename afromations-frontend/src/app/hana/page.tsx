import type { Metadata } from 'next'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'
import { HanaChat } from '@/components/hana-chat'

export const metadata: Metadata = {
  title: 'Hana — AFROMATIONS',
  description: 'Tell Hana what you want made.',
}

export default function HanaPage() {
  return (
    <main className="min-h-screen bg-(--af-black) text-(--af-cream)">
      <Navbar />
      <section className="px-5 pb-20 pt-24 sm:px-8 sm:pt-32">
        <div className="mx-auto max-w-2xl">
          <h1 className="text-4xl font-extrabold tracking-[-.04em] sm:text-5xl" style={{ fontFamily: 'Sora, sans-serif' }}>Hana</h1>
          <p className="mt-3 mb-6 text-base text-(--af-grey-light)">She takes requests for the studio. Five short questions.</p>
          <HanaChat />
        </div>
      </section>
      <Footer />
    </main>
  )
}
