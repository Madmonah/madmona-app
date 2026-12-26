// Live test of rentals in a real browser at phone size: a temporary owner adds a chalet with a photo from his
// dashboard, a visitor finds it and asks to book, the owner confirms and completes, and the commission is recorded.
// Car rental and a travel-agency offer on a hotel are added through the same account and checked on their pages.
// The account and its photos are removed at the end; database rows are removed by e2e_live_cleanup.sql.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire('E:/madmona-app/')
const { createClient } = require('@supabase/supabase-js')
const { chromium } = require('playwright')
const env = Object.fromEntries(readFileSync('E:/madmona-app/.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]))
const mk = (key) => createClient(env.NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } })
const admin = mk(env.SUPABASE_SERVICE_ROLE_KEY)
const BASE = 'https://www.madmonacairo.com', SHOTS = 'E:/madmona-app/sharm/data/_shots/'
mkdirSync(SHOTS, { recursive: true })
const results = []
const ok = (name, cond, detail = '') => { results.push([cond ? 'PASS' : 'FAIL', name, detail]); return cond }
const call = async (c, fn, args) => { const { data, error } = await c.rpc(fn, args); return { data, err: error?.message || null } }
const stamp = Date.now(), email = `e2e-rent-${stamp}@madmona-test.invalid`, pass = 'E2e!' + stamp + 'x', CUST = '+79005550' + String(stamp).slice(-3)
const TITLE = 'شاليه تجربة غرفتين على البحر ' + String(stamp).slice(-4)
let userId = null, browser = null
const errors = [], mine = []
try {
  const created = await admin.auth.admin.createUser({ email, password: pass, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  userId = created.data.user.id
  const api = mk(env.NEXT_PUBLIC_SUPABASE_ANON_KEY), guest = mk(env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  const signed = await api.auth.signInWithPassword({ email, password: pass })
  if (signed.error) throw new Error(signed.error.message)

  // a real photo for the listing (a free-licence picture already used on the site)
  const trend = (await call(guest, 'sharm_trending', { p_limit: 12 })).data || []
  const pic = trend.find((x) => /naama|ras moh/i.test(x.n?.en || '')) || trend[0]
  writeFileSync(SHOTS + 'chalet.jpg', Buffer.from(await (await fetch(pic.img, { headers: { 'User-Agent': 'MadmonaSharm/0.1 (madmona@madmonacairo.com)' } })).arrayBuffer()))

  // sign-up is the same simple form for every kind: name and phone, active at once
  const meta = (await call(guest, 'sharm_signup_meta')).data || []
  ok('sign-up now offers owner, broker, travel agency and car rental', ['host', 'broker', 'travel_agency', 'car_rental'].every((k) => meta.some((m) => m.code === k && m.dashboard === '/host' && m.fields.length >= 2)), meta.length + ' kinds')
  const host = await call(api, 'sharm_signup', { p_kind: 'host', p_data: { name_ar: 'شاليهات تجربة', name_en: 'E2E Chalets', phone: '+201000055504' } })
  const cars = await call(api, 'sharm_signup', { p_kind: 'car_rental', p_data: { name_ar: 'تأجير تجربة', name_en: 'E2E Cars', phone: '+201000055505' } })
  const agency = await call(api, 'sharm_signup', { p_kind: 'travel_agency', p_data: { name_ar: 'سياحة تجربة', name_en: 'E2E Travel', phone: '+201000055506' } })
  mine.push(host.data, cars.data, agency.data)
  const apps = (await call(api, 'sharm_my_applications')).data || []
  ok('the three accounts are active right after sign-up, no approval', apps.length === 3 && apps.every((a) => a.status === 'active'), `${host.err || ''} ${cars.err || ''} ${agency.err || ''}`)

  browser = await chromium.launch({ channel: 'chrome' })
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-EG', permissions: ['notifications'] }
  const ctx = await browser.newContext(phone)
  await ctx.addInitScript(([session]) => { try { localStorage.setItem('sharm-admin-auth', session); localStorage.setItem('sharm_lang', 'ar') } catch {} }, [JSON.stringify(signed.data.session)])
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push('host: ' + e.message))

  // ── the owner adds a chalet from his dashboard ──
  await page.goto(BASE + '/host', { waitUntil: 'networkidle' })
  await page.getByRole('button', { name: 'وحداتي' }).click()
  await page.getByRole('button', { name: 'ضيف غرفة أو وحدة فندقية' }).click()
  await page.locator('[aria-label="النوع"]').selectOption('chalet')
  await page.locator('[aria-label="العنوان"]').fill(TITLE)
  await page.locator('[aria-label="الوصف"]').fill('شاليه دور أرضي بحديقة، غرفتين وصالة ومطبخ مجهز، 3 دقايق من البحر. تجربة من الفريق.')
  await page.locator('[aria-label="اسم الفندق"]').fill('Rixos')
  const sug = page.locator('section button.bg-\\[\\#F6F5F0\\]').first()
  const hasHotel = await sug.waitFor({ timeout: 8000 }).then(() => true).catch(() => false)
  if (hasHotel) await sug.click()
  ok('owner can attach the unit to a hotel or resort by typing its name', hasHotel && await page.locator('[data-hotel]').count() === 1, hasHotel ? await page.locator('[data-hotel]').textContent() : 'no suggestion')
  await page.locator('[aria-label="المنطقة"]').fill('نبق')
  await page.locator('[aria-label="السعر"]').fill('60')
  await page.locator('[aria-label="الأفراد"]').fill('4')
  await page.locator('[aria-label="غرف النوم"]').fill('2')
  await page.locator('input[type="file"]').setInputFiles(SHOTS + 'chalet.jpg')
  const up = await page.locator('section img[src*="/listings/"]').first().waitFor({ timeout: 30000 }).then(() => true).catch(() => false)
  ok('photo uploads and shows in the form', up)
  await page.screenshot({ path: SHOTS + 'r1-host-form.png', fullPage: true })
  await page.getByRole('button', { name: 'احفظ وانشر' }).click()
  const saved = await page.locator('[data-item]').first().waitFor({ timeout: 20000 }).then(() => true).catch(() => false)
  ok('after saving, the chalet is listed in the owner dashboard', saved && await page.getByText(TITLE).count() >= 1)
  await page.screenshot({ path: SHOTS + 'r2-host-items.png', fullPage: true })

  // ── a visitor finds it and asks to book ──
  const vctx = await browser.newContext(phone)
  await vctx.addInitScript(() => { try { localStorage.setItem('sharm_lang', 'ar') } catch {} })
  const v = await vctx.newPage()
  v.on('pageerror', (e) => errors.push('visitor: ' + e.message))
  await v.goto(BASE + '/', { waitUntil: 'networkidle' })
  ok('home has the two new services', await v.locator('a[href="/stays"]').count() === 1 && await v.locator('a[href="/cars"]').count() === 1)
  await v.goto(BASE + '/stays', { waitUntil: 'networkidle' })
  const card = v.locator('[data-listing]', { hasText: TITLE })
  ok('the chalet shows on the stays page with its photo and price', await card.count() === 1 && await card.locator('img').count() === 1 && /60/.test(await card.textContent()))
  await v.screenshot({ path: SHOTS + 'r3-stays.png', fullPage: true })
  await card.click()
  const sheet = v.locator('div.fixed')
  await sheet.locator('input').nth(3).fill('Иван Тест')
  await sheet.locator('input').nth(4).fill(CUST)
  const total = ((await sheet.locator('[data-total]').textContent()) || '').trim()
  ok('two nights at 60 are shown as 120 before sending', /^120\s/.test(total), total)
  await v.screenshot({ path: SHOTS + 'r4-book.png' })
  await sheet.locator('button').last().click()
  const sent = await v.locator('[data-booking="new"]').waitFor({ timeout: 20000 }).then(() => true).catch(() => false)
  ok('booking request is sent and shows as waiting for confirmation', sent)
  const hidden = await v.locator('a[href^="tel:"]').count()
  ok('owner number stays hidden until he confirms', hidden === 0)

  // ── the owner confirms, then completes ──
  await page.goto(BASE + '/host', { waitUntil: 'networkidle' })
  const req = page.locator('[data-booking="new"]')
  ok('owner sees the request with the customer name, number, total and Madmona commission', await req.count() === 1 && /Иван Тест/.test(await req.textContent()) && /120/.test(await req.textContent()) && /12/.test(await req.textContent()))
  await page.screenshot({ path: SHOTS + 'r5-host-request.png', fullPage: true })
  await req.getByRole('button', { name: 'أكّد الحجز' }).click()
  await page.locator('[data-booking="accepted"]').waitFor({ timeout: 15000 }).catch(() => {})
  const list = (await call(guest, 'sharm_listings', { p_type: 'stay', p_place: null })).data || []
  const lid = list.find((x) => x.title === TITLE)?.id
  const d = (n) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10)
  const clash = await call(guest, 'sharm_rent', { p_listing: lid, p_offer: null, p_name: 'Other', p_phone: '+79005550999', p_from: d(2), p_to: d(4), p_guests: 2, p_notes: null, p_lang: 'en' })
  ok('the same nights cannot be booked twice once confirmed', (clash.err || '').includes('not_available'), clash.err || 'BOOKED')
  await v.reload({ waitUntil: 'networkidle' })
  ok('after confirmation the visitor sees the owner number', await v.locator('[data-booking="accepted"] a[href^="tel:"]').count() === 1)
  await v.screenshot({ path: SHOTS + 'r6-confirmed.png' })
  await page.locator('[data-booking="accepted"]').getByRole('button', { name: 'الزبون استلم ودفع' }).click()
  await page.locator('[data-booking="completed"]').waitFor({ timeout: 15000 }).catch(() => {})
  const led = await call(api, 'sharm_my_commission', { p_provider: host.data })
  const dueRow = (led.data || []).find((x) => x.currency === 'USD')
  ok('Madmona commission is recorded when the stay is completed: 10% of 120 = 12 USD, due', (led.data || []).length === 1 && Number(dueRow?.due) === 12, JSON.stringify(led.data || led.err))

  // ── rules ──
  const wrongKind = await call(api, 'sharm_offer_save', { p_provider: host.data, p_id: null, p_data: { place_id: list.find((x) => x.title === TITLE)?.place?.id, price: 50 } })
  ok('an owner account cannot post agency offers', (wrongKind.err || '').includes('kind_cannot_offer'), wrongKind.err || 'SAVED')
  const stranger = await call(guest, 'sharm_listing_save', { p_provider: host.data, p_id: null, p_data: { subtype: 'chalet', title: 'hack', price: 1 } })
  ok('a visitor cannot add or change a listing', (stranger.err || '').includes('not_your_account'), stranger.err || 'SAVED')
  const foreign = await api.storage.from('listings').upload(`00000000-0000-0000-0000-000000000000/x-${stamp}.jpg`, readFileSync(SHOTS + 'chalet.jpg'), { contentType: 'image/jpeg' })
  ok('photos cannot be uploaded into another account folder', !!foreign.error, foreign.error ? foreign.error.message : 'UPLOADED')

  // ── car rental ──
  const car = await call(api, 'sharm_listing_save', { p_provider: cars.data, p_id: null, p_data: { subtype: 'sedan', title: 'Hyundai Elantra 2023 ' + String(stamp).slice(-4), price: 1500, currency: 'EGP', min_units: 2, specs: { seats: 5, gear: 'auto' }, photos: [] } })
  await v.goto(BASE + '/cars', { waitUntil: 'networkidle' })
  ok('a car added by a rental office shows on the cars page', !car.err && await v.locator('[data-listing]', { hasText: 'Hyundai Elantra 2023 ' + String(stamp).slice(-4) }).count() === 1, car.err || '')
  await v.screenshot({ path: SHOTS + 'r7-cars.png', fullPage: true })
  const short = await call(guest, 'sharm_rent', { p_listing: car.data, p_offer: null, p_name: 'Short', p_phone: CUST, p_from: d(1), p_to: d(1), p_guests: 1, p_notes: null, p_lang: 'en' })
  ok('a rental shorter than the minimum days is refused', (short.err || '').includes('min_units'), short.err || 'BOOKED')
  const carBook = await call(guest, 'sharm_rent', { p_listing: car.data, p_offer: null, p_name: 'Иван Тест', p_phone: CUST, p_from: d(1), p_to: d(3), p_guests: 1, p_notes: null, p_lang: 'ru' })
  ok('three rental days at 1500 EGP total 4500', Number(carBook.data?.total) === 4500 && carBook.data?.units === 3, JSON.stringify(carBook.data || carBook.err))

  // ── the customer hears about it on his phone ──
  await call(guest, 'sharm_push_subscribe_customer', { p_phone: CUST, p_endpoint: 'https://push.example.invalid/e2e-' + stamp, p_p256dh: 'k', p_auth: 'a', p_lang: 'ru' })
  await call(api, 'sharm_rental_set_status', { p_provider: cars.data, p_id: carBook.data?.id, p_status: 'accepted' })
  const c1 = await admin.rpc('sharm_push_claim_customer', { p_kind: 'rental', p_id: carBook.data?.id })
  const c2 = await admin.rpc('sharm_push_claim_customer', { p_kind: 'rental', p_id: carBook.data?.id })
  ok('the customer is notified once, in his own language, when his booking is confirmed', c1.data?.subs?.length === 1 && c1.data.subs[0].body === 'Подтверждено' && c1.data.url === '/orders' && c2.data === null, JSON.stringify(c1.data || c1.error?.message))
  const c3 = await call(guest, 'sharm_push_claim_customer', { p_kind: 'rental', p_id: carBook.data?.id })
  ok('a visitor cannot trigger or read customer notifications', !!c3.err, c3.err || 'ALLOWED')
  ok('owner dashboard shows the notifications card with a bell test button', await page.locator('[data-alerts]').count() === 1 && await page.getByRole('button', { name: 'جرّب الجرس' }).count() === 1)

  // ── hotel units only; trips and restaurants on the same system ──
  const noHotel = await call(api, 'sharm_listing_save', { p_provider: host.data, p_id: null, p_data: { subtype: 'chalet', title: 'No hotel unit', price: 50 } })
  ok('a unit that is not inside a hotel or resort is refused', (noHotel.err || '').includes('hotel_required'), noHotel.err || 'SAVED')
  const tripAcc = await call(api, 'sharm_signup', { p_kind: 'trip_operator', p_data: { name_ar: 'رحلات تجربة', name_en: 'E2E Trips', phone: '+201000055507', lat: 27.91, lng: 34.33 } })
  const restAcc = await call(api, 'sharm_signup', { p_kind: 'restaurant', p_data: { name_ar: 'مطعم تجربة', name_en: 'E2E Restaurant', phone: '+201000055508', lat: 27.91, lng: 34.33 } })
  mine.push(tripAcc.data, restAcc.data)
  const tripL = await call(api, 'sharm_listing_save', { p_provider: tripAcc.data, p_id: null, p_data: { subtype: 'sea', title: 'Ras Mohammed boat trip ' + String(stamp).slice(-4), price: 35, currency: 'USD', photos: [] } })
  const menuL = await call(api, 'sharm_listing_save', { p_provider: restAcc.data, p_id: null, p_data: { subtype: 'set_menu', title: 'Seafood dinner ' + String(stamp).slice(-4), price: 600, currency: 'EGP', photos: [] } })
  await v.goto(BASE + '/trips', { waitUntil: 'networkidle' })
  ok('a trip added by an operator shows on the trips page', !tripL.err && await v.locator('[data-listing]', { hasText: 'Ras Mohammed boat trip ' + String(stamp).slice(-4) }).count() === 1, tripAcc.err || tripL.err || '')
  await v.screenshot({ path: SHOTS + 'r9-trips.png', fullPage: true })
  await v.goto(BASE + '/food/tables', { waitUntil: 'networkidle' })
  ok('a set menu added by a restaurant shows on the restaurants page', !menuL.err && await v.locator('[data-listing]', { hasText: 'Seafood dinner ' + String(stamp).slice(-4) }).count() === 1, restAcc.err || menuL.err || '')
  const tripBook = await call(guest, 'sharm_rent', { p_listing: tripL.data, p_offer: null, p_name: 'Иван Тест', p_phone: CUST, p_from: d(2), p_to: d(2), p_guests: 3, p_notes: null, p_lang: 'ru' })
  ok('a trip for three people at 35 USD each totals 105', Number(tripBook.data?.total) === 105 && tripBook.data?.service === 'trips', JSON.stringify(tripBook.data?.total || tripBook.err))
  const menuBook = await call(guest, 'sharm_rent', { p_listing: menuL.data, p_offer: null, p_name: 'Иван Тест', p_phone: CUST, p_from: d(2), p_to: d(2), p_guests: 2, p_notes: null, p_lang: 'ru' })
  ok('a table for two at 600 EGP each totals 1200', Number(menuBook.data?.total) === 1200 && menuBook.data?.service === 'food', JSON.stringify(menuBook.data?.total || menuBook.err))
  const meta2 = (await call(guest, 'sharm_signup_meta')).data || []
  ok('every kind of provider now has a working dashboard', meta2.every((m) => !!m.dashboard), meta2.filter((m) => !m.dashboard).map((m) => m.code).join(','))

  // ── travel agency offer on a hotel, and the indicative price ──
  const places = (await call(guest, 'sharm_places')).data || []
  const hotel = places.find((p) => p.c === 'hotel' && /rixos/i.test(p.n?.en || '')) || places.find((p) => p.c === 'hotel')
  ok('hotels carry an indicative price per night on the map', places.filter((p) => p.c === 'hotel').every((p) => Number(p.pf) > 0 && p.pc === 'USD'), `${places.filter((p) => p.c === 'hotel' && Number(p.pf) > 0).length} of ${places.filter((p) => p.c === 'hotel').length}`)
  const offer = await call(api, 'sharm_offer_save', { p_provider: agency.data, p_id: null, p_data: { place_id: hotel.id, board: 'AI', room: 'Double', price: 100, currency: 'USD', per: 'room', discount: 15, note: 'E2E offer' } })
  await v.goto(BASE + '/map?p=' + hotel.id, { waitUntil: 'networkidle' })
  const row = v.locator(`[data-offer="${offer.data}"]`)
  const seen = await row.waitFor({ timeout: 20000 }).then(() => true).catch(() => false)
  ok('the agency offer shows inside the hotel card on the map with the discounted price (100 less 15% = 85)', seen && /85/.test(await row.textContent()) && /15%/.test(await row.textContent()), offer.err || '')
  await v.screenshot({ path: SHOTS + 'r8-hotel-offer.png' })
  if (seen) { await row.click(); await v.waitForURL(/\/stays\?offer=/, { timeout: 15000 }).catch(() => {}); await v.waitForTimeout(2000) }
  ok('tapping the offer opens the booking form for it', await v.locator('div.fixed [data-total]').count() === 1, v.url())
  const offBook = await call(guest, 'sharm_rent', { p_listing: null, p_offer: offer.data, p_name: 'Иван Тест', p_phone: CUST, p_from: d(5), p_to: d(8), p_guests: 2, p_notes: null, p_lang: 'ru' })
  ok('three nights on the offer total 255 USD', Number(offBook.data?.total) === 255, JSON.stringify(offBook.data?.total || offBook.err))
  await vctx.close(); await ctx.close()
  ok('no script errors on any page', errors.length === 0, errors.slice(0, 4).join(' | '))
} catch (e) {
  ok('script ran to the end', false, e.message.slice(0, 300))
} finally {
  if (browser) await browser.close()
  for (const id of mine.filter(Boolean)) {
    try { const { data: files } = await admin.storage.from('listings').list(id); if (files?.length) await admin.storage.from('listings').remove(files.map((x) => `${id}/${x.name}`)) } catch {}
  }
  if (userId) await admin.auth.admin.deleteUser(userId)
}
for (const [s, n, d] of results) console.log(`${s}  ${n}${d ? '  [' + d + ']' : ''}`)
console.log(`\n${results.filter((r) => r[0] === 'PASS').length} passed, ${results.filter((r) => r[0] === 'FAIL').length} failed`)
