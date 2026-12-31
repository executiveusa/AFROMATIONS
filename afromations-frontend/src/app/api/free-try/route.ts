// The studio's key is read here and never sent to the browser.
import { createHmac } from 'node:crypto'
import { BlobPreconditionFailedError, del, list, put } from '@vercel/blob'
import { NextRequest, NextResponse } from 'next/server'
import { MAX_REQUEST, MAX_TRIES, freeBodies, isFreeKind, keyIsCapped, reserve, type Ledger } from '@/lib/free-try'
import { API, DEFAULT_IMAGE_MODEL, DEFAULT_TEXT_MODEL, askHana, drawImage } from '@/lib/studio/hana'

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'
export const maxDuration = 60

const COOKIE = 'hana_free'

const ledger: Ledger = {
  claim: async (path) => {
    try {
      await put(path, '1', { access: 'private', addRandomSuffix: false, allowOverwrite: false, contentType: 'text/plain' })
      return true
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError || /already exists/i.test((error as Error).message)) return false
      throw error // storage is down: give nothing away
    }
  },
  count: async (prefix) => (await list({ prefix, limit: MAX_TRIES + 1 })).blobs.length,
  release: async (path) => {
    const found = (await list({ prefix: path, limit: 1 })).blobs[0]
    if (found) await del(found.url)
  },
}

const studioKey = async () => {
  const key = process.env.OPENROUTER_FREE_KEY
  if (!key) return null
  const response = await fetch(`${API}/key`, { headers: { Authorization: `Bearer ${key}` }, cache: 'no-store' })
  const data = await response.json().catch(() => null)
  return response.ok && keyIsCapped(data?.data) ? key : null
}

const visitorId = (request: NextRequest, secret: string) => {
  // Vercel sets this header itself; a visitor cannot choose it.
  const ip = request.headers.get('x-real-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0].trim() ?? 'unknown'
  return createHmac('sha256', secret).update(ip).digest('hex').slice(0, 32)
}

const no = (error: string, status: number) => NextResponse.json({ error }, { status })

export async function GET(request: NextRequest) {
  try {
    const key = await studioKey()
    const available = !!key && !request.cookies.get(COOKIE) && (await ledger.count('free-try/slot/')) < MAX_TRIES &&
      (await ledger.count(`free-try/visitor/${visitorId(request, key)}`)) === 0
    return NextResponse.json({ available })
  } catch {
    return NextResponse.json({ available: false })
  }
}

export async function POST(request: NextRequest) {
  const origin = request.headers.get('origin')
  if (!origin || new URL(origin).host !== request.headers.get('host')) return no('Not allowed', 403)
  const raw = await request.text()
  if (raw.length > 2000) return no('Too long', 413)
  let body: { kind?: unknown; request?: unknown; lettering?: unknown }
  try {
    body = JSON.parse(raw)
  } catch {
    return no('Invalid request', 400)
  }
  const text = typeof body?.request === 'string' ? body.request.trim() : ''
  if (!isFreeKind(body?.kind) || !text || text.length > MAX_REQUEST) return no(`Say what to make in ${MAX_REQUEST} letters or fewer.`, 400)
  if (request.cookies.get(COOKIE)) return no('You have used your free try.', 429)

  let key: string | null
  let visitor: string
  try {
    key = await studioKey()
    if (!key) return no('The free try is not open right now.', 503)
    visitor = visitorId(request, key)
    const got = await reserve(ledger, visitor)
    if (got === 'used') return no('You have used your free try.', 429)
    if (got === 'gone') return no('The free tries are all used up.', 429)
  } catch (error) {
    console.error('Free try reserve failed', error instanceof Error ? error.message : 'unknown')
    return no('The free try is not open right now.', 503)
  }

  try {
    const lettering = body.lettering === 'ja' ? 'ja' : 'en'
    const bodies = freeBodies(body.kind, text, lettering)
    const reply = await askHana(key, DEFAULT_TEXT_MODEL, body.kind, bodies.history, lettering)
    const image = await drawImage(key, DEFAULT_IMAGE_MODEL, bodies.image(reply))
    const response = NextResponse.json({ reply, image })
    response.cookies.set(COOKIE, '1', { httpOnly: true, secure: true, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 })
    return response
  } catch (error) {
    console.error('Free try generation failed', error instanceof Error ? error.message : 'unknown')
    // The visitor got nothing, so they may try again. The slot stays used, so failures cannot run up the bill.
    await ledger.release(`free-try/visitor/${visitor}`).catch(() => {})
    return no('Hana could not finish that. Please try again.', 502)
  }
}
