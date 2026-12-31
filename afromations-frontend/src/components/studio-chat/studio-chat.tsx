'use client'

import { Reply } from './reply'
import { PLAN_FULL, PLAN_SHOT } from '@/lib/studio/example-plan'
import { Navbar } from '@/components/navbar'
import { Fragment, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_IMAGE_MODEL, DEFAULT_TEXT_MODEL, STARTERS, KeyRejected, askHana, drawImage, imagePrompt, kindFromText, splitTranslation, wantsImage,
  type Kind, type Lettering, type Turn,
} from '@/lib/studio/hana'
import { blenderScript, parseLook } from '@/lib/studio/blender'
import { makeAnimatic } from '@/lib/studio/animatic'
import { clearChat, loadChat, saveChat } from '@/lib/studio/history'
import { finishConnect, forgetKey, readKey, saveKey, startConnect } from '@/lib/studio/connect'

type Message = Turn & { id: number; image?: string; under?: string; error?: boolean }

const EXAMPLES = [
  { label: 'A manga page', asked: 'Page one of a story about a girl who finds a talking paintbrush.', src: '/examples/manga.jpg', ja: '/examples/manga-ja.jpg', alt: 'The manga page Hana drew: a girl finds a paintbrush that talks', width: 848, height: 1264, max: '' },
  { label: 'A character', asked: 'A young courier from a rainy future Seattle who can hear machines.', src: '/examples/character.jpg', alt: 'The character Hana drew: a young courier with her bike in the rain', width: 700, height: 523, max: '' },
]

// The sample's Japanese lines in English, in reading order.
const MANGA_IN_ENGLISH = [
  'Grandpa\u2019s junk\u2026 it\u2019s all cobwebs.',
  'Hm\u2026? This brush\u2026',
  'Eek!?',
  'So you finally showed up, little miss. Left alone for fifty years, my bristles are stiff as a board. Bring me paper before I lose my temper!',
  'Th-the brush\u2026 talked!?',
]

// A request typed or picked before the AI was connected. It keeps its kind through setup and the sign in redirect.
const PENDING = 'hana.pending'
const readPending = (): { text: string; kind: Kind; starter: boolean } | null => {
  try {
    return JSON.parse(sessionStorage.getItem(PENDING) ?? 'null')
  } catch {
    return null
  }
}
const holdRequest = (text: string, kind: Kind, starter = false) => sessionStorage.setItem(PENDING, JSON.stringify({ text, kind, starter }))
const dropRequest = () => sessionStorage.removeItem(PENDING)

// Whatever the picture model returns, it is shown and saved in black and white.
const toInk = async (src: string) => {
  const img = new Image()
  img.src = src
  await img.decode()
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth
  canvas.height = img.naturalHeight
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(img, 0, 0)
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = 0.299 * pixels.data[i] + 0.587 * pixels.data[i + 1] + 0.114 * pixels.data[i + 2]
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas.toDataURL('image/png')
}

const download = (name: string, href: string) => {
  const a = document.createElement('a')
  a.href = href
  a.download = name
  a.click()
}

export function StudioChat() {
  const [messages, setMessages] = useState<Message[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState('')
  const [key, setKey] = useState('')
  const [typedKey, setTypedKey] = useState('')
  const [remember, setRemember] = useState(false)
  const [setup, setSetup] = useState(false)
  const [notice, setNotice] = useState('')
  const [textModel, setTextModel] = useState(DEFAULT_TEXT_MODEL)
  const [imageModel, setImageModel] = useState(DEFAULT_IMAGE_MODEL)
  const zoomRef = useRef<HTMLDialogElement>(null)
  const [zoom, setZoom] = useState<{ src: string; alt: string } | null>(null)
  const [whole, setWhole] = useState(false)
  useEffect(() => {
    if (zoom) zoomRef.current?.showModal()
  }, [zoom])
  const [lettering, setLettering] = useState<Lettering>('en')
  useEffect(() => {
    try {
      if (localStorage.getItem('hana.lettering') === 'ja') setLettering('ja')
    } catch {}
  }, [])
  const chooseLettering = (value: Lettering) => {
    setLettering(value)
    try {
      localStorage.setItem('hana.lettering', value)
    } catch {}
  }
  const letteringChoice = (
    <div className="flex items-center gap-2 text-sm" role="group" aria-label="Manga page lettering">
      <span className="text-(--af-grey-light)">Page lettering</span>
      {(['en', 'ja'] as const).map((value) => (
        <button key={value} type="button" onClick={() => chooseLettering(value)} aria-pressed={lettering === value} lang={value}
          className={`min-h-11 rounded-full border px-4 ${lettering === value ? 'border-white bg-white text-black' : 'border-white/20'}`}>
          {value === 'en' ? 'English' : '日本語'}
        </button>
      ))}
    </div>
  )
  const [picked, setPicked] = useState<Kind | null>(null)
  const [free, setFree] = useState(false)
  useEffect(() => {
    fetch('/api/free-try').then((r) => r.json()).then((d) => setFree(!!d.available)).catch(() => {})
  }, [])
  const pick = STARTERS.find((s) => s.kind === picked)
  const end = useRef<HTMLDivElement>(null)
  const nextId = useRef(1)

  useEffect(() => {
    setKey(readKey())
    const held = readPending()
    if (held?.starter) setPicked(held.kind)
    else if (held) setDraft(held.text)
    finishConnect()
      .then((connected) => {
        if (connected) {
          setKey(readKey())
          setNotice(held?.starter ? 'Connected. Tap Start below.' : held ? 'Connected. Press Send to start.' : 'Connected. Pick a starter or type what you want to make.')
        }
      })
      .catch((e: Error) => setNotice(e.message))
  }, [])

  useEffect(() => {
    if (messages.length) end.current?.scrollIntoView({ behavior: 'smooth', block: 'end' })
  }, [messages, busy])

  const add = (message: Omit<Message, 'id'>) => setMessages((all) => [...all, { ...message, id: nextId.current++ }])

  const [restored, setRestored] = useState(false)

  useEffect(() => {
    loadChat<Message>()
      .then((saved) => {
        if (!saved.length) return
        nextId.current = Math.max(...saved.map((m) => m.id)) + 1
        setMessages((now) => (now.length ? now : saved))
      })
      .catch(() => {})
      .finally(() => setRestored(true))
  }, [])

  useEffect(() => {
    if (restored && messages.length) saveChat(messages).catch(() => setNotice('This browser could not save the chat. Download anything you want to keep.'))
  }, [messages, restored])

  const newChat = () => {
    if (!window.confirm('Start a new chat? This removes the saved chat and pictures from this device.')) return
    clearChat().catch(() => {})
    dropRequest()
    setPicked(null)
    setMessages([])
    setVideo(null)
  }

  const [video, setVideo] = useState<{ url: string; type: string } | null>(null)
  const pictures = messages.flatMap((m) => (m.image ? [m.image] : []))

  const makeVideo = async () => {
    setNotice('')
    setBusy('Making your video… keep this tab open.')
    try {
      setVideo(await makeAnimatic(pictures))
    } catch (e) {
      setNotice((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const send = async (text: string, starter?: Kind) => {
    const request = text.trim()
    const kind = starter ?? kindFromText(request)
    if (!request || busy) return
    if (!key) {
      holdRequest(request, kind, !!starter)
      setPicked(starter ?? null)
      if (!starter) setDraft(request)
      setSetup(true)
      return
    }
    dropRequest()
    setPicked(null)
    if (!starter) setDraft('')
    setNotice('')
    add({ role: 'user', content: request })
    const history: Turn[] = [...messages.filter((m) => !m.error).map(({ role, content }) => ({ role, content })), { role: 'user', content: request }]
    try {
      setBusy('Hana is writing…')
      const reply = await askHana(key, textModel, kind, history, lettering)
      const [script, english] = kind === 'manga' ? splitTranslation(reply) : [reply, '']
      add({ role: 'assistant', content: script })
      if (wantsImage(kind)) {
        setBusy('Hana is drawing… this can take a minute.')
        const image = await toInk(await drawImage(key, imageModel, imagePrompt(kind, request, reply, lettering)))
        add({ role: 'assistant', content: kind === 'manga' ? 'Your first page.' : 'Your character.', image, under: english })
      }
    } catch (e) {
      if (e instanceof KeyRejected) {
        forgetKey()
        setKey('')
        setSetup(true)
        holdRequest(request, kind, !!starter)
        setPicked(starter ?? null)
        if (!starter) setDraft(request)
      }
      add({ role: 'assistant', content: (e as Error).message, error: true })
    } finally {
      setBusy('')
    }
  }

  // The one try the studio pays for. Uses the starter the visitor picked, or what they typed.
  const freeRequest = pick ? { kind: pick.kind, text: pick.prompt } : { kind: kindFromText(draft), text: draft.trim() }
  const canFree = free && !key && !!freeRequest.text && (freeRequest.kind === 'character' || freeRequest.kind === 'manga')

  const tryFree = async () => {
    if (!canFree || busy) return
    const { kind, text } = freeRequest
    setSetup(false)
    setNotice('')
    setBusy('Hana is writing and drawing… this can take a minute.')
    try {
      const response = await fetch('/api/free-try', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, request: text, lettering }) })
      const data = await response.json().catch(() => null)
      if (!response.ok || !data?.image) throw new Error(data?.error ?? 'Hana could not finish that. Please try again.')
      const image = await toInk(data.image)
      add({ role: 'user', content: text })
      const [script, english] = kind === 'manga' ? splitTranslation(data.reply) : [data.reply, '']
      add({ role: 'assistant', content: script })
      add({ role: 'assistant', content: kind === 'manga' ? 'Your first page.' : 'Your character.', image, under: english })
      dropRequest()
      setPicked(null)
      setDraft('')
      setFree(false)
      setNotice('That was your free one. Connect your AI to make more.')
    } catch (e) {
      setNotice((e as Error).message)
    } finally {
      setBusy('')
    }
  }

  const useTypedKey = () => {
    const value = typedKey.trim()
    if (!value) return
    saveKey(value, remember)
    setKey(value)
    setTypedKey('')
    setSetup(false)
  }

  return (
    <div className="flex min-h-[100svh] flex-col bg-(--af-black) text-(--af-cream)">
      {zoom && (
        <dialog ref={zoomRef} onClose={() => setZoom(null)} className="m-0 h-[100dvh] max-h-none w-screen max-w-none bg-(--af-black) p-0 text-(--af-cream)">
          <div className="flex h-full flex-col">
            <div className="flex items-center justify-between gap-3 px-3 py-2">
              <p className="text-sm text-(--af-grey-light)">{whole ? 'Tap the picture to zoom in.' : 'Drag to look around. Tap to see all of it.'}</p>
              <button type="button" onClick={() => zoomRef.current?.close()} className="min-h-11 rounded-full border border-white/25 px-5 text-sm font-semibold">Close</button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={zoom.src} alt={zoom.alt} onClick={() => setWhole((v) => !v)}
                className={whole ? 'h-full w-full cursor-zoom-in object-contain' : 'w-[250%] max-w-none cursor-zoom-out sm:mx-auto sm:w-full sm:max-w-3xl'} />
            </div>
          </div>
        </dialog>
      )}

      <Navbar action={
        <button type="button" onClick={() => setSetup((v) => !v)} aria-expanded={setup} className="min-h-11 whitespace-nowrap rounded-full border border-white/20 px-4 text-sm font-semibold">
          {key ? 'Your AI: connected' : 'Connect your AI'}
        </button>
      } />

      {setup && (
        <section aria-label="Connect your AI" className="fixed inset-x-0 bottom-0 z-30 max-h-[85svh] overflow-y-auto rounded-t-3xl border-t border-white/20 bg-(--af-grey) px-4 pb-6 pt-3 shadow-2xl">
          <div className="mx-auto max-w-2xl space-y-4">
            <button type="button" onClick={() => setSetup(false)} className="ml-auto block min-h-11 px-2 text-sm underline underline-offset-4">Close</button>
            {pick && !key && (
              <div>
                <h2 className="text-xl font-bold">{pick.title}</h2>
                <p className="mt-1 text-sm text-(--af-grey-light)">You get: {pick.needs.charAt(0).toLowerCase() + pick.needs.slice(1)}.</p>
              </div>
            )}
            {pick?.kind === 'manga' && letteringChoice}
            {canFree && (
              <>
                <button type="button" onClick={tryFree} className="af-btn-primary min-h-12 w-full rounded-full text-base font-semibold">Make it now, free</button>
                <p className="text-sm text-(--af-grey-light)">One free picture per visitor, paid by the studio. To make more, connect your own AI:</p>
              </>
            )}
            <ol className="list-decimal space-y-1 pl-5 text-base">
              <li>Make an account at OpenRouter, the AI service Hana uses.</li>
              <li>Add a few dollars of credit and set a spending limit.</li>
              <li>Come back here and {pick ? 'tap Start' : 'tell Hana what to make'}.</li>
            </ol>
            <p className="text-sm text-(--af-grey-light)">You pay OpenRouter, not us.</p>
            <button type="button" onClick={() => startConnect()} className={`${canFree ? 'border border-white/25' : 'af-btn-primary'} min-h-12 w-full rounded-full text-base font-semibold`}>
              Connect with OpenRouter
            </button>
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); useTypedKey() }}>
              <input type="password" autoComplete="off" value={typedKey} onChange={(e) => setTypedKey(e.target.value)} aria-label="OpenRouter key" placeholder="Or paste an OpenRouter key"
                className="min-h-12 min-w-0 flex-1 rounded-full border border-white/20 bg-white/5 px-5 text-base focus:border-white/60 focus:outline-none" />
              <button type="submit" className="min-h-12 rounded-full border border-white/25 px-5 text-base font-semibold">Use</button>
            </form>
            <label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="h-5 w-5 accent-(--af-red)" /> Remember a pasted key on this device</label>
            <p className="text-sm text-(--af-grey-light)">Your key stays in this browser and goes only to OpenRouter. We never receive it.</p>
            <details className="text-sm">
              <summary className="min-h-11 cursor-pointer py-2">Choose models</summary>
              <label className="mt-2 block">Writing model<input value={textModel} onChange={(e) => setTextModel(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/20 bg-white/5 px-3 text-base" /></label>
              <label className="mt-3 block">Picture model<input value={imageModel} onChange={(e) => setImageModel(e.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-white/20 bg-white/5 px-3 text-base" /></label>
            </details>
            {key && <button type="button" onClick={() => { forgetKey(); setKey('') }} className="min-h-11 text-sm underline underline-offset-4">Disconnect and forget my key</button>}
          </div>
        </section>
      )}

      <main className={`mx-auto w-full flex-1 px-4 pt-16 ${messages.length === 0 ? 'max-w-4xl' : 'max-w-2xl'}`}>
        {messages.length === 0 ? (
          <div className="pb-6 pt-4">
            <h1 className="text-2xl font-extrabold leading-tight tracking-[-0.03em] sm:text-4xl" style={{ fontFamily: 'Sora, sans-serif' }}>Make Japanese manga characters and pages.</h1>
            <ul className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {STARTERS.map((s) => (
                <li key={s.kind}>
                  <button type="button" onClick={() => send(s.prompt, s.kind)} className="h-full min-h-14 w-full rounded-2xl border border-white/25 px-3 py-2 text-left hover:border-white/60">
                    <span className="block text-sm font-semibold leading-snug">{s.title}</span>
                    <span className="mt-0.5 block text-xs leading-snug text-(--af-grey-light)">{s.needs}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-(--af-grey-light)">We don&apos;t charge for Hana. You connect your own AI account and pay it directly. In our test, a character and a manga page cost about 5 cents together.</p>
            <h2 className="mt-6 text-lg font-bold">What Hana made in our test</h2>
            <p className="text-sm text-(--af-grey-light)">Tap a picture to make it bigger.</p>
            <div className="mt-3 grid items-start gap-5 sm:grid-cols-2">
              {EXAMPLES.map((e) => {
                const japanese = !!e.ja && lettering === 'ja'
                const shown = japanese ? { ...e, src: e.ja!, alt: 'The same manga page with Japanese lettering' } : e
                return (
                  <figure key={e.src} className="rounded-2xl border border-white/15 p-3">
                    <figcaption className="text-sm"><span className="font-semibold">{e.label}.</span> <span className="text-(--af-grey-light)">We asked:</span> &ldquo;{e.asked}&rdquo;</figcaption>
                    {e.ja && <div className="mt-2">{letteringChoice}</div>}
                    <button type="button" onClick={() => { setWhole(true); setZoom(shown) }} aria-label={`Enlarge: ${shown.alt}`} className="mt-2 block w-full cursor-zoom-in">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={shown.src} alt={shown.alt} width={e.width} height={e.height} className={`mx-auto h-auto w-full rounded-lg ${e.max}`} />
                    </button>
                    {japanese && (
                      <div className="mt-2 text-sm leading-6">
                        <p className="text-(--af-grey-light)">We added the Japanese lettering to Hana&apos;s art. In English, right to left:</p>
                        <ol className="list-inside">
                          {MANGA_IN_ENGLISH.map((line) => <li key={line}>{line}</li>)}
                        </ol>
                      </div>
                    )}
                  </figure>
                )
              })}
              <figure className="rounded-2xl border border-white/15 p-3">
                <figcaption className="text-sm"><span className="font-semibold">A short video plan.</span> <span className="text-(--af-grey-light)">We asked:</span> &ldquo;A boxer walks to the ring while the city watches on screens.&rdquo;</figcaption>
                <p className="mt-2 text-sm leading-6"><span className="font-semibold">Shot {PLAN_SHOT[0]}, {PLAN_SHOT[1]}.</span> {PLAN_SHOT[2]}</p>
                <details className="mt-2 text-sm leading-6">
                  <summary className="min-h-11 cursor-pointer py-2 font-semibold">Read the whole plan</summary>
                  <Reply text={PLAN_FULL} />
                </details>
              </figure>
            </div>
            <details className="mt-6 border-t border-white/10 pt-2">
              <summary className="min-h-11 cursor-pointer py-2 text-base font-semibold">About Hana <span lang="ja" className="text-(--af-red)">花</span></summary>
              <p className="mt-2 text-base leading-7">Hana is our AI artist. Her character is a young woman warrior of Japan&apos;s Aizu clan.</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/hana/hero.jpg" alt="Hana in armor, facing a burning castle" width={1672} height={941} loading="lazy" className="mt-3 h-auto w-full rounded-xl brightness-125" />
            </details>
          </div>
        ) : (
          <div className="space-y-4 py-6" role="log" aria-live="polite">
            {messages.map((m, i) => {
              const look = m.role === 'assistant' ? parseLook(m.content) : null
              const hanaStarts = m.role === 'assistant' && messages[i - 1]?.role !== 'assistant'
              return (
                <Fragment key={m.id}>
                {hanaStarts && (
                  <p className="flex items-center gap-2 text-sm font-semibold">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src="/hana/face.jpg" alt="" width={32} height={32} className="h-8 w-8 rounded-full" />
                    Hana
                  </p>
                )}
                <div className={`hana-reveal max-w-[92%] rounded-2xl px-4 py-3 text-base leading-7 ${m.role === 'user' ? 'ml-auto w-fit bg-(--af-red) text-white' : m.error ? 'border border-red-400/40 text-red-200' : 'bg-(--af-grey)'}`}>
                  {m.role === 'assistant' ? <Reply text={look ? m.content.replace(/```[\s\S]*?```/, '').trim() : m.content} /> : <p className="whitespace-pre-wrap break-words">{m.content}</p>}
                  {look && (
                    <>
                      <ul className="mt-3 flex flex-wrap gap-2" aria-label={`${look.name} colors`}>
                        {[look.skin, look.hair_color, look.eyes, look.outfit_color, look.accent].map((c, i) => <li key={i} className="h-8 w-8 rounded-full border border-white/25" style={{ background: c }} />)}
                      </ul>
                      <p className="mt-2 text-sm">{look.name}: {look.outfit}, {look.ears} ears{look.hood ? ', hood' : ''}{look.tail ? ', tail' : ''}{look.prop === 'none' ? '' : `, ${look.prop.replace('_', ' ')}`}</p>
                      <button type="button" onClick={() => download('hana-character.py', `data:text/x-python;charset=utf-8,${encodeURIComponent(blenderScript(look))}`)} className="mt-3 min-h-11 rounded-full border border-white/25 px-4 text-sm font-semibold">Download Blender script</button>
                      <p className="mt-2 text-sm text-(--af-grey-light)">In Blender, open the Scripting tab, open this file and press Run. It replaces what is in the scene, so start with a new file. The top of the file shows how to make a picture and a 3D file without opening Blender.</p>
                    </>
                  )}
                  {m.image && (
                    <>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={m.image} alt={m.content} className="mt-3 w-full rounded-xl" />
                      <button type="button" onClick={() => download('hana.png', m.image!)} className="mt-3 min-h-11 rounded-full border border-white/25 px-4 text-sm font-semibold">Download picture</button>
                      {m.under && <div className="mt-3 text-sm leading-6"><Reply text={m.under} /></div>}
                    </>
                  )}
                </div>
                </Fragment>
              )
            })}
          </div>
        )}
        {messages.length > 0 && !busy && (
          <button type="button" onClick={newChat} className="mb-2 min-h-11 text-sm underline underline-offset-4">New chat</button>
        )}
        {pictures.length > 0 && (
          <div className="pb-4">
            <button type="button" onClick={makeVideo} disabled={!!busy} className="min-h-11 rounded-full border border-white/25 px-4 text-sm font-semibold disabled:opacity-50">
              Make a video from {pictures.length === 1 ? 'this picture' : `these ${pictures.length} pictures`}
            </button>
            {video && (
              <>
                <video src={video.url} controls playsInline muted className="mt-3 max-h-[70svh] w-full rounded-xl bg-black" />
                <button type="button" onClick={() => download(`hana.${video.type}`, video.url)} className="mt-3 min-h-11 rounded-full border border-white/25 px-4 text-sm font-semibold">Download video</button>
              </>
            )}
          </div>
        )}
        {busy && <p className="pb-4 text-sm text-(--af-grey-light)" role="status">{busy}</p>}
        {notice && <p className="pb-4 text-sm" role="status">{notice}</p>}
        <div ref={end} />
      </main>

      <footer className="sticky bottom-0 bg-(--af-black) px-4 pb-3 pt-2">
        {pick && key && !busy && !setup && (
          <button type="button" onClick={() => send(pick.prompt, pick.kind)} className="af-btn-primary mx-auto mb-2 block min-h-12 w-full max-w-2xl rounded-full px-5 text-base font-semibold">
            Start: {pick.title}
          </button>
        )}
        {messages.length > 0 && (
          <div className="mx-auto mb-2 flex max-w-2xl gap-2 overflow-x-auto" aria-label="Make something else">
            {STARTERS.map((s) => (
              <button key={s.kind} type="button" disabled={!!busy} onClick={() => send(s.prompt, s.kind)} className="min-h-11 shrink-0 rounded-full border border-white/20 px-4 text-sm disabled:opacity-50">{s.title}</button>
            ))}
          </div>
        )}
        <div className="mx-auto mb-2 max-w-2xl">{letteringChoice}</div>
        <form className="mx-auto flex max-w-2xl items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(draft) }}>
          <textarea value={draft} onChange={(e) => {
              const text = e.target.value
              setDraft(text)
              const held = readPending()
              if (!text.trim()) dropRequest()
              else if (held && !held.starter) holdRequest(text, held.kind)
            }} rows={1} aria-label="Message Hana" placeholder="Tell Hana what to make"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft) } }}
            className="min-h-12 max-h-40 min-w-0 flex-1 resize-none rounded-3xl border border-white/20 bg-white/5 px-5 py-3 text-base focus:border-white/60 focus:outline-none" />
          <button type="submit" disabled={!!busy} className="af-btn-primary min-h-12 rounded-full px-6 text-base font-semibold disabled:opacity-50">Send</button>
        </form>
      </footer>
    </div>
  )
}
