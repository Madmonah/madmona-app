// Live check of "My orders" and driver tracking, through the real pages on the production site, at phone size.
// A temporary supermarket and driver are created; a customer orders from the mart page, closes it, and follows the
// order from /orders while the store accepts and the driver takes it, moves and delivers. Also: finding an order
// by code from another phone, and asking for a ride from the map. Rows are removed by e2e_live_cleanup.sql.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire('E:/madmona-app/')
const { createClient } = require('@supabase/supabase-js')
const { chromium } = require('playwright')
const env = Object.fromEntries(readFileSync('E:/madmona-app/.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]))
const URL_ = env.NEXT_PUBLIC_SUPABASE_URL, ANON = env.NEXT_PUBLIC_SUPABASE_ANON_KEY, BASE = 'https://www.madmonacairo.com'
const mk = (key) => createClient(URL_, key, { auth: { persistSession: false, autoRefreshToken: false } })
const admin = mk(env.SUPABASE_SERVICE_ROLE_KEY), guest = mk(ANON)
const stamp = Date.now(), pass = 'E2e!' + stamp + 'x'
const PHONE = '+79005550003', PHONE2 = '+79005550004'
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const results = [], users = [], errors = []
const ok = (name, cond, detail = '') => { results.push([cond ? 'PASS' : 'FAIL', name, detail]); return cond }
const call = async (c, fn, args) => { const { data, error } = await c.rpc(fn, args); return { data, err: error ? error.message : null } }
const account = async (label) => {
  const email = `e2e-${label}-${stamp}@madmona-test.invalid`
  const { data, error } = await admin.auth.admin.createUser({ email, password: pass, email_confirm: true })
  if (error) throw new Error('create user: ' + error.message)
  users.push(data.user.id)
  const c = mk(ANON)
  const s = await c.auth.signInWithPassword({ email, password: pass })
  if (s.error) throw new Error('sign in: ' + s.error.message)
  return c
}
const SHOT = process.env.SHOT === '1' // keep pictures of the tracking screens in sharm/data/_shots (git-ignored)
const shot = async (page, name) => { if (SHOT) await page.screenshot({ path: `E:/madmona-app/sharm/data/_shots/orders-${name}.png`, fullPage: true }) }
const seen = async (page, sel, ms = 25000) => { try { await page.waitForSelector(sel, { timeout: ms, state: 'visible' }); return true } catch { return false } }
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ar-EG' }

let driverId = null, storeId = null, browser = null
try {
  // ── a driver with car photos, available, with a live position; a supermarket that uses Madmona delivery ──
  const driver = await account('driver')
  driverId = (await call(driver, 'sharm_signup', { p_kind: 'driver', p_data: { name_ar: 'سواق تجربة', phone: '+201000055501', vehicle_class: 'car', make: 'Hyundai', model: 'Elantra', color: 'أبيض', plate: 'ط ر ب 1234' } })).data
  const app = ((await call(driver, 'sharm_my_applications')).data || [])[0]
  for (const d of (app?.documents || []).filter((x) => x.now)) {
    const path = `${driverId}/${d.code}-${stamp}.png`
    await driver.storage.from('provider-docs').upload(path, PNG, { upsert: true, contentType: 'image/png' })
    await call(driver, 'sharm_signup_doc', { p_provider: driverId, p_code: d.code, p_path: path })
  }
  await call(driver, 'sharm_driver_set_available', { p_driver: driverId, p_on: true })
  const shop = await account('shop')
  storeId = (await call(shop, 'sharm_signup', { p_kind: 'supermarket', p_data: { name_ar: 'ماركت تجربة', phone: '+201000055502', lat: 27.91, lng: 34.33 } })).data
  const prods = ((await call(shop, 'sharm_store_catalog', { p_provider: storeId })).data || []).flatMap((c) => c.products)
  await call(shop, 'sharm_store_set_product', { p_provider: storeId, p_product: prods[0].id, p_price: 45, p_available: true })
  await call(shop, 'sharm_store_set_delivery', { p_provider: storeId, p_mode: 'madmona', p_fee: 0 })
  await call(shop, 'sharm_store_set_available', { p_provider: storeId, p_on: true })
  ok('test store and driver are ready', !!driverId && !!storeId)

  browser = await chromium.launch({ channel: 'chrome' })
  const ctx = await browser.newContext(phone)
  // real drivers are registered now: test requests must not ring their phones
  await ctx.route('**/api/push', (r) => r.request().method() === 'POST' ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"sent":0}' }) : r.continue())
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push('customer: ' + e.message))

  // ── nothing ordered yet ──
  await page.goto(BASE + '/orders', { waitUntil: 'networkidle' })
  ok('"My orders" opens empty with a clear message, and is one of six tabs', await seen(page, '[data-empty]') && await page.locator('nav a[data-tab]').count() === 6 && await page.locator('[data-live-strip]').count() === 0)

  // ── the customer orders from the mart page ──
  await page.goto(BASE + '/mart', { waitUntil: 'networkidle' })
  await page.locator('main > button', { hasText: 'ماركت تجربة' }).first().click()
  await page.locator('main section button').first().click({ timeout: 20000 })
  await page.locator('button.fixed').click()
  await page.locator('input[inputmode="decimal"]').fill('30')
  await page.locator('input[autocomplete="name"]').fill('Иван Тест')
  await page.locator('input[autocomplete="tel"]').fill(PHONE)
  await page.locator('input[aria-label="الفندق أو العنوان"]').fill('Test Hotel')
  await page.locator('main > button.mt-auto').click()
  const placed = await seen(page, '[data-order] ul li')
  const oid = placed ? await page.locator('[data-order]').getAttribute('data-order') : null
  ok('after ordering, the customer sees the order card with its steps, the item and the total', placed && await page.locator('[data-order] [aria-current="step"]').count() === 1
    && await page.locator('[data-order] ul li').count() === 1 && (await page.locator('[data-order] [data-total]').innerText()).includes('75'), placed ? await page.locator('[data-order] [data-total]').innerText() : 'no card')
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('sharm_my') || '[]'))
  ok('the order is saved on the phone', saved.length === 1 && saved[0].k === 'order' && saved[0].id === oid, JSON.stringify(saved))

  // ── he closes the page and comes back ──
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  ok('home shows a live strip and a count on the orders tab', await seen(page, '[data-live-strip]') && (await page.locator('[data-live-count]').innerText()).trim() === '1')
  await page.locator('[data-live-strip]').click()
  await page.waitForURL('**/orders')
  ok('the strip opens "My orders" and the order is still there, waiting for the store', await seen(page, `[data-order="${oid}"]`) && await page.locator('[data-order] [data-status="new"]').count() === 1 && await page.locator('[data-live-strip]').count() === 0)
  ok('the card shows the delivery address, the store phone and a cancel button', (await page.locator('[data-order]').innerText()).includes('Test Hotel') && await page.locator('[data-order] a[href="tel:+201000055502"]').count() === 1 && await page.locator('[data-order] button', { hasText: 'الغي الطلب' }).count() === 1)

  // ── the store accepts: a map appears before any driver has taken it ──
  await call(shop, 'sharm_store_set_order_status', { p_order: oid, p_status: 'accepted' })
  ok('store accepts: the page updates by itself and shows the map with the store on it', await seen(page, '[data-order] [data-track="route"]') && await seen(page, '[data-order] .leaflet-marker-icon'))
  ok('while searching, the customer is told a driver will appear on the map', (await page.locator('[data-order] [data-track]').innerText()).includes('أول ما سواق'))

  // ── the driver takes it: his card, plate, phone and live position ──
  const rideId = (await call(guest, 'sharm_order', { p_id: oid })).data?.ride?.id
  await call(driver, 'sharm_driver_ping', { p_driver: driverId, p_lat: 27.92, p_lng: 34.34 })
  const acc = await call(driver, 'sharm_driver_accept', { p_driver: driverId, p_ride: rideId })
  ok('driver accepts: the customer sees his name, car, plate and a call button', !acc.err && await seen(page, '[data-order] [data-driver]') && (await page.locator('[data-driver]').innerText()).includes('ط ر ب 1234')
    && (await page.locator('[data-driver]').innerText()).includes('Hyundai') && await page.locator('[data-driver] a[href="tel:+201000055501"]').count() === 1, acc.err || '')
  ok('the driver is on the map, with the road to the store drawn', await seen(page, '[data-order] [data-track="live"]') && await seen(page, '[data-order] .leaflet-overlay-pane path') && await page.locator('[data-order] .leaflet-marker-icon').count() >= 2)
  ok('the customer is told the driver is going to the store first', (await page.locator('[data-order] [data-track]').innerText()).includes('رايح المحل'))

  await page.waitForTimeout(SHOT ? 2500 : 0); await shot(page, 'delivery')
  // ── the driver moves: his marker follows ──
  const at = async () => page.locator('[data-order] .leaflet-marker-icon').last().evaluate((n) => n.style.transform)
  const before = await at()
  await call(driver, 'sharm_driver_ping', { p_driver: driverId, p_lat: 27.915, p_lng: 34.335 })
  let moved = false
  for (let i = 0; i < 14 && !moved; i++) { await page.waitForTimeout(1500); moved = (await at()) !== before }
  ok('when the driver moves, his marker moves on the customer map without a refresh', moved)

  // ── on the way, then delivered ──
  await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: rideId, p_status: 'started' })
  ok('driver picks up: the order shows "on the way"', await seen(page, '[data-order] [data-status="on_the_way"]'))
  await call(driver, 'sharm_driver_set_status', { p_driver: driverId, p_ride: rideId, p_status: 'done' })
  ok('driver delivers: the order shows "delivered"', await seen(page, '[data-order] [data-status="delivered"]'))
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  ok('once delivered, the live strip and the count are gone', await page.locator('[data-live-strip]').count() === 0 && await page.locator('[data-live-count]').count() === 0)
  const claim = (await call(admin, 'sharm_push_claim_customer', { p_kind: 'order', p_id: oid })).data
  ok('the status notification opens "My orders"', claim?.url === '/orders', JSON.stringify(claim?.url))

  // ── another phone: find the order by its code and phone number ──
  const code = (await call(guest, 'sharm_order', { p_id: oid })).data.code
  const ctx2 = await browser.newContext({ ...phone, geolocation: { latitude: 27.93, longitude: 34.35 }, permissions: ['geolocation'] })
  await ctx2.route('**/api/push', (r) => r.request().method() === 'POST' ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"sent":0}' }) : r.continue())
  const other = await ctx2.newPage()
  other.on('pageerror', (e) => errors.push('other phone: ' + e.message))
  await other.goto(BASE + '/orders', { waitUntil: 'networkidle' })
  await other.locator('input[autocapitalize="characters"]').fill(code)
  await other.locator('main input[autocomplete="tel"]').fill('+79005550009')
  await other.locator('main section button').last().click()
  ok('the code with a wrong phone number finds nothing', await seen(other, '[role="alert"]', 12000) && await other.locator('[data-order]').count() === 0)
  await other.locator('input[autocapitalize="characters"]').fill(code.toLowerCase())
  await other.locator('main input[autocomplete="tel"]').fill(PHONE)
  await other.locator('main section button').last().click()
  ok('the code with the right phone number brings the order to this phone', await seen(other, `[data-order="${oid}"]`, 15000))

  // ── a ride asked from the map ──
  const place = ((await call(guest, 'sharm_places')).data || []).find((p) => p.c === 'sight')
  await other.goto(`${BASE}/map?p=${place.id}`, { waitUntil: 'networkidle' })
  await other.locator('button', { hasText: 'توصيلة لهنا' }).first().click({ timeout: 20000 })
  const dlg = other.locator('[role="dialog"]')
  await dlg.locator('input[autocomplete="name"]').fill('Иван Тест')
  await dlg.locator('input[autocomplete="tel"]').fill(PHONE2)
  await dlg.locator('input').nth(2).fill('Test Hotel')
  await other.waitForSelector('[role="dialog"] [data-fare="tariff"]', { timeout: 15000 }).catch(() => {})
  await other.waitForTimeout(2500) // the road distance arrives
  const tariff = (await call(guest, 'sharm_fares')).data
  const shownFare = parseInt(await dlg.locator('[data-fare-total]').innerText(), 10)
  const sheetText = await dlg.innerText()
  const kmShown = Number((sheetText.match(/× ([\d.]+) كم/) || [])[1])
  ok('the ride price is the taxi tariff for the road distance, shown before asking', await dlg.locator('[data-fare="tariff"]').count() === 1 && kmShown > 0
    && Math.abs(shownFare - Math.round(tariff.taxi_flag_egp + tariff.taxi_per_km_egp * kmShown)) <= 2 && sheetText.includes('تعريفة التاكسي'), `${shownFare} EGP for ${kmShown} km`)
  ok('the customer cannot go below the tariff, but can add to it', await dlg.locator('button[aria-label="-"]').isDisabled() && (await dlg.locator('button[aria-label="+"]').click(), parseInt(await dlg.locator('[data-fare-total]').innerText(), 10) === shownFare + 5))
  await dlg.locator('button.h-14').click()
  const asked = await seen(other, '[role="dialog"] [data-ride]')
  const rid = asked ? await dlg.locator('[data-ride]').getAttribute('data-ride') : null
  ok('asking for a ride from the map shows the ride card with the destination on a map', asked && await seen(other, '[role="dialog"] [data-track="route"]') && await dlg.locator('[data-status="searching"]').count() === 1)
  await other.goto(BASE + '/orders', { waitUntil: 'networkidle' })
  const rideRow = (await call(guest, 'sharm_ride', { p_id: rid })).data
  ok('the ride is saved in pounds at the price shown', rideRow?.currency === 'EGP' && Number(rideRow?.offered_fare) === shownFare + 5 && Number(rideRow?.reference_fare) <= shownFare, `${rideRow?.offered_fare} ${rideRow?.currency}, straight-line tariff ${rideRow?.reference_fare}`)
  ok('the ride is in "My orders" after the sheet is closed', await seen(other, `[data-ride="${rid}"]`) && await other.locator('h2').count() >= 2)
  await call(driver, 'sharm_driver_ping', { p_driver: driverId, p_lat: 27.92, p_lng: 34.34 })
  const acc2 = await call(driver, 'sharm_driver_accept', { p_driver: driverId, p_ride: rid })
  ok('a driver takes the ride: live map with the distance and time to arrive', !acc2.err && await seen(other, `[data-ride="${rid}"] [data-track="live"]`) && await seen(other, `[data-ride="${rid}"] [data-driver]`), acc2.err || '')
  let etaText = ''
  for (let i = 0; i < 12 && !/\d/.test(etaText); i++) { await other.waitForTimeout(1500); etaText = await other.locator(`[data-ride="${rid}"] [data-track] p`).innerText().catch(() => '') }
  ok('the customer reads how far the driver is', /\d/.test(etaText) && etaText.includes('كم'), etaText)

  await shot(other, 'ride')
  await other.goto(BASE + '/', { waitUntil: 'networkidle' }); await other.waitForTimeout(SHOT ? 2500 : 0); await shot(other, 'home-strip')
  // ── privacy ──
  const leak = (await call(guest, 'sharm_my_activity', { p_orders: [crypto.randomUUID()], p_rides: [rideId], p_rentals: [] })).data
  ok('guessing ids returns nothing, and a delivery ride is not listed on its own', leak?.orders?.length === 0 && leak?.rides?.length === 0, JSON.stringify(leak))
  ok('no script errors on any page', errors.length === 0, errors.join(' | ').slice(0, 300))
} catch (e) {
  ok('script ran to the end', false, e.message.slice(0, 300))
} finally {
  await browser?.close().catch(() => {})
  for (const id of [driverId, storeId].filter(Boolean)) {
    const { data } = await admin.storage.from('provider-docs').list(id)
    if (data?.length) await admin.storage.from('provider-docs').remove(data.map((f) => `${id}/${f.name}`))
  }
  for (const u of users) await admin.auth.admin.deleteUser(u)
}
for (const [s, n, d] of results) console.log(`${s}  ${n}${d ? '  [' + d + ']' : ''}`)
console.log(`\n${results.filter((r) => r[0] === 'PASS').length} passed, ${results.filter((r) => r[0] === 'FAIL').length} failed`)
