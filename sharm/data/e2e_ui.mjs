// Click-through of the live pages in a real browser at phone size: a temporary driver account fills the sign-up
// form on /join, uploads a document photo and opens the driver dashboard; then the home, mart and map pages are
// opened as a visitor. Screenshots go to sharm/data/_shots. Storage files and the account are removed at the end;
// database rows are removed by e2e_live_cleanup.sql.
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
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
writeFileSync(SHOTS + 'doc.png', PNG)

const results = []
const ok = (name, cond, detail = '') => { results.push([cond ? 'PASS' : 'FAIL', name, detail]); return cond }
const stamp = Date.now(), email = `e2e-ui-${stamp}@madmona-test.invalid`, pass = 'E2e!' + stamp + 'x'
let userId = null, browser = null
const errors = []
try {
  const created = await admin.auth.admin.createUser({ email, password: pass, email_confirm: true })
  if (created.error) throw new Error(created.error.message)
  userId = created.data.user.id
  const api = mk(env.NEXT_PUBLIC_SUPABASE_ANON_KEY), guest = mk(env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
  const signed = await api.auth.signInWithPassword({ email, password: pass })
  if (signed.error) throw new Error(signed.error.message)

  // the bundled Chromium on this machine does not start, so the installed Chrome is used
  browser = await chromium.launch({ channel: 'chrome' })
  const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true, locale: 'ar-EG', geolocation: { latitude: 27.92, longitude: 34.34 }, permissions: ['geolocation', 'notifications'] } // a headless browser refuses notifications unless they are granted here

  // ── signed-in driver ──
  const ctx = await browser.newContext(phone)
  await ctx.addInitScript(([session]) => { try { localStorage.setItem('sharm-admin-auth', session); localStorage.setItem('sharm_lang', 'ar') } catch {} }, [JSON.stringify(signed.data.session)])
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push('join/driver: ' + e.message))
  // the empty-form step below is refused by the server on purpose (400 from sharm_signup); anything else is an error
  page.on('response', (r) => { if (r.status() >= 400 && !/\/rpc\/sharm_signup$/.test(new URL(r.url()).pathname)) errors.push(`http ${r.status()}: ${new URL(r.url()).pathname}`) })
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push('console: ' + m.text().slice(0, 160)) })

  await page.goto(BASE + '/join?kind=driver', { waitUntil: 'networkidle' })
  await page.getByText('بياناتك').waitFor({ timeout: 20000 })
  const fields = await page.locator('main label').count()
  ok('driver form asks for name, phone and the car details', fields === 7, fields + ' fields')
  await page.screenshot({ path: SHOTS + '1-join-driver-form.png' })

  await page.getByRole('button', { name: 'ابعت الطلب' }).click()
  const warned = await page.getByText('كمّل الخانات المطلوبة').waitFor({ timeout: 10000 }).then(() => true).catch(() => false)
  ok('empty form shows a clear message', warned)

  await page.locator('label', { hasText: 'الاسم بالكامل بالعربي' }).locator('input').fill('سواق تجربة الشاشة')
  await page.locator('label', { hasText: 'رقم الموبايل' }).locator('input').fill('01000055503')
  await page.locator('label', { hasText: 'نوع العربية' }).locator('select').selectOption('car')
  await page.locator('label', { hasText: 'ماركة العربية' }).locator('input').fill('Hyundai')
  await page.locator('label', { hasText: 'الموديل' }).locator('input').fill('Elantra')
  await page.locator('label', { hasText: 'اللون' }).locator('input').fill('أبيض')
  await page.locator('label', { hasText: 'رقم اللوحة' }).locator('input').fill('ط ر ب 5678')
  await page.getByRole('button', { name: 'ابعت الطلب' }).click()
  const ready = await page.getByText('حسابك شغال').waitFor({ timeout: 20000 }).then(() => true).catch(() => false)
  ok('after sending, the account shows as active', ready)
  ok('driver is told to upload the car photos to start', await page.getByText('ارفع صور العربية عشان تبدأ تستقبل طلبات').count() > 0)
  ok('three documents are marked as required now', await page.getByText('مطلوب دلوقتي').count() === 3, (await page.getByText('مطلوب دلوقتي').count()) + ' marked')
  const docRows = await page.locator('input[type=file]').count()
  ok('eleven document rows with an upload button each', docRows === 11, docRows + ' rows')
  await page.screenshot({ path: SHOTS + '2-join-driver-active.png', fullPage: true })

  await page.locator('input[type=file]').first().setInputFiles(SHOTS + 'doc.png')
  const uploaded = await page.getByText('اترفعت').first().waitFor({ timeout: 25000 }).then(() => true).catch(() => false)
  ok('choosing a photo uploads it and marks the document received', uploaded)
  await page.screenshot({ path: SHOTS + '3-join-driver-uploaded.png' })

  await page.getByRole('link', { name: 'افتح لوحة شغلك' }).click()
  await page.waitForURL('**/driver', { timeout: 20000 })
  const dash = await page.getByText('طلبات مفتوحة').waitFor({ timeout: 20000 }).then(() => true).catch(() => false)
  ok('driver dashboard opens with the open-requests list', dash)
  const toggle = page.getByRole('button', { name: /مش متاح/ })
  if (await toggle.count()) { await toggle.click(); await page.getByText('متاح دلوقتي').waitFor({ timeout: 15000 }).catch(() => {}) }
  ok('driver can switch himself to available', await page.getByText('متاح دلوقتي').count() > 0)
  ok('dashboard reminds him the car photos are missing', await page.getByText('ناقصك صور العربية').count() > 0)
  ok('dashboard offers to turn on phone notifications', await page.getByRole('button', { name: 'فعّل إشعارات الطلبات على الموبايل' }).count() > 0)
  const located = await page.getByText('موقعك ظاهر على الخريطة').waitFor({ timeout: 20000 }).then(() => true).catch(() => false)
  ok('dashboard starts sharing the driver location', located)
  ok('driver sees our own map in his dashboard, with no link out to another maps app', await page.locator('.leaflet-container').count() === 1 && await page.locator('a[href*="google.com/maps"]').count() === 0)
  ok('driver can set a profile picture', await page.getByText('صورتك').count() > 0)

  // give the driver a real job so the route shows: finish the car photos, then a customer asks for a ride nearby
  const appId = ((await api.rpc('sharm_my_applications')).data || [])[0]?.id
  for (const code of ['vehicle_photo_back', 'vehicle_photo_inside']) {
    const p = appId + '/' + code + '-' + stamp + '.png'
    await api.storage.from('provider-docs').upload(p, PNG, { upsert: true, contentType: 'image/png' })
    await api.rpc('sharm_signup_doc', { p_provider: appId, p_code: code, p_path: p })
  }
  const place = ((await guest.rpc('sharm_places')).data || []).find((x) => x.c === 'supermarket')
  const asked = await guest.rpc('sharm_request_ride', { p_service: 'shop_trip', p_name: 'Иван Тест', p_phone: '+79005550002', p_pickup: { name: 'Test Hotel', lat: 27.93, lng: 34.35 }, p_dropoff: null, p_offer: 5, p_currency: 'USD', p_place: place.id, p_lang: 'ru' })
  await page.reload({ waitUntil: 'networkidle' })
  const pin = await page.getByText('5 $', { exact: true }).first().waitFor({ timeout: 20000 }).then(() => true).catch(() => false)
  ok('the open request shows on the driver map with its price', pin && await page.getByText('1 طلب مفتوح على الخريطة').count() > 0)
  await page.screenshot({ path: SHOTS + '4a-driver-map-open-request.png' })
  await api.rpc('sharm_driver_accept', { p_driver: appId, p_ride: asked.data.id })
  await page.reload({ waitUntil: 'networkidle' })
  const routed = await page.getByText('على الطريق:').waitFor({ timeout: 30000 }).then(() => true).catch(() => false)
  ok('after accepting, the map draws the road route to the pickup with distance and time', routed && await page.locator('.leaflet-overlay-pane path').count() > 0, (await page.locator('text=على الطريق:').first().textContent().catch(() => '')) || '')
  await page.waitForTimeout(1500)
  await page.screenshot({ path: SHOTS + '4b-driver-map-route.png' })
  await page.screenshot({ path: SHOTS + '4-driver-dashboard.png', fullPage: true })
  // the real-life case: the driver has a job but is switched to "not available"; the customer must still see him move
  const off = page.getByRole('button', { name: /متاح دلوقتي/ })
  if (await off.count()) { await off.click(); await page.getByText('مش متاح').first().waitFor({ timeout: 15000 }).catch(() => {}) }
  await page.waitForTimeout(16000)
  await ctx.setGeolocation({ latitude: 27.925, longitude: 34.345 })
  let follows = false
  for (let i = 0; i < 16 && !follows; i++) { await page.waitForTimeout(1500); const rv = (await guest.rpc('sharm_ride', { p_id: asked.data.id })).data; follows = Math.abs(Number(rv?.driver?.lat) - 27.925) < 0.0005 }
  ok('a driver on a job keeps sending his position even when switched to not available', follows)
  await ctx.close()

  // ── visitor pages ──
  const vctx = await browser.newContext(phone)
  await vctx.addInitScript(() => { try { localStorage.setItem('sharm_lang', 'ar') } catch {} })
  const v = await vctx.newPage()
  v.on('pageerror', (e) => errors.push('visitor: ' + e.message))
  await v.goto(BASE + '/', { waitUntil: 'networkidle' })
  const rates = await v.getByText('أسعار العملات النهارده').waitFor({ timeout: 20000 }).then(() => true).catch(() => false)
  ok('home page shows the exchange-rates card', rates)
  ok('rates card credits the Central Bank', await v.getByText('السعر الرسمي للبنك المركزي المصري').count() > 0)
  await v.getByText('أسعار العملات النهارده').scrollIntoViewIfNeeded().catch(() => {})
  await v.screenshot({ path: SHOTS + '5-home-rates.png' })
  // home after the design pass
  const tabs = await v.locator('nav a[data-tab]').count()
  ok('home has six working bottom tabs and no dead "soon" button', tabs === 6 && await v.locator('nav button').count() === 0, tabs + ' tabs')
  const cards = await v.locator('section a[href^="/map?p="]').count(), withPhoto = await v.locator('section a[href^="/map?p="] img').count()
  ok('every "most visited" card has a photo', cards >= 6 && cards === withPhoto, withPhoto + ' photos on ' + cards + ' cards')
  ok('home opens with a photo of Sharm behind the title and the search box', await v.locator('header img.object-cover').count() === 1 && await v.locator('form[role="search"] input').count() === 1)
  ok('home links to share-and-earn', await v.locator('a[href="/share"]').count() >= 2)
  const man = await (await fetch(BASE + '/manifest.webmanifest')).json().catch(() => ({}))
  ok('the app manifest is the Sharm one', man.theme_color === '#2B4521' && man.display === 'standalone' && (man.icons || []).length === 4, man.name)
  ok('layout links the manifest', await v.locator('link[rel="manifest"]').count() === 1)
  ok('old-site pages are gone', (await fetch(BASE + '/cosmos.html')).status === 404 && (await fetch(BASE + '/manifest.json')).status === 404)

  // share and earn
  await v.goto(BASE + '/share', { waitUntil: 'networkidle' })
  await v.locator('input').nth(0).fill('E2E Sharer')
  await v.locator('input').nth(1).fill('+79005550199')
  await v.locator('section button').first().click()
  const gotQr = await v.locator('img[alt="QR"]').waitFor({ timeout: 20000 }).then(() => true).catch(() => false)
  ok('share page gives a QR code after name and phone', gotQr)
  const linkText = (await v.getByText('/?r=').first().textContent().catch(() => '')) || ''
  const rcode = (linkText.match(/\?r=([A-Z0-9]{6})/) || [])[1] || ''
  ok('share link carries a six-character code', !!rcode, linkText)
  ok('QR can be saved as a picture', await v.locator('a[download^="madmona-"]').count() === 1)
  await v.waitForTimeout(1500)
  await v.screenshot({ path: SHOTS + '6-share.png', fullPage: true })
  // a second person opens the shared link
  const fctx = await browser.newContext(phone)
  const f = await fctx.newPage()
  await f.goto(BASE + '/?r=' + rcode, { waitUntil: 'networkidle' })
  ok('opening the shared link remembers the code on that phone', (await f.evaluate(() => localStorage.getItem('sharm_ref'))) === rcode)
  await f.goto(BASE + '/share', { waitUntil: 'networkidle' })
  ok('the second person gets his own empty form, not the first one\'s code', await f.locator('img[alt="QR"]').count() === 0 && await f.locator('input').count() === 2)
  await fctx.close()
  await v.reload({ waitUntil: 'networkidle' })
  const phones = ((await v.locator('[data-k="share_devices"]').textContent({ timeout: 15000 }).catch(() => '')) || '').trim()
  ok('the second phone is counted for the sharer by the phone itself, with no number typed', /1$/.test(phones), phones)

  // install tab
  await v.goto(BASE + '/install', { waitUntil: 'networkidle' })
  await v.waitForTimeout(1200)
  ok('install page opens with its six tabs', await v.locator('nav a[data-tab]').count() === 6 && await v.locator('h1').count() >= 1)
  await v.screenshot({ path: SHOTS + '7-install.png', fullPage: true })

  await v.goto(BASE + '/join', { waitUntil: 'networkidle' })
  const kinds = await v.locator('main button').count()
  ok('join page lists the ten kinds of provider', kinds === 10, kinds + ' kinds')
  await v.screenshot({ path: SHOTS + '6-join-kinds.png', fullPage: true })
  await v.goto(BASE + '/mart', { waitUntil: 'networkidle' })
  ok('mart page opens and says there are no stores yet', await v.getByText('لسه مفيش محلات شغالة هنا').count() > 0)
  await v.goto(BASE + '/map', { waitUntil: 'networkidle' })
  ok('map page opens with the free filter', await v.getByRole('button', { name: /مجاني/ }).count() > 0)
  // categories and search on the map
  const shownN = async () => Number(await v.locator('[data-shown]').getAttribute('data-shown').catch(() => -1))
  const chipN = async (c) => Number((((await v.locator(`[data-cat="${c}"]`).textContent()) || '').match(/(\d+)\s*$/) || [])[1] || -2)
  await v.waitForTimeout(1500)
  for (const c of ['shop', 'pharmacy', 'hotel']) {
    await v.locator(`[data-cat="${c}"]`).scrollIntoViewIfNeeded(); await v.locator(`[data-cat="${c}"]`).click(); await v.waitForTimeout(700)
    ok(`category "${c}" shows all its places on the map`, (await shownN()) > 0 && (await shownN()) === (await chipN(c)), (await shownN()) + ' shown')
  }
  await v.screenshot({ path: SHOTS + '8-map-hotels.png' })
  await v.getByRole('button', { name: /مجاني/ }).click(); await v.waitForTimeout(400)
  await v.locator('[data-cat="shop"]').scrollIntoViewIfNeeded(); await v.locator('[data-cat="shop"]').click(); await v.waitForTimeout(600)
  ok('choosing "free" and then "shops" shows all the shops, not an empty map', (await shownN()) === (await chipN('shop')), (await shownN()) + ' shown')
  const box = v.locator('form[role="search"] input')
  await box.fill('صيدليه'); await v.waitForTimeout(600)
  const ph = await v.locator('form[role="search"] ~ div li, ul li').count()
  ok('searching a category word (written with a different final letter) lists its places', ph >= 5, ph + ' results')
  await box.fill('الصحابه'); await v.waitForTimeout(600)
  const hits = await v.locator('ul li button').count()
  await v.screenshot({ path: SHOTS + '8-map-search.png' })
  await v.locator('ul li button').first().click(); await v.waitForTimeout(900)
  ok('searching a place name finds it and a tap opens its card', hits >= 1 && await v.locator('h2').count() === 1, hits + ' results')
  await v.screenshot({ path: SHOTS + '8-map-place.png' })
  await box.fill('zzqqxx'); await v.waitForTimeout(500)
  ok('a search with no match says so', (await shownN()) <= 0 && await v.locator('ul li').count() === 0 && await v.getByText('مفيش نتيجة').count() === 1)
  ok('map page has the six bottom tabs', await v.locator('nav a[data-tab]').count() === 6)
  // search from the home page
  await v.goto(BASE + '/', { waitUntil: 'networkidle' })
  await v.locator('form[role="search"] input').fill('soho')
  await v.locator('form[role="search"] button[type="submit"]').click()
  await v.waitForURL(/\/map\?q=soho/, { timeout: 15000 }).catch(() => {})
  await v.waitForTimeout(2500)
  ok('search on the home page opens the map with the results', /q=soho/.test(v.url()) && await v.locator('ul li button').count() >= 1, v.url())
  await vctx.close()
  ok('no script errors on any page', errors.length === 0, errors.slice(0, 4).join(' | '))
} catch (e) {
  ok('script ran to the end', false, e.message.slice(0, 300))
} finally {
  if (browser) await browser.close()
  if (userId) {
    // remove only this test account's own document folder (its folder name is its provider id)
    try {
      const me = mk(env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
      await me.auth.signInWithPassword({ email, password: pass })
      const { data: apps } = await me.rpc('sharm_my_applications')
      for (const a of apps || []) {
        const { data: files } = await admin.storage.from('provider-docs').list(a.id)
        if (files?.length) await admin.storage.from('provider-docs').remove(files.map((x) => `${a.id}/${x.name}`))
      }
    } catch {}
    await admin.auth.admin.deleteUser(userId)
  }
}
for (const [s, n, d] of results) console.log(`${s}  ${n}${d ? '  [' + d + ']' : ''}`)
console.log(`\n${results.filter((r) => r[0] === 'PASS').length} passed, ${results.filter((r) => r[0] === 'FAIL').length} failed`)
