import { NextResponse } from 'next/server'

// Products exist in two incompatible seed schemas and have not been reconciled
// with the actual Printify catalog. Do not expose wholesale data or fake inventory.
export async function GET() {
  return NextResponse.json([], { headers: { 'Cache-Control': 'no-store' } })
}
