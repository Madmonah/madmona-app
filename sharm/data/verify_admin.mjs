// Live check of the admin watch (traffic, activity, notifications) and of the link picture.
// Needs the temporary admin e2e-admin@madmona-test.invalid to be in settings.admin_emails while it runs
// (verify_admin_on.sql before, verify_admin_off.sql after). The test account is removed by e2e_orphans.mjs.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire('E:/madmona-app/')
const { createClient } = require('@supabase/supabase-js')
const { chromium } = require('playwright')
const env = Object.fromEntries(readFileSync('E:/madmona-app/.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]))
const BASE = 'https://www.madmonacairo.com'
const mk = (key) => createClient(env.NEXT_PUBLIC_SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } })
const admin = mk(env.SUPABASE_SERVICE_ROLE_KEY), guest = mk(env.NEXT_PUBLIC_SUPABASE_ANON_KEY), me = mk(env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
let pass = 0, fail = 0
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')) }
const email = 'e2e-admin@madmona-test.invalid', pw = 'E2e!' + Date.now() + 'x'
let uid = null, browser = null
try {
  const made = await admin.auth.admin.createUser({ email, password: pw, email_confirm: true })
  uid = made.data?.user?.id
  const signed = await me.auth.signInWithPassword({ email, password: pw })
  if (signed.error) throw new Error(signed.error.message)

  // traffic: a visit from Facebook is counted, and only the admin can read the numbers
  await guest.rpc('sharm_hit', { p_path: '/guide', p_device: 'e2e-test-device-0001', p_lang: 'en', p_source: 'facebook.com' })
  await guest.rpc('sharm_hit', { p_path: '/', p_device: 'e2e-test-device-0001', p_lang: 'en', p_source: 'facebook.com' })
  const t = (await me.rpc('sharm_admin_traffic')).data
  ok('a visit is counted: visitors today, who is on the site now, page and source', t?.today?.visitors >= 1 && t?.online >= 1 && t.pages.some((p) => p.path === '/guide') && t.sources.some((s) => s.source === 'facebook.com') && t.days.length === 14, `today ${t?.today?.visitors} visitors, ${t?.today?.views} views, online ${t?.online}`)
  const peek = await guest.rpc('sharm_admin_traffic'), peek2 = await guest.rpc('sharm_admin_activity', { p_limit: 5 }), peek3 = await guest.rpc('sharm_push_claim_admin')
  ok('visitors cannot read traffic, the activity feed or the admin phones', !!peek.error && !!peek2.error && !!peek3.error)
  const act = (await me.rpc('sharm_admin_activity', { p_limit: 40 })).data
  ok('the activity feed answers the admin', Array.isArray(act), `${act?.length} events so far`)

  const r = await fetch(BASE + '/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'admin' }) })
  const j = await r.json().catch(() => ({}))
  ok('the notification endpoint accepts the admin flush', r.status === 200 && typeof j.admin === 'number', JSON.stringify(j))

  // the panel itself
  browser = await chromium.launch({ channel: 'chrome' })
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ar-EG', permissions: ['notifications'] })
  await ctx.addInitScript(([s]) => { try { localStorage.setItem('sharm-admin-auth', s) } catch {} }, [JSON.stringify(signed.data.session)])
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(BASE + '/admin', { waitUntil: 'networkidle' })
  await page.waitForSelector('[data-admin-traffic]', { timeout: 25000 })
  await page.waitForTimeout(2500)
  const tx = await page.locator('[data-admin-traffic]').innerText()
  ok('admin panel shows the traffic card with live numbers, top pages and sources', tx.includes('موجودين دلوقتي') && tx.includes('زوار النهارده') && tx.includes('دليل السائح') && tx.includes('facebook.com'))
  ok('admin panel shows the activity feed and the notifications switch', await page.locator('[data-admin-activity]').count() === 1 && await page.locator('[data-admin-push]').count() === 1, await page.locator('[data-admin-push]').getAttribute('data-admin-push'))
  // a headless browser has no push service, so the phone registration is checked through the same call the button makes
  const sub = await me.rpc('sharm_admin_push_subscribe', { p_endpoint: 'https://push.example.invalid/e2e-admin', p_p256dh: 'k', p_auth: 'a' })
  const subGuest = await guest.rpc('sharm_admin_push_subscribe', { p_endpoint: 'https://push.example.invalid/e2e-guest', p_p256dh: 'k', p_auth: 'a' })
  ok('the admin phone can be registered for notifications, and nobody else can register one', !sub.error && !!subGuest.error, sub.error?.message || '')
  await page.screenshot({ path: 'E:/madmona-app/sharm/data/_shots/admin-watch.png', fullPage: false })
  ok('no script errors', errors.length === 0, errors.join(' | ').slice(0, 200))

  // link picture
  const home = await (await fetch(BASE + '/')).text()
  const img = await fetch(BASE + '/og-madmona-2.png')
  ok('the link picture is the new one with both marks, at a full address', /property="og:image" content="https:\/\/www\.madmonacairo\.com\/og-madmona-2\.png"/.test(home) && img.status === 200 && Number(img.headers.get('content-length')) > 50000 && /property="og:image:width" content="1200"/.test(home), 'status ' + img.status)
} catch (e) { ok('script ran to the end', false, e.message.slice(0, 250)) }
await browser?.close().catch(() => {})
if (uid) await admin.auth.admin.deleteUser(uid)
console.log(`\n${pass} passed, ${fail} failed`)
