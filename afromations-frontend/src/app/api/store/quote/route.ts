import { createClient } from '@supabase/supabase-js'
import { NextRequest, NextResponse } from 'next/server'
import { STORE_SCHEMA, StoreContractError, parseCart, quoteFromCatalog, publicQuote } from '@/lib/store-contract'
import type { CatalogProduct, CatalogVariant } from '@/lib/store-contract'

function reply(data: Record<string, unknown>, status = 200) {
  return NextResponse.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
}

export async function POST(request: NextRequest) {
  // Explicit schema and quote-only mode guard. No Stripe or Printify calls are made.
  if (process.env.AFROMATIONS_STORE_MODE !== 'quote_only' ||
      process.env.AFROMATIONS_STORE_SCHEMA !== STORE_SCHEMA)
    return reply({ error: 'Store quote is unavailable.', code: 'STORE_HOLD' }, 503)

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  // Provider mappings are server-only. Never grant the browser an RLS policy to read them.
  // A least-privileged dedicated catalog role/RPC is required before production enablement.
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!url || !key) return reply({ error: 'Store quote is unavailable.' }, 503)
  let payload: unknown
  try {
    // Keep input size bounded without reading customer personal data.
    const text = await request.text()
    if (text.length > 10000) return reply({ error: 'Cart is too large.' }, 413)
    payload = JSON.parse(text)
  } catch { return reply({ error: 'Invalid cart.' }, 400) }

  try {
    const cart = parseCart(payload)
    const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } })
    const [products, variants] = await Promise.all([
      db.from('products').select('id,name,is_active,price,printify_product_id')
        .eq('is_active', true).in('id', cart.map(l => l.productId)),
      db.from('product_variants').select('id,product_id,price_adjustment,printify_variant_id,size,color')
        .in('id', cart.map(l => l.variantId))
    ])
    if (products.error || variants.error || !products.data || !variants.data)
      return reply({ error: 'Catalog is unavailable.' }, 503)
    return reply(publicQuote(quoteFromCatalog(cart, products.data as CatalogProduct[], variants.data as CatalogVariant[])))
  } catch (e) {
    if (e instanceof StoreContractError) return reply({ error: 'Cart cannot be quoted.', code: e.code }, 400)
    return reply({ error: 'Store quote is unavailable.' }, 503)
  }
}
