// Live end-to-end check with real signed-in sessions (the same calls the pages make), on the production project.
// Creates two temporary accounts (a driver and a supermarket), walks the sign-up, vehicle photos, live location,
// store pricing, both delivery modes, raising an offer, cancelling, a returned order, the store taking a delivery
// over, and a ride; then removes its storage files and accounts. Database rows are removed by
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
const CAR = { name_ar: 'سواق تجربة', phone: '+201000055501', vehicle_class: 'car', make: 'Hyundai', model: 'Elantra', color: 'أبيض', plate: 'ط ر ب 1234' }
const order = (storeId, items, extra = {}) => call(guest, 'sharm_place_order', { p_provider: storeId, p_items: items, p_name: 'Иван Тест', p_phone: PHONE, p_hotel: 'Test Hotel', p_room: '204', p_notes: null, p_lang: 'ru', ...extra })
const track = async (id) => (await call(guest, 'sharm_order', { p_id: id })).data

let driverId = null, storeId = null
try {
  // ── 1. A driver registers a car, the way the /join page does it ──
  const meta = (await call(guest, 'sharm_signup_meta')).data || []
  const dk = meta.find((k) => k.code === 'driver')
  const first = dk.fields.filter((f) => f.stage !== 'later')
  ok('driver sign-up asks for name, phone and the car details', first.length === 7, first.map((f) => f.code).join(', '))

  const driver = await account('driver')
  const missing = await call(driver, 'sharm_signup', { p_kind: 'driver', p_data: { name_ar: 'سواق تجربة', phone: '+201000055501', vehicle_class: 'car', plate: '1' } })
  ok('sign-up without make, model and colour is refused', missing.err?.includes('missing_fields') && missing.err.includes('make'), missing.err || 'accepted')
  const su = await call(driver, 'sharm_signup', { p_kind: 'driver', p_data: CAR })
  driverId = su.data
  ok('driver registers with full car details', !!driverId && !su.err, su.err || '')
  let app = ((await call(driver, 'sharm_my_applications')).data || [])[0]
  ok('driver account is active right away', app?.status === 'active', app?.status)
  const nowDocs = (app?.documents || []).filter((d) => d.now).map((d) => d.code)
  ok('three car photos are required before the first job', nowDocs.length === 3 && app?.docs_now === 3 && app?.docs_due === true, nowDocs.join(', '))
  ok('the other documents wait until 10 jobs', (app?.documents || []).length === 11 && app?.docs_after === 10, `${app?.documents?.length} documents`)

  await call(driver, 'sharm_driver_set_available', { p_driver: driverId, p_on: true })
  const place = ((await call(guest, 'sharm_places')).data || []).find((p) => p.c === 'supermarket')
  const ride = (k, offer) => call(guest, 'sharm_request_ride', { p_service: 'shop_trip', p_name: 'Иван Тест', p_phone: PHONE, p_pickup: { name: 'Test Hotel', lat: 27.93, lng: 34.35 }, p_dropoff: null, p_offer: offer, p_currency: 'USD', p_place: place.id, p_lang: 'ru' })
  const r0 = await ride('early', 5)
  const tooEarly = await call(driver, 'sharm_driver_accept', { p_driver: driverId, p_ride: r0.data.id })
  const tooEarly2 = await call(driver, 'sharm_driver_offer', { p_driver: driverId, p_ride: r0.data.id, p_fare: 6, p_eta: null })
  ok('driver cannot take or bid on a job before uploading the car photos', tooEarly.err?.includes('docs_required') && tooEarly2.err?.includes('docs_required'), `${tooEarly.err} / ${tooEarly2.err}`)
  await call(driver, 'sharm_driver_ping', { p_driver: driverId, p_lat: 27.92, p_lng: 34.34 })
  ok('driver without car photos is not shown on the map', ((await call(guest, 'sharm_drivers_live')).data || []).length === 0)

  // real file uploads, as the page does them
  let uploadErr = ''
  for (const code of nowDocs) {
    const path = `${driverId}/${code}-${stamp}.png`
    const up = await driver.storage.from('provider-docs').upload(path, PNG, { upsert: true, contentType: 'image/png' })
    const reg = await call(driver, 'sharm_signup_doc', { p_provider: driverId, p_code: code, p_path: path })
    if (up.error || reg.err) uploadErr = up.error?.message || reg.err
  }
  app = ((await call(driver, 'sharm_my_applications')).data || [])[0]
  ok('driver uploads the three car photos and can then work', !uploadErr && app?.docs_now === 0 && app?.docs_due === false, uploadErr)
  const path = `${driverId}/vehicle_photo-${stamp}.png`
  const view = await driver.storage.from('provider-docs').createSignedUrl(path, 60)
  ok('driver can open his own photo', !view.error && !!view.data?.signedUrl, view.error?.message || '')
  const peek = await guest.storage.from('provider-docs').createSignedUrl(path, 60)
  const pub = await fetch(`${URL_}/storage/v1/object/public/provider-docs/${path}`)
  ok('a visitor cannot open it and it has no public link', !!peek.error && pub.status >= 400, `${peek.error?.message}, status ${pub.status}`)
  const foreign = await driver.storage.from('provider-docs').upload(`00000000-0000-0000-0000-000000000000/x-${stamp}.png`, PNG, { contentType: 'image/png' })
  ok('upload into another account folder is refused', !!foreign.error, foreign.error ? foreign.error.message : 'UPLOADED')

  // live location
  const live = (await call(guest, 'sharm_drivers_live')).data || []
  ok('available driver with a fresh location shows on the city map', live.length === 1 && Number(live[0].lat) === 27.92 && live[0].class === 'car', JSON.stringify(live[0] || null))
  ok('the map shows no driver name or phone', live.length === 1 && Object.keys(live[0]).sort().join(',') === 'class,lat,lng', Object.keys(live[0] || {}).join(','))
  const badPing = await call(guest, 'sharm_driver_ping', { p_driver: driverId, p_lat: 1, p_lng: 1 })
  ok('nobody else can move the driver on the map', !!badPing.err, badPing.err || 'MOVED')

  // background tracking app (OwnTracks, HTTP mode) posting to the live endpoint with the driver's private link
  const tk = (await call(driver, 'sharm_driver_track_token', { p_driver: driverId })).data
  const post = (k, lat) => fetch('https://www.madmonacairo.com/api/loc?k=' + k, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ _type: 'location', lat, lon: 34.36, tst: Math.floor(Date.now() / 1000), tid: 'md' }) })
  const p1 = await post(tk, 27.95)
  const live2 = (await call(guest, 'sharm_drivers_live')).data || []
  ok('tracking app moves the driver on the map without the page', p1.status === 200 && Number(live2[0]?.lat) === 27.95, 'status ' + p1.status + ', lat ' + live2[0]?.lat)
  const p2 = await post('0'.repeat(64), 27.99)
  const p0 = await fetch('https://www.madmonacairo.com/api/loc?k=' + tk, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ _type: 'status' }) })
  ok('a wrong tracking link is refused; non-location messages are accepted quietly', p2.status === 403 && p0.status === 200, p2.status + ' / ' + p0.status)
  await call(driver, 'sharm_driver_set_available', { p_driver: driverId, p_on: false })
  const p3 = await post(tk, 27.99)
  const hidden = (await call(guest, 'sharm_drivers_live')).data || []
  await call(driver, 'sharm_driver_set_available', { p_driver: driverId, p_on: true })
  const live3 = (await call(guest, 'sharm_drivers_live')).data || []
  const seenApp = (await call(driver, 'sharm_driver_me')).data?.drivers?.[0]?.app_seen
  ok('off duty: the app is seen as connected but the position is not recorded or shown', p3.status === 200 && hidden.length === 0 && Number(live3[0]?.lat) === 27.95 && seenApp === true, 'hidden: ' + (hidden.length === 0) + ', lat ' + live3[0]?.lat + ', app_seen ' + seenApp)
  const steal = await call(guest, 'sharm_driver_track_token', { p_driver: driverId })
  ok('nobody else can read the driver tracking link', !!steal.err, steal.err || 'READ')

  // the early ride: accept now, and the customer tracks the driver
  const acc0 = await call(driver, 'sharm_driver_accept', { p_driver: driverId, p_ride: r0.data.id })
  let rv = (await call(guest, 'sharm_ride', { p_id: r0.data.id })).data
  ok('driver accepts; customer sees driver, car and live position', !acc0.err && rv?.status === 'accepted' && rv?.driver?.car?.plate === CAR.plate && rv?.driver?.car?.make === 'Hyundai' && Number(rv?.driver?.lat) === 27.95, acc0.err || JSON.stringify(rv?.driver || null))
  await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: r0.data.id, p_status: 'started' })
  const lateQuit = await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: r0.data.id, p_status: 'cancelled' })
  ok('driver cannot drop a ride after it started', lateQuit.err?.includes('ride_not_found') || lateQuit.err?.includes('already_started'), lateQuit.err || 'DROPPED')
  await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: r0.data.id, p_status: 'done' })
  rv = (await call(guest, 'sharm_ride', { p_id: r0.data.id })).data
  ok('ride finishes', rv?.status === 'done', rv?.status)
  const low = await ride('low', 4)
  ok('a ride under 5 USD is refused', low.err?.includes('offer_too_low'), low.err || 'accepted')

  // ── 2. A supermarket registers and sets prices ──
  const shop = await account('shop')
  const ss = await call(shop, 'sharm_signup', { p_kind: 'supermarket', p_data: { name_ar: 'ماركت تجربة', phone: '+201000055502', lat: 27.91, lng: 34.33 } })
  storeId = ss.data
  ok('supermarket registers with name, phone and location, active at once', !!storeId && !ss.err, ss.err || '')
  const cat = (await call(shop, 'sharm_store_catalog', { p_provider: storeId })).data || []
  const prods = cat.flatMap((c) => c.products)
  ok('ready-made catalog is offered to the store', cat.length >= 10 && prods.length >= 400, `${cat.length} sections, ${prods.length} items`)
  const [a, b] = prods
  await call(shop, 'sharm_store_set_product', { p_provider: storeId, p_product: a.id, p_price: 45, p_available: true })
  await call(shop, 'sharm_store_set_product', { p_provider: storeId, p_product: b.id, p_price: 30, p_available: true })

  // ── 3. Store delivers by itself at its own fee ──
  await call(shop, 'sharm_store_set_delivery', { p_provider: storeId, p_mode: 'store', p_fee: 20 })
  await call(shop, 'sharm_store_set_available', { p_provider: storeId, p_on: true })
  const o1 = await order(storeId, [{ id: a.id, qty: 2 }, { id: b.id, qty: 1 }])
  ok('customer orders without an account: 2x45 + 30 + 20 delivery = 140', !o1.err && Number(o1.data?.total) === 140, o1.err || `total ${o1.data?.total}`)
  for (const st of ['accepted', 'on_the_way', 'delivered']) await call(shop, 'sharm_store_set_order_status', { p_order: o1.data.id, p_status: st })
  ok('store delivers it and the customer sees delivered', (await track(o1.data.id))?.status === 'delivered')
  const lateCancel = await call(guest, 'sharm_order_cancel', { p_id: o1.data.id })
  ok('a delivered order cannot be cancelled', lateCancel.err?.includes('cannot_cancel_now'), lateCancel.err || 'CANCELLED')

  // customer cancels before the store accepts
  const o3 = await order(storeId, [{ id: a.id, qty: 1 }])
  const c3 = await call(guest, 'sharm_order_cancel', { p_id: o3.data.id })
  const seen3 = ((await call(shop, 'sharm_store_orders', { p_provider: storeId })).data || []).find((o) => o.id === o3.data.id)
  ok('customer cancels before the store accepts; store sees it cancelled', !c3.err && seen3?.status === 'cancelled', c3.err || seen3?.status)

  // ── 4. Madmona delivery: customer offers a fare, raises it, driver counters ──
  await call(shop, 'sharm_store_set_delivery', { p_provider: storeId, p_mode: 'madmona', p_fee: 0 })
  const o2 = await order(storeId, [{ id: a.id, qty: 4 }], { p_delivery_offer: 60, p_lat: 27.93, p_lng: 34.35 })
  ok('customer orders 180 and offers 60 for delivery', !o2.err && Number(o2.data?.items_total) === 180 && Number(o2.data?.delivery_fee) === 60, o2.err || '')
  await call(shop, 'sharm_store_set_order_status', { p_order: o2.data.id, p_status: 'accepted' })
  let t2 = await track(o2.data.id)
  ok('while searching, the customer is not yet told there is no driver', t2?.ride?.status === 'searching' && t2?.ride?.no_driver === false, `no_driver: ${t2?.ride?.no_driver}`)
  const up = await call(guest, 'sharm_ride_raise_offer', { p_ride: t2.ride.id, p_fare: 70 })
  const down = await call(guest, 'sharm_ride_raise_offer', { p_ride: t2.ride.id, p_fare: 65 })
  let board = (await call(driver, 'sharm_driver_board', { p_driver: driverId })).data
  const job = board?.open?.find((x) => x.id === t2.ride.id)
  ok('customer raises the delivery offer to 70 (and cannot lower it)', !up.err && !!down.err && Number(job?.offered_fare) === 70, `${up.err || 'raised'} / ${down.err}`)
  ok('driver sees every open job, with what he pays the store (180)', Number(job?.order_amount) === 180 && Number(job?.reference_fare) > 0, `order ${job?.order_amount}, official tariff ${job?.reference_fare}`)
  await call(driver, 'sharm_driver_offer', { p_driver: driverId, p_ride: job.id, p_fare: 80, p_eta: 10 })
  t2 = await track(o2.data.id)
  await call(guest, 'sharm_ride_accept_offer', { p_ride: t2.ride.id, p_offer: t2.ride.offers[0].id })
  const noCancel = await call(guest, 'sharm_order_cancel', { p_id: o2.data.id })
  ok('once a driver is assigned the customer cannot cancel', noCancel.err?.includes('cannot_cancel_now'), noCancel.err || 'CANCELLED')
  await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: job.id, p_status: 'started' })
  t2 = await track(o2.data.id)
  ok('customer sees the order on the way and tracks the driver', t2?.status === 'on_the_way' && Number(t2?.ride?.driver?.lat) === 27.95 && !!t2?.ride?.driver?.phone, t2?.status)
  const midCancel = await call(shop, 'sharm_store_set_order_status', { p_order: o2.data.id, p_status: 'cancelled' })
  ok('store cannot cancel while the driver has the order', midCancel.err?.includes('order_with_driver'), midCancel.err || 'CANCELLED')
  await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: job.id, p_status: 'done' })
  t2 = await track(o2.data.id)
  ok('delivered: customer pays 180 + 80 = 260', t2?.status === 'delivered' && Number(t2?.total) === 260, `status ${t2?.status}, total ${t2?.total}`)

  // ── 5. Customer does not receive: the order goes back to the store ──
  const o4 = await order(storeId, [{ id: b.id, qty: 5 }], { p_delivery_offer: 60, p_lat: 27.93, p_lng: 34.35 })
  await call(shop, 'sharm_store_set_order_status', { p_order: o4.data.id, p_status: 'accepted' })
  let t4 = await track(o4.data.id)
  await call(driver, 'sharm_driver_accept', { p_driver: driverId, p_ride: t4.ride.id })
  await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: t4.ride.id, p_status: 'started' })
  const nr = await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: t4.ride.id, p_status: 'not_received' })
  t4 = await track(o4.data.id)
  board = (await call(driver, 'sharm_driver_board', { p_driver: driverId })).data
  ok('driver reports the customer did not receive; order is on its way back', !nr.err && t4?.status === 'returning' && t4?.ride?.status === 'returning' && board?.mine?.[0]?.status === 'returning', nr.err || t4?.status)
  const s4 = ((await call(shop, 'sharm_store_orders', { p_provider: storeId })).data || []).find((o) => o.id === o4.data.id)
  ok('store sees the order coming back and what to refund the driver (150)', s4?.status === 'returning' && Number(s4?.items_total) === 150, s4?.status)
  const back = await call(shop, 'sharm_store_set_order_status', { p_order: o4.data.id, p_status: 'returned' })
  t4 = await track(o4.data.id)
  board = (await call(driver, 'sharm_driver_board', { p_driver: driverId })).data
  ok('store confirms the return; order and delivery are closed', !back.err && t4?.status === 'returned' && t4?.ride?.status === 'returned' && board?.mine?.length === 0, back.err || t4?.status)

  // ── 6. No driver: the store takes the delivery over ──
  const o5 = await order(storeId, [{ id: a.id, qty: 1 }], { p_delivery_offer: 50, p_lat: 27.93, p_lng: 34.35 })
  await call(shop, 'sharm_store_set_order_status', { p_order: o5.data.id, p_status: 'accepted' })
  const take = await call(shop, 'sharm_store_take_delivery', { p_order: o5.data.id })
  board = (await call(driver, 'sharm_driver_board', { p_driver: driverId })).data
  let t5 = await track(o5.data.id)
  ok('store takes the delivery over; the job leaves the drivers list', !take.err && t5?.delivery_mode === 'store' && !t5?.ride && board?.open?.length === 0, take.err || `${t5?.delivery_mode}, open ${board?.open?.length}`)
  await call(shop, 'sharm_store_set_order_status', { p_order: o5.data.id, p_status: 'on_the_way' })
  const own = await call(shop, 'sharm_store_set_order_status', { p_order: o5.data.id, p_status: 'returned' })
  t5 = await track(o5.data.id)
  ok('store on its own delivery can mark "customer did not receive"', !own.err && t5?.status === 'returned', own.err || t5?.status)

  // ── 7. Madmona share: only on what was actually delivered ──
  const sd = (await call(shop, 'sharm_my_commission', { p_provider: storeId })).data || []
  ok('store owes 8% of the two delivered orders (120 + 180) = 24 EGP, nothing on returned ones', sd.length === 1 && Number(sd[0].due) === 24, JSON.stringify(sd))
  const dd = (await call(driver, 'sharm_my_commission', { p_provider: driverId })).data || []
  ok('driver owes 10% of 80 = 8 EGP and 10% of 5 USD = 0.5 USD, nothing on the returned delivery', Number(dd.find((x) => x.currency === 'EGP')?.due) === 8 && Number(dd.find((x) => x.currency === 'USD')?.due) === 0.5, JSON.stringify(dd))

  // ── 8. Notifications plumbing and privacy ──
  const sub = await call(driver, 'sharm_push_subscribe', { p_provider: driverId, p_endpoint: `https://push.madmona-test.invalid/${stamp}`, p_p256dh: 'k', p_auth: 'a' })
  const subOther = await call(shop, 'sharm_push_subscribe', { p_provider: driverId, p_endpoint: `https://push.madmona-test.invalid/x${stamp}`, p_p256dh: 'k', p_auth: 'a' })
  ok('a phone can be registered for notifications, only on its own account', !sub.err && !!subOther.err, `${sub.err || 'saved'} / ${subOther.err || 'SAVED ON ANOTHER ACCOUNT'}`)
  const claim = await call(guest, 'sharm_push_claim', { p_kind: 'ride', p_id: r0.data.id })
  ok('visitors cannot read who gets notified', !!claim.err, claim.err || 'READ')
  const cfg = await (await fetch('https://www.madmonacairo.com/api/push')).json().catch(() => ({}))
  ok('the live site has the keys it needs to send notifications', cfg.configured === true, JSON.stringify(cfg))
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
