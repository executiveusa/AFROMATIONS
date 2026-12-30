import { NextResponse } from 'next/server'

// Operator screens have no sign-in yet, so they are closed to the public.
export function middleware() {
  return new NextResponse('Not found', { status: 404 })
}

export const config = { matcher: ['/admin/:path*'] }
