'use client'

import { Reply } from './reply'
import { HANA } from '@/lib/studio/canon'
import { Fragment, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_IMAGE_MODEL, DEFAULT_TEXT_MODEL, STARTERS, KeyRejected, askHana, drawImage, imagePrompt, kindFromText, wantsImage,
  type Kind, type Turn,
} from '@/lib/studio/hana'
import { blenderScript, parseLook } from '@/lib/studio/blender'
import { makeAnimatic } from '@/lib/studio/animatic'
import { clearChat, loadChat, saveChat } from '@/lib/studio/history'
import { finishConnect, forgetKey, readKey, saveKey, startConnect } from '@/lib/studio/connect'

type Message = Turn & { id: number; image?: string; error?: boolean }

// A request typed or picked before the AI was connected. It keeps its kind through setup and the sign in redirect.
const PENDING = 'hana.pending'
const readPending = (): { text: string; kind: Kind } | null => {
  try {
    return JSON.parse(sessionStorage.getItem(PENDING) ?? 'null')
  } catch {
    return null
  }
}
const holdRequest = (text: string, kind: Kind) => sessionStorage.setItem(PENDING, JSON.stringify({ text, kind }))
const dropRequest = () => sessionStorage.removeItem(PENDING)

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
  const end = useRef<HTMLDivElement>(null)
  const nextId = useRef(1)

  useEffect(() => {
    setKey(readKey())
    const held = readPending()
    if (held) setDraft(held.text)
    finishConnect()
      .then((connected) => {
        if (connected) {
          setKey(readKey())
          setNotice(held ? 'Connected. Press Send to start.' : 'Connected. Pick a starter or type what you want to make.')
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

  const send = async (text: string, picked?: Kind) => {
    const kind = picked ?? readPending()?.kind ?? kindFromText(text)
    const request = text.trim()
    if (!request || busy) return
    if (!key) {
      holdRequest(request, kind)
      setDraft(request)
      setSetup(true)
      return
    }
    dropRequest()
    setDraft('')
    setNotice('')
    add({ role: 'user', content: request })
    const history: Turn[] = [...messages.filter((m) => !m.error).map(({ role, content }) => ({ role, content })), { role: 'user', content: request }]
    try {
      setBusy('Hana is writing…')
      const reply = await askHana(key, textModel, kind, history)
      add({ role: 'assistant', content: reply })
      if (wantsImage(kind)) {
        setBusy('Hana is drawing… this can take a minute.')
        const image = await drawImage(key, imageModel, imagePrompt(kind, request, reply))
        add({ role: 'assistant', content: kind === 'manga' ? 'Your first page.' : 'Your character.', image })
      }
    } catch (e) {
      if (e instanceof KeyRejected) {
        forgetKey()
        setKey('')
        setSetup(true)
        holdRequest(request, kind)
        setDraft(request)
      }
      add({ role: 'assistant', content: (e as Error).message, error: true })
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
      <header className="sticky top-0 z-20 flex items-center justify-between gap-3 border-b border-white/10 bg-(--af-black) px-4 py-2">
        <p className="flex items-center gap-2 text-sm font-extrabold tracking-[0.14em]">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/hana/face.jpg" alt="" width={36} height={36} className="h-9 w-9 rounded-full" />
          HANA <span className="font-normal tracking-normal text-(--af-grey-light) max-[419px]:hidden">by AFROMATIONS</span>
        </p>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => setSetup((v) => !v)} aria-expanded={setup} className="min-h-11 whitespace-nowrap rounded-full border border-white/20 px-4 text-sm font-semibold">
            {key ? 'Your AI: connected' : 'Connect your AI'}
          </button>
          <details className="relative">
            <summary aria-label="Menu" className="flex h-11 w-11 cursor-pointer list-none items-center justify-center text-xl [&::-webkit-details-marker]:hidden">☰</summary>
            <nav aria-label="More" className="absolute right-0 top-12 w-56 rounded-2xl border border-white/20 bg-(--af-grey) p-2 shadow-2xl">
              <a className="block rounded-lg px-3 py-3 text-base" href="/dual">DUAL, our series</a>
              <a className="block rounded-lg px-3 py-3 text-base" href="/apply?path=project">Hire the studio</a>
              <a className="block rounded-lg px-3 py-3 text-base" href="/apply?path=artist">Join as an artist</a>
              <a className="block rounded-lg px-3 py-3 text-sm text-(--af-grey-light)" href="/hana/SKILL.md" download>Hana&apos;s skill file, for developers</a>
            </nav>
          </details>
        </div>
      </header>

      {setup && (
        <section aria-label="Connect your AI" className="fixed inset-x-0 bottom-0 z-30 max-h-[85svh] overflow-y-auto rounded-t-3xl border-t border-white/20 bg-(--af-grey) px-4 pb-6 pt-3 shadow-2xl">
          <div className="mx-auto max-w-2xl space-y-4">
            <button type="button" onClick={() => setSetup(false)} className="ml-auto block min-h-11 px-2 text-sm underline underline-offset-4">Close</button>
            <p className="text-base">Hana needs an AI account to write and draw. OpenRouter is one: make an account there, add a few dollars of credit, and set a spending limit. You pay OpenRouter, not us.</p>
            <button type="button" onClick={() => startConnect()} className="af-btn-primary min-h-12 w-full rounded-full text-base font-semibold">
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

      <main className="mx-auto w-full max-w-2xl flex-1 px-4">
        {messages.length === 0 ? (
          <div className="pb-8 pt-5 sm:pt-8">
            <h1 className="text-3xl font-extrabold leading-tight tracking-[-0.03em] sm:text-4xl" style={{ fontFamily: 'Sora, sans-serif' }}>Make anime characters and manga pages.</h1>
            <p className="mt-2 text-base text-(--af-grey-light)">Tell Hana, our AI artist, what you want. She writes it and draws it, right on your phone.</p>
            <ul className="mt-4 grid grid-cols-2 gap-2">
              {STARTERS.map((s) => (
                <li key={s.kind}>
                  <button type="button" onClick={() => send(s.prompt, s.kind)} className="h-full min-h-24 w-full rounded-2xl border border-white/25 p-3 text-left hover:border-white/60">
                    <span className="block text-base font-semibold leading-snug">{s.title}</span>
                    <span className="mt-1 block text-sm leading-snug text-(--af-grey-light)">{s.needs}</span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-3 text-sm text-(--af-grey-light)">We don&apos;t charge for Hana. You connect your own AI account and pay it directly. In our test, one character and one manga page cost about 5 cents.</p>
            <h2 className="mt-6 text-lg font-bold">What Hana made in our test</h2>
            <div className="mt-3 grid grid-cols-2 items-start gap-2">
              {[['character', 'A character', 293, 439], ['manga', 'A manga page', 640, 954]].map(([file, label, w, h]) => (
                <figure key={file}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={`/examples/${file}.jpg`} alt={`${label} made by Hana`} width={Number(w)} height={Number(h)} className="h-auto w-full rounded-xl" />
                  <figcaption className="mt-1 text-sm text-(--af-grey-light)">{label}</figcaption>
                </figure>
              ))}
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/hana/hero.jpg" alt="Hana in armor, facing a burning castle" width={1672} height={941} loading="lazy" className="mt-6 h-auto w-full rounded-2xl brightness-125" />
            <details className="mt-6 border-t border-white/10 pt-2">
              <summary className="min-h-11 cursor-pointer py-2 text-base font-semibold">About Hana <span lang="ja" className="text-(--af-red)">花</span></summary>
              <p className="mt-2 text-sm text-(--af-grey-light)">{HANA.title}</p>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/hana/full.jpg" alt="Hana, full length, with her swords and bow" width={421} height={1123} loading="lazy" className="mx-auto mt-4 h-auto w-full max-w-xs rounded-xl" />
              <dl className="mt-4 space-y-3 text-base">
                {HANA.facts.map(([label, value]) => (
                  <div key={label}><dt className="text-sm text-(--af-grey-light)">{label}</dt><dd>{value}</dd></div>
                ))}
              </dl>
              <p className="mt-5 text-base leading-7">{HANA.backstory}</p>
              <blockquote className="mt-5 border-l-2 border-(--af-red) pl-4">
                <p lang="ja" className="text-base leading-7">{HANA.mottoJa}</p>
                <p className="mt-2 text-sm text-(--af-grey-light)">{HANA.motto}</p>
              </blockquote>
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
        {messages.length > 0 && (
          <div className="mx-auto mb-2 flex max-w-2xl gap-2 overflow-x-auto" aria-label="Make something else">
            {STARTERS.map((s) => (
              <button key={s.kind} type="button" disabled={!!busy} onClick={() => send(s.prompt, s.kind)} className="min-h-11 shrink-0 rounded-full border border-white/20 px-4 text-sm disabled:opacity-50">{s.title}</button>
            ))}
          </div>
        )}
        <form className="mx-auto flex max-w-2xl items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(draft) }}>
          <textarea value={draft} onChange={(e) => {
              const text = e.target.value
              setDraft(text)
              const held = readPending()
              if (!text.trim()) dropRequest()
              else if (held) holdRequest(text, held.kind)
            }} rows={1} aria-label="Message Hana" placeholder="Tell Hana what to make"
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(draft) } }}
            className="min-h-12 max-h-40 min-w-0 flex-1 resize-none rounded-3xl border border-white/20 bg-white/5 px-5 py-3 text-base focus:border-white/60 focus:outline-none" />
          <button type="submit" disabled={!!busy} className="af-btn-primary min-h-12 rounded-full px-6 text-base font-semibold disabled:opacity-50">Send</button>
        </form>
      </footer>
    </div>
  )
}
