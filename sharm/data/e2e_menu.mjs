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
  const octx = await browser.newContext(phone); await mute(octx)
  await octx.addInitScript(([s]) => { try { localStorage.setItem('sharm-admin-auth', s) } catch {} }, [JSON.stringify(owner.session)])
  const dash = await octx.newPage()
  dash.on('pageerror', (e) => errors.push('owner: ' + e.message))
  await dash.goto(BASE + '/store', { waitUntil: 'networkidle' })
  await dash.getByRole('button', { name: 'المنيو', exact: true }).click({ timeout: 25000 })
  ok('the dashboard shows the menu editor with the saved items, not the supermarket catalog', await seen(dash, '[data-menu-editor]') && await seen(dash, '[data-menu-item]') && await dash.locator('[data-menu-item]').count() === 3 && await dash.getByText('الأصناف جاهزة').count() === 0, (await dash.locator('[data-menu-item]').count()) + ' items')
  await dash.getByRole('button', { name: 'ضيف صنف للمنيو' }).click()
  await dash.locator('label', { hasText: 'القسم' }).locator('input').fill('قهوة')
  await dash.locator('label', { hasText: 'اسم الصنف' }).locator('input').fill('كابتشينو')
  await dash.locator('label', { hasText: 'الاسم بالإنجليزي' }).locator('input').fill('Cappuccino')
  await dash.locator('label', { hasText: 'السعر بالجنيه' }).locator('input').fill('65')
  await dash.getByRole('button', { name: 'احفظ الصنف' }).click()
  ok('the owner adds an item from the form and it appears in its section', await seen(dash, '[data-menu-item]:has-text("كابتشينو")', 15000) && await dash.locator('[data-menu-item]').count() === 4)
  ok('the dashboard links to table bookings', await dash.getByRole('link', { name: 'حجز الترابيزات والعروض' }).count() === 1)

  // ── the customer ──
  const ctx = await browser.newContext(phone); await mute(ctx)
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

  // ── a menu item that was ordered is hidden, not destroyed; an unused one is removed ──
  await call(owner.c, 'sharm_menu_delete', { p_provider: cafeId, p_id: latte.data })
  await call(owner.c, 'sharm_menu_delete', { p_provider: cafeId, p_id: off.data })
  const mine = (await call(owner.c, 'sharm_menu_mine', { p_provider: cafeId })).data || []
  const pub = (await call(guest, 'sharm_store_menu', { p_provider: cafeId })).data
  const still = (await call(guest, 'sharm_order', { p_id: oid })).data
  ok('deleting keeps past orders intact and takes the item off the menu', mine.length === 3 && mine.find((m) => m.id === latte.data)?.available === false && !JSON.stringify(pub).includes('لاتيه') && still?.items?.length === 2, `${mine.length} left`)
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
