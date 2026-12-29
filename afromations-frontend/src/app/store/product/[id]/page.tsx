import Link from 'next/link'

// Checkout is held and the source catalog is not yet verified.
// This avoids reading or presenting legacy placeholder SKUs as buyable stock.
export default function ProductPage() {
  return (
    <main className="min-h-screen bg-background pt-20 pb-20 flex items-center justify-center">
      <section className="max-w-lg px-6 text-center">
        <h1 className="text-3xl font-bold text-(--af-cream)">This release is not available yet</h1>
        <p className="mt-5 text-(--af-grey-light)">Physical releases will appear when the real product and fulfillment details are ready.</p>
        <Link href="/store" className="af-btn-primary mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-7 text-sm font-semibold">
          Browse the shop
        </Link>
      </section>
    </main>
  )
}
