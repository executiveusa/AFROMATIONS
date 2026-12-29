import { NextRequest, NextResponse } from 'next/server'
import { parseIntake, saveIntake } from '@/lib/intake'

export const runtime = 'nodejs'

export async function POST(request: NextRequest) {
  const raw = await request.text()
  if (raw.length > 20_000) return NextResponse.json({ error: 'Too long' }, { status: 413 })

  let body: Record<string, unknown>
  try {
    body = JSON.parse(raw)
  } catch {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }
  // Hidden field that people never see. Bots fill it.
  if (body && typeof body.website === 'string' && body.website) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const result = parseIntake(body)
  if (!result.ok) return NextResponse.json({ error: result.error }, { status: 400 })

  try {
    await saveIntake(result.entry)
  } catch (error) {
    console.error('Intake storage failed', error instanceof Error ? error.message : 'unknown')
    return NextResponse.json({ error: 'We could not save your message. Please try again later.' }, { status: 503 })
  }
  return NextResponse.json({ ok: true }, { status: 201 })
}
