'use client'

import { useEffect, useRef, useState } from 'react'

// The picture is 16:9. On phones it is shown whole, with the words under it,
// so nothing is cropped. Wide screens use it as the background.
export function HeroSection() {
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    video.current?.play().catch(() => {})
  }, [])

  const toggle = () => {
    const el = video.current
    if (!el) return
    if (el.paused) el.play().catch(() => {})
    else el.pause()
  }

  return (
    <section className="relative isolate border-b border-white/8 pt-16 lg:flex lg:min-h-[min(100svh,56.25vw)] lg:items-end lg:pt-0" aria-labelledby="home-hero-title">
      <div className="relative aspect-video w-full lg:absolute lg:inset-0 lg:-z-20 lg:aspect-auto">
        <video
          ref={video}
          className="h-full w-full object-cover"
          src="/media/dual-hero.mp4"
          poster="/media/dual-hero.jpg"
          muted
          loop
          playsInline
          preload="metadata"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          aria-label="DUAL, the AFROMATIONS anime character"
        />
        <button
          type="button"
          onClick={toggle}
          className="absolute bottom-3 right-3 min-h-11 rounded-full bg-black/60 px-4 text-xs font-medium text-(--af-cream) lg:bottom-6 lg:right-6"
        >
          {playing ? 'Pause video' : 'Play video'}
        </button>
      </div>
      <div className="pointer-events-none hidden lg:absolute lg:inset-0 lg:-z-10 lg:block lg:bg-[linear-gradient(90deg,rgba(5,5,5,.88)_0%,rgba(5,5,5,.45)_45%,rgba(5,5,5,0)_70%)]" aria-hidden="true" />

      <div className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 lg:px-12 lg:py-20">
        <h1 id="home-hero-title" className="max-w-xl text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] text-(--af-cream) sm:text-6xl" style={{ fontFamily: 'Sora, sans-serif' }}>
          Anime art from Seattle.
        </h1>
        <p className="mt-3 max-w-md text-lg text-(--af-cream)">Characters, murals and animation.</p>
        <a href="#hana" className="af-btn-primary mt-6 flex min-h-13 w-full items-center justify-center rounded-full px-8 text-base font-semibold sm:inline-flex sm:w-auto">
          Tell Hana what you need
        </a>
      </div>
    </section>
  )
}
