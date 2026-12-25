// Live end-to-end check with real signed-in sessions (the same calls the pages make), on the production project.
// Creates two temporary accounts (a driver and a supermarket), walks the sign-up, document upload, store pricing,
// both delivery modes and a ride, then removes its storage files and accounts. Database rows are removed by
// e2e_live_cleanup.sql, which is run right after this script whether it passed or not.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire('E:/madmona-app/')
const { createClient } = require('@supabase/supabase-js')
const env = Object.fromEntries(readFileSync('E:/madmona-app/.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]))
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL, ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY
const mk = (key) => createClient(URL_, key, { auth: { persistSession: false, autoRefreshToken: false } })
const admin = mk(env.SUPABASE_SERVICE_ROLE_KEY), guest = mk(ANON)
const stamp = Date.now(), pass = 'E2e!' + stamp + 'x'
const PHONE = '+79005550001'
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')

const results = []
const ok = (name, cond, detail = '') => { results.push([cond ? 'PASS' : 'FAIL', name, detail]); return cond }
const call = async (c, fn, args) => { const { data, error } = await c.rpc(fn, args); return { data, err: error ? error.message : null } }
const users = []

async function account(label) {
  const email = `e2e-${label}-${stamp}@madmona-test.invalid`
  const { data, error } = await admin.auth.admin.createUser({ email, password: pass, email_confirm: true })
  if (error) throw new Error('create user: ' + error.message)
  users.push(data.user.id)
  const c = mk(ANON)
  const s = await c.auth.signInWithPassword({ email, password: pass })
  if (s.error) throw new Error('sign in: ' + s.error.message)
  return c
}

let driverId = null, storeId = null
try {
  // ── 1. A driver registers a car, the way the /join page does it ──
  const meta = (await call(guest, 'sharm_signup_meta')).data || []
  const dk = meta.find((k) => k.code === 'driver')
  const first = dk.fields.filter((f) => f.stage !== 'later')
  ok('driver sign-up asks for few fields', first.length === 4, first.map((f) => f.code).join(', '))

  const notIn = await call(guest, 'sharm_signup', { p_kind: 'driver', p_data: { name_ar: 'x', phone: PHONE, vehicle_class: 'car', plate: '1' } })
  ok('sign-up without signing in is refused', notIn.err?.includes('login_required'), notIn.err || 'accepted')

  const driver = await account('driver')
  const missing = await call(driver, 'sharm_signup', { p_kind: 'driver', p_data: { name_ar: 'سواق تجربة', phone: '+201000055501' } })
  ok('missing car details are refused', missing.err?.includes('missing_fields'), missing.err || 'accepted')
  const su = await call(driver, 'sharm_signup', { p_kind: 'driver', p_data: { name_ar: 'سواق تجربة', phone: '+201000055501', vehicle_class: 'car', plate: 'ط ر ب 1234' } })
  driverId = su.data
  ok('driver registers with name, phone, car type and plate', !!driverId && !su.err, su.err || '')
  let app = ((await call(driver, 'sharm_my_applications')).data || [])[0]
  ok('driver account is active right away', app?.status === 'active', app?.status)
  ok('driver is sent to the driver dashboard', app?.dashboard === '/driver', app?.dashboard)
  ok('documents are listed but not demanded yet', app?.documents?.length === 9 && app?.docs_due === false, `${app?.documents?.length} documents, due: ${app?.docs_due}, after ${app?.docs_after} jobs`)

  // adding the rest of the car details later
  const ed = await call(driver, 'sharm_signup', { p_kind: 'driver', p_data: { name_ar: 'سواق تجربة', name_en: 'Test Driver', phone: '+201000055501', vehicle_class: 'car', plate: 'ط ر ب 1234', make: 'Hyundai', model: 'Elantra', year: '2021', color: 'أبيض', seats: '4' } })
  ok('driver can complete the car details later', !ed.err && ed.data === driverId, ed.err || '')

  // real file upload, as the page does it
  const path = `${driverId}/personal_photo-${stamp}.png`
  const up = await driver.storage.from('provider-docs').upload(path, PNG, { upsert: true, contentType: 'image/png' })
  ok('driver uploads a document photo', !up.error, up.error?.message || '')
  const reg = await call(driver, 'sharm_signup_doc', { p_provider: driverId, p_code: 'personal_photo', p_path: path })
  app = ((await call(driver, 'sharm_my_applications')).data || [])[0]
  ok('uploaded document shows as received', !reg.err && app?.documents?.find((d) => d.code === 'personal_photo')?.status === 'submitted', reg.err || '')
  const view = await driver.storage.from('provider-docs').createSignedUrl(path, 60)
  ok('driver can open his own document', !view.error && !!view.data?.signedUrl, view.error?.message || '')
  const peek = await guest.storage.from('provider-docs').createSignedUrl(path, 60)
  ok('a visitor cannot open the document', !!peek.error, peek.error ? peek.error.message : 'OPENED')
  const pub = await fetch(`${URL_}/storage/v1/object/public/provider-docs/${path}`)
  ok('the document has no public link', pub.status >= 400, 'status ' + pub.status)
  const foreign = await driver.storage.from('provider-docs').upload(`00000000-0000-0000-0000-000000000000/x-${stamp}.png`, PNG, { contentType: 'image/png' })
  ok('upload into another account folder is refused', !!foreign.error, foreign.error ? foreign.error.message : 'UPLOADED')

  const me = (await call(driver, 'sharm_driver_me')).data
  ok('driver dashboard recognises the account', me?.drivers?.[0]?.id === driverId && me.drivers[0].status === 'active', '')
  await call(driver, 'sharm_driver_set_available', { p_driver: driverId, p_on: true })

  // ── 2. A supermarket registers and sets prices ──
  const shop = await account('shop')
  const ss = await call(shop, 'sharm_signup', { p_kind: 'supermarket', p_data: { name_ar: 'ماركت تجربة', phone: '+201000055502', lat: 27.91, lng: 34.33 } })
  storeId = ss.data
  ok('supermarket registers with name, phone and location', !!storeId && !ss.err, ss.err || '')
  const sm = (await call(shop, 'sharm_store_me')).data
  ok('store dashboard recognises the account, active', sm?.stores?.[0]?.id === storeId && sm.stores[0].status === 'active', sm?.stores?.[0]?.status)
  const cat = (await call(shop, 'sharm_store_catalog', { p_provider: storeId })).data || []
  const prods = cat.flatMap((c) => c.products)
  ok('ready-made catalog is offered to the store', cat.length >= 10 && prods.length >= 400, `${cat.length} sections, ${prods.length} items`)
  const [a, b] = prods
  await call(shop, 'sharm_store_set_product', { p_provider: storeId, p_product: a.id, p_price: 45, p_available: true })
  await call(shop, 'sharm_store_set_product', { p_provider: storeId, p_product: b.id, p_price: 30, p_available: true })
  const hidden = ((await call(guest, 'sharm_stores', { p_kind: 'supermarket' })).data || []).some((s) => s.id === storeId)
  const closedTry = await call(guest, 'sharm_place_order', { p_provider: storeId, p_items: [{ id: a.id, qty: 1 }], p_name: 'Test', p_phone: PHONE, p_hotel: 'Hotel', p_room: '1', p_notes: null, p_lang: 'ru' })
  ok('closed store does not take orders', closedTry.err?.includes('store_closed'), `listed: ${hidden}, order: ${closedTry.err || 'accepted'}`)

  // ── 3. Store delivers by itself at its own fee ──
  await call(shop, 'sharm_store_set_delivery', { p_provider: storeId, p_mode: 'store', p_fee: 20 })
  await call(shop, 'sharm_store_set_available', { p_provider: storeId, p_on: true })
  const menu = (await call(guest, 'sharm_store_menu', { p_provider: storeId })).data
  ok('customer sees only the priced items and the delivery fee', menu?.categories?.flatMap((c) => c.products).length === 2 && Number(menu.store.delivery_fee) === 20, `fee ${menu?.store?.delivery_fee}`)
  const o1 = await call(guest, 'sharm_place_order', { p_provider: storeId, p_items: [{ id: a.id, qty: 2 }, { id: b.id, qty: 1 }], p_name: 'Иван Тест', p_phone: PHONE, p_hotel: 'Test Hotel', p_room: '204', p_notes: 'e2e', p_lang: 'ru' })
  ok('customer orders without an account: 2x45 + 30 + 20 delivery = 140', !o1.err && Number(o1.data?.total) === 140, o1.err || `total ${o1.data?.total}`)
  const seen = (await call(shop, 'sharm_store_orders', { p_provider: storeId })).data || []
  ok('store sees the order with customer, hotel and room', seen[0]?.code === o1.data?.code && seen[0]?.delivery?.room === '204' && seen[0]?.customer_phone === PHONE, '')
  ok('8% Madmona share is on the order (120 x 8% = 9.6)', Number(seen[0]?.commission) === 9.6, 'commission ' + seen[0]?.commission)
  for (const st of ['accepted', 'on_the_way', 'delivered']) await call(shop, 'sharm_store_set_order_status', { p_order: o1.data.id, p_status: st })
  const t1 = (await call(guest, 'sharm_order', { p_id: o1.data.id })).data
  ok('customer tracking shows delivered', t1?.status === 'delivered', t1?.status)

  // ── 4. Madmona delivery: customer offers a fare, driver counters ──
  await call(shop, 'sharm_store_set_delivery', { p_provider: storeId, p_mode: 'madmona', p_fee: 0 })
  const noOffer = await call(guest, 'sharm_place_order', { p_provider: storeId, p_items: [{ id: a.id, qty: 1 }], p_name: 'Иван Тест', p_phone: PHONE, p_hotel: 'Test Hotel', p_room: '204', p_notes: null, p_lang: 'ru' })
  ok('order without a delivery offer is refused', noOffer.err?.includes('delivery_offer_required'), noOffer.err || 'accepted')
  const o2 = await call(guest, 'sharm_place_order', { p_provider: storeId, p_items: [{ id: a.id, qty: 4 }], p_name: 'Иван Тест', p_phone: PHONE, p_hotel: 'Test Hotel', p_room: '204', p_notes: null, p_lang: 'ru', p_delivery_offer: 60, p_lat: 27.93, p_lng: 34.35 })
  ok('customer orders 180 and offers 60 for delivery', !o2.err && Number(o2.data?.items_total) === 180 && Number(o2.data?.delivery_fee) === 60, o2.err || '')
  let board = (await call(driver, 'sharm_driver_board', { p_driver: driverId })).data
  ok('driver does not see the order before the store accepts', board?.open?.length === 0, `open: ${board?.open?.length}`)
  await call(shop, 'sharm_store_set_order_status', { p_order: o2.data.id, p_status: 'accepted' })
  const early = await call(shop, 'sharm_store_set_order_status', { p_order: o2.data.id, p_status: 'delivered' })
  ok('store cannot mark a driver delivery as delivered', early.err?.includes('driver_updates_this'), early.err || 'accepted')
  board = (await call(driver, 'sharm_driver_board', { p_driver: driverId })).data
  const job = board?.open?.[0]
  ok('driver sees the job with what he pays the store (180) and the offer (60)', Number(job?.order_amount) === 180 && Number(job?.offered_fare) === 60, `order ${job?.order_amount}, offer ${job?.offered_fare}, official tariff ${job?.reference_fare}`)
  ok('official taxi tariff is shown for comparison', Number(job?.reference_fare) > 0, 'reference ' + job?.reference_fare)
  const stranger = await call(shop, 'sharm_driver_board', { p_driver: driverId })
  ok('another account cannot open the driver board', !!stranger.err, stranger.err || 'OPENED')
  await call(driver, 'sharm_driver_offer', { p_driver: driverId, p_ride: job.id, p_fare: 80, p_eta: 10 })
  let t2 = (await call(guest, 'sharm_order', { p_id: o2.data.id })).data
  ok('customer sees the driver counter-offer of 80', Number(t2?.ride?.offers?.[0]?.fare) === 80, JSON.stringify(t2?.ride?.offers?.[0] || null))
  await call(guest, 'sharm_ride_accept_offer', { p_ride: t2.ride.id, p_offer: t2.ride.offers[0].id })
  board = (await call(driver, 'sharm_driver_board', { p_driver: driverId })).data
  ok('job moves to the driver current work with the customer contact', board?.mine?.[0]?.customer_phone === PHONE && Number(board.mine[0].final_fare) === 80, '')
  await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: job.id, p_status: 'started' })
  t2 = (await call(guest, 'sharm_order', { p_id: o2.data.id })).data
  ok('customer sees the order on the way with driver name and phone', t2?.status === 'on_the_way' && !!t2?.ride?.driver?.phone, t2?.status)
  await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: job.id, p_status: 'done' })
  t2 = (await call(guest, 'sharm_order', { p_id: o2.data.id })).data
  ok('delivered: customer pays 180 + 80 = 260', t2?.status === 'delivered' && Number(t2?.total) === 260, `status ${t2?.status}, total ${t2?.total}`)
  const storeView = ((await call(shop, 'sharm_store_orders', { p_provider: storeId })).data || []).find((o) => o.id === o2.data.id)
  ok('store sees who the driver was', storeView?.status === 'delivered' && !!storeView?.ride?.driver_phone, '')

  // ── 5. A ride to a place on the map from 5 USD ──
  const place = ((await call(guest, 'sharm_places')).data || []).find((p) => p.c === 'supermarket')
  const low = await call(guest, 'sharm_request_ride', { p_service: 'shop_trip', p_name: 'Иван Тест', p_phone: PHONE, p_pickup: { name: 'Test Hotel', lat: 27.93, lng: 34.35 }, p_dropoff: null, p_offer: 4, p_currency: 'USD', p_place: place.id, p_lang: 'ru' })
  ok('a ride under 5 USD is refused', low.err?.includes('offer_too_low'), low.err || 'accepted')
  const r = await call(guest, 'sharm_request_ride', { p_service: 'shop_trip', p_name: 'Иван Тест', p_phone: PHONE, p_pickup: { name: 'Test Hotel', lat: 27.93, lng: 34.35 }, p_dropoff: null, p_offer: 5, p_currency: 'USD', p_place: place.id, p_lang: 'ru' })
  ok('customer requests a ride to a place for 5 USD', !r.err && !!r.data?.id, r.err || '')
  const acc = await call(driver, 'sharm_driver_accept', { p_driver: driverId, p_ride: r.data.id })
  let rv = (await call(guest, 'sharm_ride', { p_id: r.data.id })).data
  ok('driver accepts and the customer sees driver and car', !acc.err && rv?.status === 'accepted' && rv?.driver?.car?.plate === 'ط ر ب 1234', acc.err || JSON.stringify(rv?.driver?.car || null))
  await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: r.data.id, p_status: 'started' })
  await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: r.data.id, p_status: 'done' })
  rv = (await call(guest, 'sharm_ride', { p_id: r.data.id })).data
  ok('ride finishes', rv?.status === 'done', rv?.status)

  // ── 6. Madmona share recorded, cash stays with the provider ──
  const sd = (await call(shop, 'sharm_my_commission', { p_provider: storeId })).data || []
  ok('store owes 8% of 120 + 180 = 24 EGP', Number(sd.find((x) => x.currency === 'EGP')?.due) === 24, JSON.stringify(sd))
  const dd = (await call(driver, 'sharm_my_commission', { p_provider: driverId })).data || []
  ok('driver owes 10% of 80 = 8 EGP and 10% of 5 = 0.5 USD', Number(dd.find((x) => x.currency === 'EGP')?.due) === 8 && Number(dd.find((x) => x.currency === 'USD')?.due) === 0.5, JSON.stringify(dd))
  const adminTry = await call(driver, 'sharm_admin_commissions')
  ok('a provider cannot open the admin commissions list', adminTry.err?.includes('not_admin'), adminTry.err || 'OPENED')
  const cross = await call(driver, 'sharm_store_orders', { p_provider: storeId })
  ok('driver cannot read the store orders', !!cross.err, cross.err || 'READ')
} catch (e) {
  ok('script ran to the end', false, e.message)
} finally {
  // storage files and sign-in accounts; database rows are removed by e2e_live_cleanup.sql
  for (const id of [driverId, storeId].filter(Boolean)) {
    const { data } = await admin.storage.from('provider-docs').list(id)
    if (data?.length) await admin.storage.from('provider-docs').remove(data.map((f) => `${id}/${f.name}`))
  }
  for (const u of users) await admin.auth.admin.deleteUser(u)
}
const fails = results.filter((r) => r[0] === 'FAIL')
for (const [s, n, d] of results) console.log(`${s}  ${n}${d ? '  [' + d + ']' : ''}`)
console.log(`\n${results.length - fails.length} passed, ${fails.length} failed`)
