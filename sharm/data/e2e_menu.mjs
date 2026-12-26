// Live check of the cafe menu, through the real pages at phone size.
// A temporary cafe signs up, writes its menu from its dashboard (one item through the form, the rest through the same
// calls), and a customer orders from it on /food. Rows are removed by e2e_live_cleanup.sql.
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
  return { c, session: s.data.session }
}
const seen = async (page, sel, ms = 25000) => { try { await page.waitForSelector(sel, { timeout: ms, state: 'visible' }); return true } catch { return false } }
const phone = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, locale: 'ar-EG' }
const mute = (ctx) => ctx.route('**/api/push', (r) => r.request().method() === 'POST' ? r.fulfill({ status: 200, contentType: 'application/json', body: '{"sent":0}' }) : r.continue())

let cafeId = null, browser = null
try {
  const owner = await account('cafe')
  const su = await call(owner.c, 'sharm_signup', { p_kind: 'cafe', p_data: { name_ar: 'كافيه تجربة', name_en: 'E2E Cafe', phone: '+201000055509', lat: 27.91, lng: 34.33 } })
  cafeId = su.data
  const kindRow = ((await call(guest, 'sharm_signup_meta')).data || []).find((k) => k.code === 'cafe')
  ok('a cafe signs up and its dashboard is the store dashboard', !!cafeId && kindRow?.dashboard === '/store', su.err || kindRow?.dashboard)

  // the rest of the menu through the same calls the form makes, with a real photo
  const photo = `${cafeId}/menu-${stamp}.png`
  const up = await owner.c.storage.from('listings').upload(photo, PNG, { upsert: true, contentType: 'image/png' })
  const latte = await call(owner.c, 'sharm_menu_save', { p_provider: cafeId, p_id: null, p_data: { section: 'قهوة', name: 'لاتيه', name_en: 'Latte', description: 'حجم وسط', price: 70, photo } })
  const cake = await call(owner.c, 'sharm_menu_save', { p_provider: cafeId, p_id: null, p_data: { section: 'حلويات', name: 'تشيز كيك', name_en: 'Cheesecake', price: 95 } })
  const off = await call(owner.c, 'sharm_menu_save', { p_provider: cafeId, p_id: null, p_data: { section: 'حلويات', name: 'براوني', price: 80, available: false } })
  ok('the owner saves items with section, English name, description, price and photo', !up.error && !!latte.data && !!cake.data && !!off.data, up.error?.message || latte.err || cake.err || off.err || '')
  const noPrice = await call(owner.c, 'sharm_menu_save', { p_provider: cafeId, p_id: null, p_data: { name: 'من غير سعر' } })
  const stranger = await account('other')
  const foreign = await call(stranger.c, 'sharm_menu_save', { p_provider: cafeId, p_id: null, p_data: { name: 'دخيل', price: 1 } })
  const anon = await call(guest, 'sharm_menu_save', { p_provider: cafeId, p_id: null, p_data: { name: 'دخيل', price: 1 } })
  const foreignPhoto = await call(owner.c, 'sharm_menu_save', { p_provider: cafeId, p_id: null, p_data: { name: 'صورة حد تاني', price: 5, photo: '00000000-0000-0000-0000-000000000000/x.png' } })
  ok('an item without a price is refused; nobody else can write into this menu; a photo from another folder is refused', !!noPrice.err && !!foreign.err && !!anon.err && !!foreignPhoto.err, `${noPrice.err} / ${foreign.err} / ${anon.err} / ${foreignPhoto.err}`)
  await call(owner.c, 'sharm_store_set_delivery', { p_provider: cafeId, p_mode: 'store', p_fee: 15 })
  await call(owner.c, 'sharm_store_set_available', { p_provider: cafeId, p_on: true })

  browser = await chromium.launch({ channel: 'chrome' })
  // ── the owner's dashboard ──
  const octx = await browser.newContext({ ...phone, geolocation: { latitude: 27.9115, longitude: 34.3312 }, permissions: ['geolocation'] }); await mute(octx)
  await octx.addInitScript(([s]) => { try { localStorage.setItem('sharm-admin-auth', s) } catch {} }, [JSON.stringify(owner.session)])
  const dash = await octx.newPage()
  dash.on('pageerror', (e) => errors.push('owner: ' + e.message))
  await dash.goto(BASE + '/store', { waitUntil: 'networkidle' })
  await dash.getByRole('button', { name: 'المنيو', exact: true }).click({ timeout: 25000 })
  ok('the dashboard shows the menu editor with the saved items, not the supermarket catalog', await seen(dash, '[data-menu-editor]') && await seen(dash, '[data-menu-item]') && await dash.locator('[data-menu-item]').count() === 3 && await dash.getByText('الأصناف جاهزة').count() === 0, (await dash.locator('[data-menu-item]').count()) + ' items')
  await dash.getByRole('button', { name: 'ضيف صنف من عندك' }).click()
  await dash.locator('label', { hasText: 'القسم' }).locator('input').fill('قهوة')
  await dash.locator('label', { hasText: 'اسم الصنف' }).locator('input').fill('كابتشينو')
  await dash.locator('label', { hasText: 'الاسم بالإنجليزي' }).locator('input').fill('Cappuccino')
  await dash.locator('label', { hasText: 'السعر بالجنيه' }).locator('input').fill('65')
  await dash.getByRole('button', { name: 'احفظ الصنف' }).click()
  ok('the owner adds an item from the form and it appears in its section', await seen(dash, '[data-menu-item]:has-text("كابتشينو")', 15000) && await dash.locator('[data-menu-item]').count() === 4)
  // ── the ready-made cafe list: write a price and the item is on the menu, translated ──
  await dash.getByRole('button', { name: 'أصناف جاهزة', exact: true }).click()
  await dash.waitForSelector('[data-ready-item]', { timeout: 20000 })
  const readyCount = await dash.locator('[data-ready-item]').count()
  const readyText = await dash.locator('[data-menu-editor]').innerText()
  ok('the ready-made list offers the usual cafe items in sections', readyCount >= 55 && ['قهوة', 'مشروبات ساخنة', 'مشروبات باردة', 'عصائر فريش', 'حلويات'].every((x) => readyText.includes(x)) && readyText.includes('إسبريسو') && readyText.includes('Espresso'), readyCount + ' items')
  const esp = dash.locator('[data-ready-item]', { hasText: 'دبل إسبريسو' }).locator('input[inputmode="decimal"]')
  await esp.fill('60'); await esp.blur()
  const mint = dash.locator('[data-ready-item]', { hasText: 'شاي بالنعناع' }).locator('input[inputmode="decimal"]')
  await mint.fill('35'); await mint.blur()
  await dash.waitForTimeout(2500)
  const pubMenu = (await call(guest, 'sharm_store_menu', { p_provider: cafeId })).data
  const coffee = pubMenu?.categories?.find((c) => c.name?.ru === 'Кофе'), hot = pubMenu?.categories?.find((c) => c.name?.en === 'Hot drinks')
  ok('writing a price puts the item on the menu, with section and name in the tourist languages', coffee?.products?.some((x) => x.name?.ru === 'Двойной эспрессо' && Number(x.price) === 60) && hot?.products?.some((x) => x.name?.de === 'Tee mit Minze' && Number(x.price) === 35), JSON.stringify(pubMenu?.categories?.map((c) => c.name?.en || c.name?.ar)))
  ok('the cafe own items in the same section sit under the translated section name', coffee?.products?.some((x) => x.name?.ar === 'لاتيه') && coffee?.products?.some((x) => x.name?.ar === 'كابتشينو'))
  await dash.getByRole('button', { name: /^المنيو بتاعي/ }).click()
  await dash.locator('[data-menu-item]', { hasText: 'دبل إسبريسو' }).getByRole('button', { name: 'عدّل' }).click()
  await dash.locator('label', { hasText: 'الوصف' }).locator('input').fill('شوت دبل')
  await dash.locator('label', { hasText: 'السعر بالجنيه' }).locator('input').fill('65')
  await dash.getByRole('button', { name: 'احفظ الصنف' }).click()
  await dash.waitForTimeout(2500)
  const after = (await call(guest, 'sharm_store_menu', { p_provider: cafeId })).data?.categories?.flatMap((c) => c.products).find((x) => x.name?.ar === 'دبل إسبريسو')
  ok('a ready-made item can be edited (price, description) and keeps its translations', Number(after?.price) === 65 && after?.desc?.ar === 'شوت دبل' && after?.name?.ja === 'ダブルエスプレッソ', JSON.stringify(after))
  await dash.getByRole('button', { name: 'أصناف جاهزة', exact: true }).click()
  const mint2 = dash.locator('[data-ready-item]', { hasText: 'شاي بالنعناع' }).locator('input[inputmode="decimal"]')
  await mint2.fill(''); await mint2.blur()
  await dash.waitForTimeout(2500)
  const gone = (await call(guest, 'sharm_store_menu', { p_provider: cafeId })).data?.categories?.flatMap((c) => c.products).some((x) => x.name?.ar === 'شاي بالنعناع')
  ok('clearing the price takes the item off the menu', gone === false)
  // ── restaurant lists: pick a cuisine, price an item, the tourist reads it in his language ──
  const chips = await dash.locator('[data-ready-group]').allInnerTexts()
  ok('a cafe opens on the cafe list and can switch to fast food, Egyptian, grills, seafood and starters', await dash.locator('[data-ready-group="cafe"][aria-pressed="true"]').count() === 1 && ['فاست فود', 'أكل شرقي', 'مشويات', 'أسماك', 'مقبلات وسلطات'].every((x) => chips.some((c) => c.includes(x))), chips.join(' | '))
  await dash.locator('[data-ready-group="seafood"]').click()
  const seaText = await dash.locator('[data-menu-editor]').innerText()
  const shrimp = dash.locator('[data-ready-item]', { hasText: 'جمبري مشوي' }).locator('input[inputmode="decimal"]')
  await shrimp.fill('450'); await shrimp.blur()
  await dash.waitForTimeout(2500)
  const sea = (await call(guest, 'sharm_store_menu', { p_provider: cafeId })).data?.categories
  const seaCat = sea?.find((c) => c.name?.ru === 'Креветки и кальмары')
  ok('the seafood list shows fish and shrimp only, and a priced item reaches the menu translated, before the drinks', seaText.includes('بوري مشوي') && !seaText.includes('إسبريسو') && seaCat?.products?.some((x) => x.name?.de === 'Gegrillte Garnelen' && Number(x.price) === 450) && sea.indexOf(seaCat) < sea.findIndex((c) => c.name?.en === 'Coffee'), JSON.stringify(sea?.map((c) => c.name?.en || c.name?.ar)))
  await dash.locator('input[type="search"]').fill('كشري')
  await dash.waitForTimeout(400)
  ok('search finds an item in any cuisine', await dash.locator('[data-ready-item]').count() === 3)
  await dash.locator('input[type="search"]').fill('')
  await dash.locator('[data-ready-group="seafood"]').click()
  const shrimp2 = dash.locator('[data-ready-item]', { hasText: 'جمبري مشوي' }).locator('input[inputmode="decimal"]')
  await shrimp2.fill(''); await shrimp2.blur()
  await dash.waitForTimeout(2500)
  await dash.getByRole('button', { name: /^المنيو بتاعي/ }).click()
  ok('the dashboard links to table bookings', await dash.getByRole('link', { name: 'حجز الترابيزات والعروض' }).count() === 1)

  // ── the customer ──
  const ctx = await browser.newContext({ ...phone, geolocation: { latitude: 27.9205, longitude: 34.3401 }, permissions: ['geolocation'] }); await mute(ctx)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => errors.push('customer: ' + e.message))
  await page.goto(BASE + '/food', { waitUntil: 'networkidle' })
  ok('the food page lists the cafe, and still offers table booking', await page.locator('main > button', { hasText: 'كافيه تجربة' }).count() === 1 && await page.locator('a[href="/food/tables"]').count() === 1)
  await page.locator('main > button', { hasText: 'كافيه تجربة' }).first().click()
  await page.waitForSelector('main section', { timeout: 20000 })
  const menuText = await page.locator('main').innerText()
  ok('the menu shows its sections, prices and description, and hides the paused item', menuText.includes('قهوة') && menuText.includes('حلويات') && menuText.includes('لاتيه') && menuText.includes('حجم وسط') && menuText.includes('كابتشينو') && menuText.includes('تشيز كيك') && !menuText.includes('براوني') && /70/.test(menuText), '')
  ok('the item photo is shown', await page.locator(`main section img[src*="${photo}"]`).count() === 1)
  await page.locator('main section > div > div', { hasText: 'لاتيه' }).locator('button').first().click()
  await page.locator('main section > div > div', { hasText: 'لاتيه' }).locator('button[aria-label="+"]').click()
  await page.locator('main section > div > div', { hasText: 'تشيز كيك' }).locator('button').first().click()
  await page.locator('button.fixed').click()
  await page.locator('input[autocomplete="name"]').fill('Иван Тест')
  await page.locator('input[autocomplete="tel"]').fill('+79005550005')
  await page.locator('input[aria-label="الفندق أو العنوان"]').fill('Test Hotel')
  await page.locator('main > button.mt-auto').click()
  const placed = await seen(page, '[data-order] ul li')
  const oid = placed ? await page.locator('[data-order]').getAttribute('data-order') : null
  const total = placed ? await page.locator('[data-order] [data-total]').innerText() : ''
  ok('the customer orders 2 latte + 1 cheesecake + delivery = 250, and sees the order card', placed && total.includes('250') && await page.locator('[data-order] ul li').count() === 2, total)
  const row = (await call(owner.c, 'sharm_store_orders', { p_provider: cafeId })).data?.[0]
  ok('the cafe receives the order with its items and the 15% commission on 235', row?.id === oid && row?.items?.length === 2 && Number(row?.items_total) === 235 && Number(row?.commission) === 35.25, `${row?.items_total} / ${row?.commission}`)
  await dash.reload({ waitUntil: 'networkidle' })
  ok('the order shows on the cafe dashboard with an accept button', await seen(dash, 'text=Иван Тест') && await dash.getByRole('button', { name: 'اقبل', exact: true }).count() === 1)
  await dash.getByRole('button', { name: 'اقبل', exact: true }).click()
  ok('the cafe accepts and the customer sees it without refreshing', await seen(page, '[data-order] [data-status="accepted"]'))

  // ── address, customer location and tracking of the cafe's own delivery ──
  const noAddr = await call(guest, 'sharm_place_order', { p_provider: cafeId, p_items: [{ id: cake.data, qty: 1 }], p_name: 'Иван Тест', p_phone: '+79005550005', p_hotel: ' ', p_room: '', p_notes: null, p_lang: 'ru' })
  ok('an order with no address and no location is refused', /address_required/.test(noAddr.err || ''), noAddr.err || 'accepted!')
  const got = (await call(guest, 'sharm_order', { p_id: oid })).data
  ok('the order carries the address and the customer location taken at checkout', got?.delivery?.hotel === 'Test Hotel' && Math.abs(Number(got?.delivery?.lat) - 27.9205) < 0.001, JSON.stringify(got?.delivery))
  const card = dash.locator('main > div', { hasText: 'Иван Тест' }).first()
  ok('the cafe sees the address, the distance to the customer, a route link and a map', await seen(dash, '[data-customer-at]') && (await card.innerText()).includes('Test Hotel') && /على بعد 1\.\d كم/.test(await card.innerText()) && await card.locator('a[href*="destination=27.9205"]').count() === 1 && await seen(dash, '[data-track]'), (await card.innerText()).slice(0, 160))
  ok('before the order leaves, the customer sees the cafe and his own place on a map', await seen(page, '[data-order] [data-track="route"]'))
  await card.getByRole('button', { name: 'خرج للتوصيل', exact: true }).click()
  ok('once the order is out, the dashboard phone shares its position', await seen(dash, '[data-courier="on"]', 20000))
  await dash.waitForTimeout(2500)
  const out = (await call(guest, 'sharm_order', { p_id: oid })).data
  ok('the customer order now carries the live position of the delivery', out?.status === 'on_the_way' && Math.abs(Number(out?.courier?.lat) - 27.9115) < 0.001, JSON.stringify(out?.courier))
  ok('the customer sees the delivery moving on the map with distance and time, without refreshing', await seen(page, '[data-order] [data-track="live"]', 30000) && /كم/.test(await page.locator('[data-order] [data-track="live"]').innerText().catch(() => '')), await page.locator('[data-order] [data-track]').innerText().catch(() => ''))
  const pingOther = await call(stranger.c, 'sharm_store_ping', { p_provider: cafeId, p_lat: 1, p_lng: 1 })
  await call(owner.c, 'sharm_store_set_order_status', { p_order: oid, p_status: 'delivered' })
  const fin = (await call(guest, 'sharm_order', { p_id: oid })).data
  ok('nobody else can move the marker, and the position is hidden again after delivery', !!pingOther.err && fin?.status === 'delivered' && !fin?.courier, pingOther.err + ' / ' + JSON.stringify(fin?.courier))

  // ── vouchers: the cafe offers one, the customer asks for it, the cafe activates it, the customer pays with it in the app ──
  await dash.getByRole('button', { name: 'الفوتشرات', exact: true }).click()
  await dash.waitForSelector('[data-voucher-desk]', { timeout: 20000 })
  await dash.getByRole('button', { name: 'ضيف فوتشر' }).click()
  await dash.locator('label', { hasText: 'الزبون يدفع' }).locator('input').fill('200')
  await dash.locator('label', { hasText: 'ياخد رصيد' }).locator('input').fill('220')
  await dash.getByRole('button', { name: 'احفظ الفوتشر' }).click()
  ok('the cafe sets up a voucher: pay 200, get 220', await seen(dash, '[data-voucher-plan-row]', 15000) && (await dash.locator('[data-voucher-plan-row]').innerText()).includes('220'))

  await page.goto(BASE + '/food', { waitUntil: 'networkidle' })
  await page.locator('main > button', { hasText: 'كافيه تجربة' }).first().click()
  ok('the customer sees the voucher offer on the cafe page', await seen(page, '[data-voucher-plan]') && (await page.locator('[data-voucher-plan]').innerText()).includes('200') && (await page.locator('[data-voucher-plan]').innerText()).includes('220'))
  await page.locator('[data-voucher-plan] button').click()
  await page.locator('[data-voucher-form] button').first().click()
  const gotCode = await seen(page, '[data-voucher="pending"] [data-voucher-code]', 15000)
  const vcode = gotCode ? (await page.locator('[data-voucher-code]').first().innerText()).trim() : ''
  ok('asking for it gives a code and tells him to pay the cafe', gotCode && /^[A-Z0-9]{8}$/.test(vcode) && (await page.locator('[data-voucher="pending"]').innerText()).includes('كافيه تجربة'), vcode)
  const early = await call(guest, 'sharm_place_order', { p_provider: cafeId, p_items: [{ id: cake.data, qty: 1 }], p_name: 'Иван Тест', p_phone: '+79005550005', p_hotel: 'Test Hotel', p_room: '', p_notes: null, p_lang: 'ru', p_voucher: vcode })
  const thief = await call(stranger.c, 'sharm_voucher_set', { p_provider: cafeId, p_code: vcode, p_action: 'activate' })
  ok('a voucher that is not paid yet cannot pay for an order, and only the cafe can activate it', (early.err || '').includes('voucher_not_valid') && !!thief.err, `${early.err} / ${thief.err}`)

  await dash.reload({ waitUntil: 'networkidle' })
  await dash.getByRole('button', { name: 'الفوتشرات', exact: true }).click()
  ok('the request shows on the cafe dashboard with the code, the name and the price', await seen(dash, '[data-voucher-pending]', 15000) && (await dash.locator('[data-voucher-pending]').innerText()).includes(vcode))
  await dash.locator('[data-voucher-pending] button').first().click()
  ok('the cafe confirms the money and activates it', await seen(dash, '[data-voucher-row="active"]', 15000))
  ok('the customer sees the voucher active with 220 without refreshing', await seen(page, '[data-voucher="active"]', 25000) && (await page.locator('[data-voucher="active"] [data-voucher-balance]').innerText()).includes('220'))

  await page.locator('main section > div > div', { hasText: 'تشيز كيك' }).locator('button').first().click()
  await page.locator('button.fixed').click()
  const payRow = await seen(page, '[data-voucher-pay]', 10000)
  const dueShown = payRow ? await page.locator('[data-cash-due]').innerText() : ''
  ok('checkout offers to pay with the voucher: 95 + 15 delivery, nothing left in cash', payRow && /^0\b/.test(dueShown.trim()), dueShown)
  await page.locator('input[aria-label="الفندق أو العنوان"]').fill('Test Hotel')
  await page.locator('main > button.mt-auto').click()
  const placed2 = await seen(page, '[data-order] [data-cash-due]')
  ok('the order card shows it was paid with the voucher', placed2 && (await page.locator('[data-order]').innerText()).includes('مدفوع من الفوتشر') && /^0\b/.test((await page.locator('[data-order] [data-cash-due]').innerText()).trim()))
  const left = (await call(guest, 'sharm_my_vouchers', { p_codes: [vcode] })).data?.[0]
  ok('the voucher balance went down to 110', Number(left?.balance) === 110 && left?.status === 'active', JSON.stringify(left?.balance))
  await dash.getByRole('button', { name: /^الطلبات/ }).click()
  await dash.reload({ waitUntil: 'networkidle' })
  ok('the cafe sees that order as paid by voucher, with no cash to collect', await seen(dash, '[data-store-cash]', 15000) && /^0\b/.test((await dash.locator('[data-store-cash]').first().innerText()).trim()) && (await dash.locator('main').innerText()).includes('مدفوع من فوتشر الزبون'))
  const oid2 = await page.locator('[data-order]').getAttribute('data-order')
  await call(owner.c, 'sharm_store_set_order_status', { p_order: oid2, p_status: 'rejected' })
  const back = (await call(guest, 'sharm_my_vouchers', { p_codes: [vcode] })).data?.[0]
  ok('if the cafe rejects the order, the money goes back to the voucher', Number(back?.balance) === 220, JSON.stringify(back?.balance))
  await page.goto(BASE + '/orders', { waitUntil: 'networkidle' })
  ok('"My orders" lists the voucher with its balance', await seen(page, '[data-voucher="active"]') && (await page.locator('[data-voucher="active"] [data-voucher-balance]').innerText()).includes('220'))

  // ── a menu item that was ordered is hidden, not destroyed; an unused one is removed ──
  await call(owner.c, 'sharm_menu_delete', { p_provider: cafeId, p_id: latte.data })
  await call(owner.c, 'sharm_menu_delete', { p_provider: cafeId, p_id: off.data })
  const mine = (await call(owner.c, 'sharm_menu_mine', { p_provider: cafeId })).data || []
  const pub = (await call(guest, 'sharm_store_menu', { p_provider: cafeId })).data
  const still = (await call(guest, 'sharm_order', { p_id: oid })).data
  ok('deleting keeps past orders intact and takes the item off the menu', mine.length === 4 && mine.find((m) => m.id === latte.data)?.available === false && !JSON.stringify(pub).includes('لاتيه') && still?.items?.length === 2, `${mine.length} left`)
  ok('no script errors on any page', errors.length === 0, errors.join(' | ').slice(0, 300))
} catch (e) {
  ok('script ran to the end', false, e.message.slice(0, 300))
} finally {
  await browser?.close().catch(() => {})
  if (cafeId) { const { data } = await admin.storage.from('listings').list(cafeId); if (data?.length) await admin.storage.from('listings').remove(data.map((f) => `${cafeId}/${f.name}`)) }
  for (const u of users) await admin.auth.admin.deleteUser(u)
}
for (const [s, n, d] of results) console.log(`${s}  ${n}${d ? '  [' + d + ']' : ''}`)
console.log(`\n${results.filter((r) => r[0] === 'PASS').length} passed, ${results.filter((r) => r[0] === 'FAIL').length} failed`)
