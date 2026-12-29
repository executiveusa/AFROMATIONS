'use client'

import { useEffect, useRef, useState } from 'react'
import { hanaRequest, type HanaAnswers } from '@/lib/hana-request'

type Key = keyof HanaAnswers
const STEPS: { key: Key; ask: string; label: string; choices?: string[]; type?: string; autoComplete?: string }[] = [
  { key: 'projectType', ask: "Hi, I'm Hana. What do you want made?", label: 'What you want made', choices: ['A character', 'A mural', 'Animation', 'Something else'] },
  { key: 'details', ask: 'Tell me about it.', label: 'About your idea' },
  { key: 'timeline', ask: 'When do you need it?', label: 'When you need it', choices: ['This month', 'In 1 to 3 months', 'No rush'] },
  { key: 'name', ask: "What's your name?", label: 'Your name', autoComplete: 'name' },
  { key: 'email', ask: 'What email should the studio reply to?', label: 'Your email', type: 'email', autoComplete: 'email' },
]
const EMPTY: HanaAnswers = { projectType: '', details: '', timeline: '', name: '', email: '' }
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const bubble = 'max-w-[85%] rounded-2xl px-4 py-3 text-base leading-6'

export function HanaChat() {
  const [answers, setAnswers] = useState(EMPTY)
  const [step, setStep] = useState(0)
  const [draft, setDraft] = useState('')
  const [consent, setConsent] = useState(false)
  const [website, setWebsite] = useState('')
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle')
  const [error, setError] = useState('')
  const input = useRef<HTMLInputElement>(null)
  const touched = useRef(false)

  // Move the cursor along only after the visitor has started, so the page never jumps on load.
  useEffect(() => {
    if (touched.current) input.current?.focus({ preventScroll: true })
  }, [step])

  const current = STEPS[step]

  const answer = (value: string) => {
    const text = value.trim()
    if (!text) return setError('Type an answer first.')
    if (current.key === 'email' && !EMAIL.test(text)) return setError('That email looks wrong. Check it and try again.')
    touched.current = true
    setError('')
    setAnswers((a) => ({ ...a, [current.key]: text }))
    setDraft('')
    setStep((s) => s + 1)
  }

  const back = () => {
    const previous = STEPS[step - 1]
    setError('')
    setDraft(answers[previous.key])
    setStep(step - 1)
  }

  const send = async () => {
    if (!consent) return setError('Tick the box so the studio can contact you.')
    setStatus('sending')
    setError('')
    try {
      const response = await fetch('/api/intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(hanaRequest(answers, consent, website)),
      })
      if (!response.ok) throw new Error(String(response.status))
      setStatus('sent')
    } catch {
      setStatus('idle')
      setError('That did not send. Your answers are still here, try again in a minute.')
    }
  }

  return (
    <div className="border border-white/10 bg-white/[.025] p-4 sm:p-6">
      <div className="space-y-3" role="log" aria-live="polite">
        {STEPS.slice(0, step + 1).map((s, i) => (
          <div key={s.key} className="space-y-3">
            <p className={`${bubble} bg-(--af-grey-mid) text-(--af-cream)`}>{s.ask}</p>
            {i < step && <p className={`${bubble} ml-auto w-fit break-words bg-(--af-red) text-white`}>{answers[s.key]}</p>}
          </div>
        ))}
      </div>

      <div aria-hidden="true" className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>Website<input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} /></label>
      </div>

      {current && (
        <div className="mt-5">
          {current.choices && (
            <div className="mb-3 flex flex-wrap gap-2">
              {current.choices.map((choice) => (
                <button key={choice} type="button" onClick={() => answer(choice)} className="min-h-11 rounded-full border border-white/25 px-4 text-base text-(--af-cream) hover:border-white/60">
                  {choice}
                </button>
              ))}
            </div>
          )}
          <form
            className="flex gap-2"
            noValidate
            onSubmit={(e) => {
              e.preventDefault()
              answer(draft)
            }}
          >
            <input
              ref={input}
              type={current.type ?? 'text'}
              autoComplete={current.autoComplete ?? 'off'}
              aria-label={current.label}
              value={draft}
              maxLength={2000}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={current.choices ? 'Or type it' : current.label}
              className="min-h-12 min-w-0 flex-1 rounded-full border border-white/20 bg-white/5 px-5 text-base text-(--af-cream) placeholder:text-(--af-grey-light) focus:border-white/60 focus:outline-none"
            />
            <button type="submit" className="af-btn-primary min-h-12 rounded-full px-6 text-base font-semibold">Next</button>
          </form>
        </div>
      )}

      {!current && status !== 'sent' && (
        <div className="mt-5 space-y-4">
          <label className="flex items-start gap-3 text-base text-(--af-cream)">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-5 w-5 accent-(--af-red)" />
            AFROMATIONS can save this and email me about it.
          </label>
          <button type="button" onClick={send} disabled={status === 'sending'} className="af-btn-primary min-h-13 w-full rounded-full text-base font-semibold disabled:opacity-50">
            {status === 'sending' ? 'Sending…' : 'Send to the studio'}
          </button>
        </div>
      )}

      {status === 'sent' && (
        <p className={`${bubble} mt-3 bg-(--af-grey-mid) text-(--af-cream)`} role="status">
          Sent. If it&apos;s a fit, the studio will email {answers.email}.
        </p>
      )}

      {error && <p className="mt-3 text-sm text-red-300" role="alert">{error}</p>}

      {step > 0 && status !== 'sent' && (
        <button type="button" onClick={back} className="mt-3 min-h-11 text-sm text-(--af-grey-light) underline underline-offset-4">
          Change my last answer
        </button>
      )}
    </div>
  )
}
