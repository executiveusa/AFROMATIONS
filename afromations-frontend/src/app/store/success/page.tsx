import Link from 'next/link'

// Never claim payment or shipping on a URL parameter alone. The live
// confirmation UI returns only when it can prove ownership and paid/fulfillment state.
export default function SuccessPage() {
  return (
    <main className="min-h-screen bg-background pt-20 pb-20 flex justify-center items-center">
      <section className="max-w-md px-6 text-center">
        <h1 className="text-3xl font-bold text-(--af-cream)">Order status unavailable</h1>
        <p className="text-(--af-grey-light) mt-5">
          We cannot confirm payment or shipping by this page. If you completed a previous payment, keep your payment-provider receipt and do not place a duplicate order.
        </p>
        <Link href="/store" className="af-btn-primary mt-8 inline-flex min-h-12 items-center justify-center rounded-full px-7 text-sm font-semibold">
          Back to the shop
        </Link>
      </section>
    </main>
  )
}
