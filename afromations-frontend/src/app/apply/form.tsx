'use client'

import { useEffect, useState } from 'react'

const ARTIST_TYPES = [
  'Tattoo artist',
  'Anime artist',
  'Manga creator',
  'Character designer',
  'Illustrator',
  'Muralist',
  'Animator',
  'Musician with visual IP',
  'Other',
]

type ApplicationPath = 'artist' | 'project'
type OriginalCharacterStatus = 'yes' | 'in_progress' | 'no'

interface FormState {
  path: ApplicationPath
  name: string
  email: string
  age21Confirmed: boolean
  artistType: string[]
  cityAndShop: string
  portfolioUrl: string
  instagram: string
  hasOriginalCharacters: OriginalCharacterStatus
  collaborationGoal: string
  interests: string[]
  openToBuildInPublic: boolean
  budgetRange: string
  consent: boolean
  website: string
}

const INITIAL: FormState = {
  path: 'project',
  name: '',
  email: '',
  age21Confirmed: false,
  artistType: [],
  cityAndShop: '',
  portfolioUrl: '',
  instagram: '',
  hasOriginalCharacters: 'yes',
  collaborationGoal: '',
  interests: [],
  openToBuildInPublic: false,
  budgetRange: '',
  consent: false,
  website: '',
}

export function ApplicationForm() {
  const [form, setForm] = useState<FormState>(INITIAL)
  const [status, setStatus] = useState<'idle' | 'submitting' | 'success' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    const path = new URLSearchParams(window.location.search).get('path')
    if (path === 'artist' || path === 'project') {
      setForm((current) => ({ ...current, path }))
    }
  }, [])

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    setErrorMsg('')

    if (!form.name.trim() || !form.email.trim()) {
      setErrorMsg('Name and email are required.')
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      setErrorMsg('Check your email address. It should look like name@site.com.')
      return
    }
    if (form.path === 'artist' && !form.age21Confirmed) {
      setErrorMsg('You must confirm that you are 21 or older.')
      return
    }
    if (form.path === 'artist' && form.artistType.length === 0) {
      setErrorMsg('Select at least one artist type.')
      return
    }
    if (form.path === 'project' && !form.collaborationGoal.trim()) {
      setErrorMsg('Tell us about your project.')
      return
    }
    if (!form.consent) {
      setErrorMsg('Please tick the box that lets us save and contact you.')
      return
    }

    setStatus('submitting')

    const payload = {
      ...form,
      kind: form.path,
      message: form.collaborationGoal.trim(),
      artistType: form.path === 'artist' ? form.artistType : [],
    }

    try {
      const response = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })

      if (!response.ok) {
        const details = await response.text()
        throw new Error(details || 'Submission failed')
      }

      setStatus('success')
    } catch (error) {
      console.error('Artist application failed', error)
      setStatus('error')
      setErrorMsg('The form could not be submitted. Please try again in a few minutes.')
    }
  }

  if (status === 'success') {
    return (
      <div className="border border-emerald-500/30 bg-emerald-500/10 p-8 text-center" role="status">
        <div className="text-3xl text-emerald-300" aria-hidden="true">✓</div>
        <h2 className="mt-3 text-2xl font-bold" style={{ fontFamily: 'Sora, sans-serif' }}>Received.</h2>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-(--af-grey-light)">
          We review every message personally and will reply by email if it is a fit.
        </p>
      </div>
    )
  }

  return (
    <form onSubmit={submit} className="space-y-8" noValidate>
        <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
          <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" value={form.website} onChange={(event) => setForm((current) => ({ ...current, website: event.target.value }))} /></label>
        </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className="mb-2 block text-xs text-(--af-grey-light)">Your name *</span>
          <input
            type="text"
            required
            value={form.name}
            onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
            className="w-full border border-white/10 bg-white/5 px-4 py-3 text-sm text-(--af-cream) placeholder:text-(--af-grey-light) focus:border-white/30 focus:outline-none"
            placeholder="Your name"
          />
        </label>
        <label className="block">
          <span className="mb-2 block text-xs text-(--af-grey-light)">Email *</span>
          <input
            type="email"
            required
            value={form.email}
            onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
            className="w-full border border-white/10 bg-white/5 px-4 py-3 text-sm text-(--af-cream) placeholder:text-(--af-grey-light) focus:border-white/30 focus:outline-none"
            placeholder="you@example.com"
          />
        </label>
      </div>

      {form.path === 'artist' && (
        <>
          <label className="block">
            <span className="mb-2 block text-sm text-(--af-grey-light)">What kind of art? *</span>
            <select required value={form.artistType[0] ?? ''} onChange={(event) => setForm((current) => ({ ...current, artistType: event.target.value ? [event.target.value] : [] }))}
              className="min-h-12 w-full border border-white/10 bg-(--af-grey) px-4 text-base text-(--af-cream)">
              <option value="">Pick one</option>
              {ARTIST_TYPES.map((type) => <option key={type}>{type}</option>)}
            </select>
          </label>
          <label className="block">
            <span className="mb-2 block text-sm text-(--af-grey-light)">Link to your work</span>
            <input type="url" value={form.portfolioUrl} onChange={(event) => setForm((current) => ({ ...current, portfolioUrl: event.target.value }))} placeholder="https://"
              className="min-h-12 w-full border border-white/10 bg-white/5 px-4 text-base text-(--af-cream) placeholder:text-(--af-grey-light) focus:border-white/30 focus:outline-none" />
          </label>
        </>
      )}

      {form.path === 'project' && (
        <label className="block">
          <span className="mb-2 block text-sm text-(--af-grey-light)">What do you need? *</span>
          <textarea rows={5} value={form.collaborationGoal} onChange={(event) => setForm((current) => ({ ...current, collaborationGoal: event.target.value }))}
            placeholder="What it is, when you need it, and your budget"
            className="w-full resize-y border border-white/10 bg-white/5 px-4 py-3 text-base text-(--af-cream) placeholder:text-(--af-grey-light) focus:border-white/30 focus:outline-none" />
        </label>
      )}

      <div className="space-y-3 border border-white/10 bg-white/5 p-5">
        {form.path === 'artist' && (
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" checked={form.age21Confirmed} onChange={(event) => setForm((current) => ({ ...current, age21Confirmed: event.target.checked }))} className="mt-1 h-5 w-5 accent-(--af-red)" />
            <span className="text-sm text-(--af-grey-light)">I confirm that I am 21 years of age or older. *</span>
          </label>
        )}
        <label className="flex cursor-pointer items-start gap-3">
          <input
            type="checkbox"
            checked={form.consent}
            onChange={(event) => setForm((current) => ({ ...current, consent: event.target.checked }))}
            className="mt-1 accent-(--af-red)"
          />
          <span className="text-sm text-(--af-grey-light)">
            AFROMATIONS may save this and contact me about it. Sending it does not give away any rights, make a contract or promise a yes. *
          </span>
        </label>
      </div>

      {errorMsg && (
        <div className="border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-200" role="alert">
          {errorMsg}
        </div>
      )}

      <button
        type="submit"
        disabled={status === 'submitting'}
        className="af-btn-primary min-h-13 w-full rounded-full px-6 py-3.5 text-sm font-semibold disabled:cursor-wait disabled:opacity-50"
      >
        {status === 'submitting'
          ? 'Submitting…'
          : form.path === 'artist'
            ? 'Send my work'
            : 'Send my project'}
      </button>

    </form>
  )
}
