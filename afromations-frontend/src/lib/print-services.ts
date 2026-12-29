// AFROMATIONS print-on-demand adapter boundary. Provider reads only during readiness review.
// All live order writes are intentionally closed until the durable paid-order outbox,
// exact mapped inventory, shipping/tax and owner-controlled Printify approval gates pass.
export { buildPrintifyOrder as preparePrintifyOrder } from './store-contract'

export interface PrintPODProduct {
  id: string
  name: string
  printifyId?: string
  printfulId?: string
  variants: PrintPODVariant[]
}
export interface PrintPODVariant {
  id: string
  size?: string
  color?: string
  printifyVariantId?: string
  printfulVariantId?: string
}
export interface PrintOrder {
  id: string
  orderId: string
  service: 'printify' | 'printful'
  externalOrderId: string
  status: 'pending' | 'processing' | 'shipped' | 'delivered' | 'cancelled'
  trackingUrl?: string
  createdAt: Date
}
class PrintifyClient {
  constructor(private apiKey: string, private shopId: string) {}
  private async read(path: string) {
    if (!this.apiKey || !/^[0-9]+$/.test(this.shopId)) throw new Error('Printify is not configured.')
    const response = await fetch('https://api.printify.com/v1/shops/' + this.shopId + '/' + path, {
      headers: { Authorization: 'Bearer ' + this.apiKey },
      signal: AbortSignal.timeout(10000),
      cache: 'no-store'
    })
    if (!response.ok) throw new Error('Printify read failed: ' + response.status)
    return response.json()
  }
  async createOrder(_orderData: unknown): Promise<never> {
    throw new Error('STORE_HOLD: Printify submission is disabled.')
  }
  async getOrderStatus(orderId: string) {
    return this.read('orders/' + encodeURIComponent(orderId) + '.json')
  }
  async getProducts() { return this.read('products.json') }
}
class PrintfulClient {
  constructor(private apiKey: string) {}
  private async read(path: string) {
    if (!this.apiKey) throw new Error('Printful is not configured.')
    const response = await fetch('https://api.printful.com/' + path, {
      headers: { Authorization: 'Bearer ' + this.apiKey },
      signal: AbortSignal.timeout(10000),
      cache: 'no-store'
    })
    if (!response.ok) throw new Error('Printful read failed: ' + response.status)
    return response.json()
  }
  async createOrder(_orderData: unknown): Promise<never> {
    throw new Error('STORE_HOLD: Printful submission is disabled.')
  }
  async getOrderStatus(orderId: number) { return this.read('orders/' + encodeURIComponent(String(orderId))) }
  async getProducts() { return this.read('products') }
}
export const printifyClient = new PrintifyClient(process.env.PRINTIFY_API_KEY || '', process.env.PRINTIFY_SHOP_ID || '')
export const printfulClient = new PrintfulClient(process.env.PRINTFUL_API_KEY || '')
export async function createPrintOrder(_service: 'printify' | 'printful', _orderData: unknown): Promise<never> {
  throw new Error('STORE_HOLD: No live print-order submission.')
}
export async function getPrintOrderStatus(service: 'printify' | 'printful', orderId: string | number) {
  if (service === 'printify') return printifyClient.getOrderStatus(String(orderId))
  return printfulClient.getOrderStatus(Number(orderId))
}
