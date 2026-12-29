import Stripe from 'stripe'
import { NextRequest, NextResponse } from 'next/server'
import { classifyStripePayment } from '@/lib/store-contract'

function reply(data: Record<string, unknown>, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: NextRequest) {
  const key = process.env.STRIPE_SECRET_KEY
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET
  if (!key || !webhookSecret) return reply({ error: 'Webhook is unavailable.' }, 503)
  const signature = request.headers.get('stripe-signature')
  if (!signature) return reply({ error: 'Invalid webhook signature.' }, 400)

  let event: Stripe.Event
  try {
    const stripe = new Stripe(key, { apiVersion: '2024-06-20' })
    event = stripe.webhooks.constructEvent(await request.text(), signature, webhookSecret)
  } catch { return reply({ error: 'Invalid webhook signature.' }, 400) }

  try {
    const decision = classifyStripePayment(event)
    if (decision === 'ignore' || decision === 'await_payment') return reply({ received: true })
    // Never acknowledge a verified paid session as fulfilled before its durable record exists.
    // Retry is requested; owner reconciliation is required before any fulfillment rollout.
    return reply({ error: 'Paid event awaiting durable reconciliation.', code: decision }, 503)
  } catch {
    return reply({ error: 'Webhook cannot be safely reconciled.' }, 503)
  }
}
