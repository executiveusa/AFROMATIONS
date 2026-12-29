import Link from 'next/link'

// The current store advertises no live inventory. A cart must not ask for
// contact details, advertise unquoted totals, or redirect to a payment page.
export function StoreCart() {
  return (
    <section className="min-h-screen bg-background pt-20 pb-20 flex items-center justify-center">
      <div className="max-w-lg mx-auto px-6 text-center">
        <h1 className="text-4xl font-bold text-(--af-cream)">Checkout is not open yet</h1>
        <p className="mt-6 text-(--af-grey-light)">
          Our first physical releases are being prepared. We are not accepting payments or shipping details until the products and fulfillment are verified.
        </p>
        <Link href="/store" className="af-btn-primary mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-7 text-sm font-semibold">
          Back to the shop
        </Link>
      </div>
    </section>
  )
}
