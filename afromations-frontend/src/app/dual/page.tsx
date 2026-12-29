import type { Metadata } from 'next'
import Link from 'next/link'
import { Navbar } from '@/components/navbar'
import { Footer } from '@/components/footer'

export const metadata: Metadata = {
  title: 'DUAL — AFROMATIONS',
  description: 'DUAL is the original AFROMATIONS anime series, set in Seattle in 2056.',
}

const DUAL_COVER = 'https://raw.githubusercontent.com/executiveusa/AFROMATIONS/main/AFROMATIONS/Website/DUO/DUO.png'

export default function DualPage() {
  return (
    <main className="min-h-screen bg-(--af-black) text-(--af-cream)">
      <Navbar />

      <section className="relative isolate min-h-[88svh] overflow-hidden px-5 pb-16 pt-28 sm:px-8 lg:px-12">
        <div className="absolute inset-0 -z-20">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={DUAL_COVER} alt="" className="h-full w-full object-cover object-[62%_center] sm:object-center" />
        </div>
        <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(5,5,5,.98)_0%,rgba(5,5,5,.82)_38%,rgba(5,5,5,.25)_75%),linear-gradient(0deg,#0a0a0a_0%,transparent_52%)]" />
        <div className="mx-auto flex min-h-[70svh] max-w-7xl items-end lg:items-center">
          <div className="max-w-3xl">
            <h1 className="mt-5 text-7xl font-extrabold leading-[.86] tracking-[-.07em] sm:text-9xl lg:text-[10rem]" style={{ fontFamily: 'Sora, sans-serif' }}>
              DUAL
            </h1>
            <p className="mt-7 max-w-2xl text-base leading-8 text-(--af-grey-light) sm:text-lg">
              Our original anime series. Seattle, 2056, where it never stops raining.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link href="/manga" className="af-btn-primary inline-flex min-h-12 items-center justify-center rounded-full px-7 text-sm font-semibold">Read the manga</Link>
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </main>
  )
}
