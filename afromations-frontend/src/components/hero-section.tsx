'use client'

import { useEffect, useRef, useState } from 'react'

// The video is shown whole on every screen, with the words under it.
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
    <section className="border-b border-white/8 pt-16" aria-labelledby="home-hero-title">
      {/* The box is always 16:9, the same shape as the video, so no screen size crops it. */}
      <div className="relative mx-auto aspect-video w-full lg:max-w-[calc((100svh-15rem)*16/9)]">
        <video
          ref={video}
          className="h-full w-full object-contain"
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
          className="absolute bottom-3 right-3 min-h-11 rounded-full bg-black/60 px-4 text-xs font-medium text-(--af-cream)"
        >
          {playing ? 'Pause video' : 'Play video'}
        </button>
      </div>

      <div className="mx-auto w-full max-w-7xl px-5 py-8 sm:px-8 lg:flex lg:items-center lg:justify-between lg:gap-10 lg:px-12 lg:py-6">
        <div>
        <h1 id="home-hero-title" className="text-4xl font-extrabold leading-[1.05] tracking-[-0.04em] text-(--af-cream) sm:text-5xl" style={{ fontFamily: 'Sora, sans-serif' }}>
          Anime art from Seattle.
        </h1>
        <p className="mt-3 max-w-md text-lg text-(--af-cream)">Characters, murals and animation.</p>
        </div>
        <a href="#hana" className="af-btn-primary mt-6 lg:mt-0 lg:shrink-0 flex min-h-13 w-full items-center justify-center rounded-full px-8 text-base font-semibold sm:inline-flex sm:w-auto">
          Tell Hana what you need
        </a>
      </div>
    </section>
  )
}
