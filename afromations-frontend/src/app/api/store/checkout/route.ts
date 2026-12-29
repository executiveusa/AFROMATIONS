import { NextResponse } from 'next/server'

// Closed: the old handler trusted prices sent by the browser.
export async function POST() {
  return NextResponse.json({ error: 'Checkout is not open yet' }, { status: 503 })
}
