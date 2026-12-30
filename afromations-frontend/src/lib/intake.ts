// One place where every public form is checked and stored.
// Entries are saved as private JSON files in Vercel Blob. If storage is not
// configured the request fails loudly, so a visitor is never told "received"
// when nothing was saved.
import { put } from '@vercel/blob'

export const KINDS = [
  'artist', 'project', 'hana',
  'volunteer', 'sponsor', 'mural_commission', 'graffiti_cleanup',
  'school_partner', 'community_partner', 'artist_signup', 'teacher_signup',
] as const

const FIELDS = [
  'name', 'email', 'phone', 'organization', 'neighborhood', 'projectType', 'budgetRange',
  'timeline', 'message', 'role', 'portfolioUrl', 'instagram', 'cityAndShop', 'hasOriginalCharacters',
] as const
const LISTS = ['artistType', 'interests'] as const
const MAX = 4000

export type Entry = Record<string, string | string[] | boolean>
export type Result = { ok: true; entry: Entry } | { ok: false; error: string }

const text = (value: unknown) => (typeof value === 'string' ? value.trim().slice(0, MAX) : '')

export function parseIntake(body: unknown): Result {
  if (!body || typeof body !== 'object') return { ok: false, error: 'Invalid request' }
  const raw = body as Record<string, unknown>
  const kind = text(raw.kind)
  if (!(KINDS as readonly string[]).includes(kind)) return { ok: false, error: 'Unknown form' }

  const entry: Entry = { kind }
  for (const key of FIELDS) {
    const value = text(raw[key])
    if (value) entry[key] = value
  }
  for (const key of LISTS) {
    if (Array.isArray(raw[key])) entry[key] = (raw[key] as unknown[]).map(text).filter(Boolean).slice(0, 20)
  }

  if (!entry.name || !entry.email) return { ok: false, error: 'Name and email are required' }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(entry.email as string)) return { ok: false, error: 'Invalid email' }
  if (raw.consent !== true) return { ok: false, error: 'Consent is required' }
  if ((kind === 'artist' || kind === 'hana') && raw.age21Confirmed !== true) {
    return { ok: false, error: 'You must confirm that you are 21 or older' }
  }
  if (kind !== 'artist' && kind !== 'hana' && !entry.message) return { ok: false, error: 'Tell us about the request' }

  entry.consent = true
  if (raw.age21Confirmed === true) entry.age21Confirmed = true
  if (raw.openToBuildInPublic === true) entry.openToBuildInPublic = true
  return { ok: true, entry }
}

export async function saveIntake(entry: Entry, now = new Date()) {
  const stamp = now.toISOString().replace(/[:.]/g, '-')
  await put(`intake/${entry.kind}/${stamp}.json`, JSON.stringify({ ...entry, receivedAt: now.toISOString() }, null, 2), {
    access: 'private',
    addRandomSuffix: true,
    contentType: 'application/json',
  })
}
