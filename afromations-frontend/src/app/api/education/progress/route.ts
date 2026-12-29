import { NextResponse } from 'next/server'

// Closed: the old handler returned or changed any user's records without sign-in.
export async function GET() {
  return NextResponse.json({ error: 'Sign-in is required and not available yet' }, { status: 401 })
}
export async function POST() {
  return NextResponse.json({ error: 'Sign-in is required and not available yet' }, { status: 401 })
}
