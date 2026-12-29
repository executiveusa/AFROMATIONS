import { NextResponse } from 'next/server'

// Session query alone is not verified order ownership. Do not return customer
// email, cart metadata or any Stripe object until the owner-scoped order view exists.
export async function GET() {
  return NextResponse.json(
    { error: 'Order status unavailable.', code: 'STORE_HOLD' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } }
  )
}
