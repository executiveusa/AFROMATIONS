import { NextResponse } from 'next/server'

// Draft checkout safety gate. This repo's existing public store is an inventory placeholder.
// A payment session must not be created until the catalog, shipping/tax, payment and
// durable fulfillment gates in docs/hana/PRINTIFY_READINESS.md have been verified.
export async function POST() {
  return NextResponse.json(
    { error: 'Store is not accepting payments yet.', code: 'STORE_HOLD' },
    { status: 503, headers: { 'Cache-Control': 'no-store' } }
  )
}
