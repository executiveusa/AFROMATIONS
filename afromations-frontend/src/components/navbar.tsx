'use client'

import { useEffect, useState } from 'react'
import type React from 'react'
import { cn } from '@/lib/utils'

const LINKS = [
  { label: 'Hire the studio', href: '/apply?path=project' },
  { label: 'Join as an artist', href: '/apply?path=artist' },
]

export function Navbar({ action }: { action?: React.ReactNode }) {
  const [open, setOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12)
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    document.body.style.overflow = open ? 'hidden' : ''
    return () => {
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <>
      <nav
        className={cn(
          'fixed inset-x-0 top-0 z-50 border-b border-white/5 transition-colors duration-200',
          scrolled || open ? 'bg-(--af-black)/95 backdrop-blur-md' : 'bg-(--af-black)'
        )}
        aria-label="Primary navigation"
      >
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-8">
          <a href="/" className="flex items-center gap-2 text-[13px] font-extrabold tracking-[0.06em] text-(--af-cream)" aria-label="AFROMATIONS home">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hana/face.jpg" alt="" width={36} height={36} className="h-9 w-9 rounded-full" />
            AFROMATIONS
          </a>

          <div className="hidden items-center gap-5 lg:flex">
            {LINKS.map((link) => (
              <a key={link.href} href={link.href} className="text-sm font-medium text-(--af-cream) transition-opacity hover:opacity-75">
                {link.label}
              </a>
            ))}
            {action ?? <a href="/" className="af-btn-primary rounded-full px-5 py-2 text-xs font-semibold">Talk to Hana</a>}
          </div>

          <div className="flex items-center gap-2 lg:hidden">
          {action ?? <a href="/" onClick={() => setOpen(false)} className="af-btn-primary flex min-h-11 items-center rounded-full px-4 text-sm font-semibold">Talk to Hana</a>}
          <button
            type="button"
            onClick={() => setOpen((value) => !value)}
            className="flex h-11 w-11 items-center justify-center text-(--af-cream) lg:hidden"
            aria-label={open ? 'Close menu' : 'Open menu'}
            aria-expanded={open}
          >
            <svg width="22" height="22" viewBox="0 0 22 22" fill="none" aria-hidden="true">
              <path
                d={open ? 'M5 5l12 12M5 17L17 5' : 'M4 6h14M4 11h14M4 16h14'}
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
              />
            </svg>
          </button>
          </div>
        </div>
      </nav>

      <div
        className={cn(
          'fixed inset-0 z-40 bg-(--af-black) px-5 pt-24 transition-opacity duration-200 lg:hidden',
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        )}
        aria-hidden={!open}
      >
        <nav className="border-t border-white/10">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              onClick={() => setOpen(false)}
              className="flex min-h-16 items-center justify-between border-b border-white/10 text-lg font-semibold text-(--af-cream)"
            >
              {link.label}
              <span aria-hidden="true">→</span>
            </a>
          ))}
        </nav>
        <a
          href="/"
          onClick={() => setOpen(false)}
          className="af-btn-primary mt-8 flex min-h-12 w-full items-center justify-center rounded-full px-6 text-sm font-semibold"
        >
          Talk to Hana
        </a>
      </div>
    </>
  )
}
