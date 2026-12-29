import Link from 'next/link'
import { HeroSection } from '@/components/hero-section'
import { HanaChat } from '@/components/hana-chat'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'

const DUAL_COVER = 'https://raw.githubusercontent.com/executiveusa/AFROMATIONS/main/AFROMATIONS/Website/DUO/DUO.png'
const heading = 'text-3xl font-bold tracking-[-0.03em] text-(--af-cream) sm:text-4xl'
const sora = { fontFamily: 'Sora, sans-serif' }

export default function Home() {
  return (
    <main className="bg-(--af-black)">
      <Navbar />
      <HeroSection />

      <section id="hana" className="scroll-mt-16 border-b border-white/8 px-5 py-14 sm:px-8 sm:py-20" aria-labelledby="hana-title">
        <div className="mx-auto max-w-2xl">
          <h2 id="hana-title" className={heading} style={sora}>Talk to Hana</h2>
          <p className="mt-3 mb-6 text-base text-(--af-grey-light)">Five short questions. No account.</p>
          <HanaChat />
        </div>
      </section>

      <section className="border-b border-white/8 px-5 py-14 sm:px-8 sm:py-20" aria-labelledby="dual-title">
        <div className="mx-auto grid max-w-5xl items-center gap-8 sm:grid-cols-2">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={DUAL_COVER} alt="Drawing of DUAL" loading="lazy" className="w-full" />
          <div>
            <h2 id="dual-title" className={heading} style={sora}>DUAL</h2>
            <p className="mt-3 text-base leading-7 text-(--af-grey-light)">Our original anime series, set in Seattle in 2056.</p>
            <Link href="/dual" className="af-btn-secondary mt-6 inline-flex min-h-12 items-center rounded-full border px-7 text-base font-semibold">Meet DUAL</Link>
          </div>
        </div>
      </section>

      <section className="px-5 py-14 sm:px-8 sm:py-20" aria-labelledby="artists-title">
        <div className="mx-auto max-w-5xl">
          <h2 id="artists-title" className={heading} style={sora}>Are you an artist?</h2>
          <Link href="/apply?path=artist" className="af-btn-secondary mt-6 inline-flex min-h-12 items-center rounded-full border px-7 text-base font-semibold">Join as an artist</Link>
        </div>
      </section>

      <Footer />
    </main>
  )
}
