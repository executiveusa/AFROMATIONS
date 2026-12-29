// AFROMATIONS store safety contract. All provider and payment calls stay closed in this slice.
// Schema pin: scripts/setup-store.sql stores DECIMAL(10,2) USD, NOT the conflicting cents seed.
export const STORE_SCHEMA = 'setup-store-v1'
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export interface CartLine { productId: string; variantId: string; quantity: number }
export interface CatalogProduct {
  id: string; name: string; is_active: boolean; price: number | string;
  printify_product_id: string | null
}
export interface CatalogVariant {
  id: string; product_id: string; price_adjustment: number | string;
  printify_variant_id: number | string | null; size?: string | null; color?: string | null
}
export interface QuoteLine extends CartLine {
  name: string; variantLabel: string; unitCents: number;
  printifyProductId: string; printifyVariantId: number
}
export interface StoreQuote {
  currency: 'usd'; lines: QuoteLine[]; subtotalCents: number;
  shipping: 'unquoted'; tax: 'unquoted'
}
export class StoreContractError extends Error {
  readonly code: string
  constructor(code: string) { super(code); this.code = code }
}
const fail = (code: string): never => { throw new StoreContractError(code) }
function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail('INVALID_RECORD')
  return value as Record<string, unknown>
}
function finiteString(value: unknown, code: string, min = 1, max = 240): string {
  if (typeof value !== 'string' || value.trim().length < min || value.trim().length > max || /[\x00-\x1f]/.test(value)) fail(code)
  return (value as string).trim()
}
function quantity(n: unknown): number {
  if (typeof n !== 'number' || !Number.isSafeInteger(n) || n < 1 || n > 10) fail('INVALID_QUANTITY')
  return n as number
}
function id(value: unknown): string {
  if (typeof value !== 'string' || !UUID.test(value)) fail('INVALID_CATALOG_ID')
  return (value as string).toLowerCase()
}
function positiveProviderVariant(v: unknown): number {
  if ((typeof v !== 'number' && typeof v !== 'string') || !/^[1-9][0-9]*$/.test(String(v))) fail('UNMAPPED_VARIANT')
  const n = Number(v)
  if (!Number.isSafeInteger(n)) fail('UNMAPPED_VARIANT')
  return n
}
function printifyProduct(v: unknown): string {
  const p = finiteString(v, 'UNMAPPED_PRODUCT', 1, 100)
  if (!/^[a-zA-Z0-9_-]+$/.test(p)) fail('UNMAPPED_PRODUCT')
  return p
}
export function parseCart(payload: unknown): CartLine[] {
  const cart = record(payload).cartItems
  if (!Array.isArray(cart) || cart.length < 1 || cart.length > 20) fail('INVALID_CART')
  const seen = new Set<string>()
  let total = 0
  return (cart as unknown[]).map(raw => {
    const row = record(raw)
    // Discard client pricing, claims, shipping, provider IDs and descriptions.
    const productId = id(row.productId)
    const variantId = id(row.variantId)
    const n = quantity(row.quantity)
    const key = productId + ':' + variantId
    if (seen.has(key)) fail('DUPLICATE_VARIANT')
    seen.add(key)
    total += n
    if (total > 30) fail('CART_LIMIT')
    return { productId, variantId, quantity: n }
  })
}
export function decimalDollarsToCents(v: unknown): number {
  if (typeof v !== 'string' && typeof v !== 'number') fail('INVALID_CATALOG_PRICE')
  const match = /^(-?)([0-9]{1,8})(?:\.([0-9]{1,2}))?$/.exec(String(v))
  if (!match) fail('INVALID_CATALOG_PRICE')
  const parts = match as RegExpExecArray
  return (parts[1] === '-' ? -1 : 1) * (Number(parts[2]) * 100 + Number((parts[3] || '').padEnd(2, '0')))
}
export function quoteFromCatalog(request: CartLine[], products: CatalogProduct[], variants: CatalogVariant[]): StoreQuote {
  // Re-validate even for direct callers, so this contract can be reused on the server.
  const cart = parseCart({ cartItems: request })
  const lineItems: QuoteLine[] = cart.map(row => {
    const p = products.find(item => item.id.toLowerCase() === row.productId)
    const v = variants.find(item => item.id.toLowerCase() === row.variantId)
    if (!p || p.is_active !== true || !v || v.product_id.toLowerCase() !== row.productId) fail('PRODUCT_OR_VARIANT_UNAVAILABLE')
    const product = p as CatalogProduct
    const variant = v as CatalogVariant
    const name = finiteString(product.name, 'INVALID_CATALOG_NAME', 1, 255)
    const unitCents = decimalDollarsToCents(product.price) + decimalDollarsToCents(variant.price_adjustment)
    if (!Number.isSafeInteger(unitCents) || unitCents < 1 || unitCents > 1000000) fail('INVALID_CATALOG_PRICE')
    return {
      ...row, name, variantLabel: [variant.size, variant.color].filter(Boolean).join(' / '), unitCents,
      printifyProductId: printifyProduct(product.printify_product_id),
      printifyVariantId: positiveProviderVariant(variant.printify_variant_id)
    }
  })
  return {
    currency: 'usd', lines: lineItems, subtotalCents: lineItems.reduce((sum,l) => sum + l.quantity*l.unitCents, 0),
    shipping: 'unquoted', tax: 'unquoted'
  }
}
// Public quote intentionally excludes provider IDs and any customer data.
export function publicQuote(quote: StoreQuote) {
  return {
    currency: quote.currency, subtotalCents: quote.subtotalCents, shipping: quote.shipping, tax: quote.tax,
    lines: quote.lines.map(({ productId, variantId, name, variantLabel, unitCents, quantity }) =>
      ({ productId, variantId, name, variantLabel, unitCents, quantity })),
    checkoutEnabled: false
  }
}
export interface ShippingAddress {
  firstName: string; lastName: string; email: string; phone?: string;
  address1: string; address2?: string; city: string; region: string; zip: string; country: string
}
export interface ApprovedPrintifySnapshot {
  orderId: string; lines: QuoteLine[]; address: ShippingAddress;
  shippingMethod: 1 | 2 | 3 | 4
}
// Pure, side-effect-free request builder for the Printify API. A durable order snapshot is a future gate.
// A fingerprint/external_id is not a guarantee that a provider deduplicates retries.
export function buildPrintifyOrder(snapshot: ApprovedPrintifySnapshot) {
  const orderId = id(snapshot.orderId)
  const cart = parseCart({ cartItems: snapshot.lines })
  const address = snapshot.address
  if (!address) fail('INCOMPLETE_ADDRESS')
  const email = finiteString(address.email, 'INVALID_EMAIL')
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) fail('INVALID_EMAIL')
  const country = finiteString(address.country, 'INVALID_COUNTRY', 2, 2)
  if (!/^[A-Z]{2}$/.test(country)) fail('INVALID_COUNTRY')
  const regionRequired = ['US', 'CA', 'AU'].includes(country)
  if (![1,2,3,4].includes(snapshot.shippingMethod)) fail('UNQUOTED_SHIPPING')
  return {
    external_id: orderId,
    label: orderId,
    line_items: snapshot.lines.map((line, index) => ({
      external_id: orderId + ':' + cart[index].variantId,
      product_id: printifyProduct(line.printifyProductId),
      variant_id: positiveProviderVariant(line.printifyVariantId),
      quantity: quantity(line.quantity)
    })),
    shipping_method: snapshot.shippingMethod,
    send_shipping_notification: false,
    address_to: {
      first_name: finiteString(address.firstName, 'INCOMPLETE_ADDRESS'),
      last_name: finiteString(address.lastName, 'INCOMPLETE_ADDRESS'),
      email,
      phone: address.phone ? finiteString(address.phone, 'INVALID_PHONE', 1, 40) : '',
      country,
      region: finiteString(address.region, 'INCOMPLETE_ADDRESS', regionRequired ? 1 : 0, 100),
      address1: finiteString(address.address1, 'INCOMPLETE_ADDRESS'),
      address2: address.address2 ? finiteString(address.address2, 'INCOMPLETE_ADDRESS') : '',
      city: finiteString(address.city, 'INCOMPLETE_ADDRESS'),
      zip: finiteString(address.zip, 'INCOMPLETE_ADDRESS', 1, 32)
    }
  }
}
export type PaymentDisposition = 'ignore' | 'await_payment' | 'hold_paid' | 'hold_invalid'
export function classifyStripePayment(event: unknown): PaymentDisposition {
  const e = record(event)
  if (!['checkout.session.completed', 'checkout.session.async_payment_succeeded'].includes(String(e.type))) return 'ignore'
  const data = record(e.data)
  const payment = record(data.object)
  if (payment.mode !== 'payment') return 'ignore'
  if (payment.payment_status !== 'paid') return 'await_payment'
  if (payment.currency !== 'usd' || typeof payment.id !== 'string' || !payment.id.startsWith('cs_') ||
      typeof payment.amount_total !== 'number' || !Number.isSafeInteger(payment.amount_total) || payment.amount_total < 1)
      return 'hold_invalid'
  // No authoritative persisted snapshot/outbox exists yet. Never call Printify here.
  return 'hold_paid'
}
// The worker later must CAS-claim an already persisted order and reconcile any ambiguous timeout.
// No automatic re-submission after the provider may have accepted the order.
export type FulfillmentState = 'pending' | 'dispatching' | 'submitted' | 'manual_review' | 'unknown'
export function decideFulfillment(state: FulfillmentState, paidAndSnapshotMatched: boolean) {
  if (!paidAndSnapshotMatched) return 'hold'
  if (state === 'pending') return 'claim_before_submit'
  if (state === 'submitted') return 'already_submitted'
  return 'reconcile_only'
}
