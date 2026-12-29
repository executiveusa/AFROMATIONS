import test from 'node:test'
import assert from 'node:assert/strict'
import { parseCart, decimalDollarsToCents, quoteFromCatalog, publicQuote, buildPrintifyOrder, classifyStripePayment, decideFulfillment } from '../src/lib/store-contract.ts'
const p = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'
const v = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'
const other = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
const product = { id: p, name: 'DUAL tee sample', is_active: true, price: '29.99', printify_product_id: 'fixture-product' }
const variant = { id: v, product_id: p, price_adjustment: '2.00', printify_variant_id: '17887', size: 'M', color: 'Black' }
const request = [{ productId: p, variantId: v, quantity: 2, price: 0.01, printifyId: 'evil', printService: 'printful' }]
const quote = () => quoteFromCatalog(request, [product], [variant])
const address = { firstName:'Fixture', lastName:'Recipient', email:'fixture@example.invalid', address1:'1 Test Way', city:'Test City', region:'WA', zip:'00000', country:'US' }
const snapshot = () => ({ orderId: other, lines:quote().lines, address, shippingMethod:1 })
const paid = {type:'checkout.session.completed',data:{object:{id:'cs_test_fixture',mode:'payment',payment_status:'paid',currency:'usd',amount_total:6398}}}
test('client prices and provider overrides discarded', () => {
  assert.deepEqual(parseCart({cartItems:request}), [{productId:p, variantId:v, quantity:2}])
  const q = quote()
  assert.equal(q.subtotalCents, 6398); assert.equal(q.lines[0].unitCents,3199)
  assert.equal(q.lines[0].printifyProductId, 'fixture-product'); assert.equal(q.lines[0].printifyVariantId,17887)
})
test('exact integer cents and schema precision', () => {
  assert.equal(decimalDollarsToCents('17.90'),1790); assert.equal(decimalDollarsToCents('0.01'),1)
  assert.equal(decimalDollarsToCents('-2.05'),-205); assert.equal(decimalDollarsToCents(29.99),2999)
  for (const raw of [NaN, Infinity, '1.005', '2e2', '', null]) assert.throws(()=>decimalDollarsToCents(raw))
})
test('rejects bogus ID and missing variant', () => {
  assert.throws(()=>parseCart({cartItems:[{...request[0],variantId:'bogus'}]}))
  assert.throws(()=>parseCart({cartItems:[{productId:p,quantity:1}]}))
})
test('rejects zero, fractional, negative, string, excessive quantity',()=>{
  for (const bad of [0,-1,1.5,'1',11,Infinity]) assert.throws(()=>parseCart({cartItems:[{...request[0],quantity:bad}]}))
})
test('rejects duplicate cart rows and total quantity cap',()=>{
  assert.throws(()=>parseCart({cartItems:[...request,...request]}))
  const lots=Array.from({length:4},(_,i)=>({productId:p,variantId:v.slice(0,-1)+i,quantity:10}))
  assert.throws(()=>parseCart({cartItems:lots}))
})
test('rejects unavailable, foreign and missing variants',()=>{
  assert.throws(()=>quoteFromCatalog(request,[{...product,is_active:false}],[variant]))
  assert.throws(()=>quoteFromCatalog(request,[product],[{...variant,product_id:other}]))
  assert.throws(()=>quoteFromCatalog(request,[product],[]))
})
test('rejects unmapped or nonnumeric Printify IDs',()=>{
  assert.throws(()=>quoteFromCatalog(request,[{...product,printify_product_id:null}],[variant]))
  for(const bad of [null, '', 'hoodie-black-xs', '-1', 0, 1.5]) assert.throws(()=>quoteFromCatalog(request,[product],[{...variant,printify_variant_id:bad}]))
})
test('quote hides vendor identifiers and does not advertise a payable total',()=>{
  const pub = publicQuote(quote())
  assert.equal(pub.checkoutEnabled,false); assert.equal(pub.tax,'unquoted'); assert.equal(pub.shipping,'unquoted')
  assert.equal(pub.lines[0].printifyProductId,undefined); assert.equal(pub.lines[0].printifyVariantId,undefined)
})
test('constructs exact Printify payload without making a request',()=>{
  const body = buildPrintifyOrder(snapshot())
  assert.equal(body.external_id,other); assert.equal(body.label,other)
  assert.deepEqual(body.line_items[0],{
    external_id:other+':'+v,product_id:'fixture-product',variant_id:17887,quantity:2
  })
  assert.equal(body.address_to.first_name,'Fixture'); assert.equal(body.address_to.address1,'1 Test Way')
  assert.equal(body.address_to.region,'WA'); assert.equal(body.shipping_address,undefined)
  assert.equal(body.shipping_method,1); assert.equal(body.send_shipping_notification,false)
})
test('refuses incomplete shipping, unsupported country format and unquoted shipping method',()=>{
  assert.throws(()=>buildPrintifyOrder({...snapshot(),address:{...address,address1:''}}))
  assert.throws(()=>buildPrintifyOrder({...snapshot(),address:{...address,region:''}}))
  assert.throws(()=>buildPrintifyOrder({...snapshot(),address:{...address,country:'USA'}}))
  assert.throws(()=>buildPrintifyOrder({...snapshot(),shippingMethod:null}))
})
test('paid or malformed paid events never indicate fulfilled',()=>{
  assert.equal(classifyStripePayment(paid),'hold_paid')
  assert.equal(classifyStripePayment({...paid,type:'checkout.session.async_payment_succeeded'}),'hold_paid')
  assert.equal(classifyStripePayment({...paid,data:{object:{...paid.data.object,amount_total:0}}}),'hold_invalid')
  assert.equal(classifyStripePayment({...paid,data:{object:{...paid.data.object,currency:'eur'}}}),'hold_invalid')
  assert.equal(classifyStripePayment({...paid,data:{object:{...paid.data.object,payment_status:'unpaid'}}}),'await_payment')
  assert.equal(classifyStripePayment({type:'charge.succeeded'}),'ignore')
})
test('idempotency state decision requires paid and matched receipt; never retries ambiguous submission',()=>{
  assert.equal(decideFulfillment('pending',false),'hold')
  assert.equal(decideFulfillment('pending',true),'claim_before_submit')
  assert.equal(decideFulfillment('submitted',true),'already_submitted')
  for(const state of ['dispatching','manual_review','unknown']) assert.equal(decideFulfillment(state,true),'reconcile_only')
})
