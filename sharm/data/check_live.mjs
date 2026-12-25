// Checks the live site after a deploy: that the admin, store and driver bundles carry the commission screens,
// and that the admin functions refuse a visitor who is not signed in as admin.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire('E:/madmona-app/')
const BASE = 'https://madmonacairo.com'
const bad = (s) => /[\u2500-\u257F]/.test(s)

async function bundle(path) {
  const html = await (await fetch(BASE + path, { cache: 'no-store' })).text()
  // Vercel adds ?dpl=... after .js, and chunk names also appear inside the inline flight data
  const srcs = [...new Set([...html.matchAll(/\/_next\/static\/chunks\/[A-Za-z0-9_\-./%[\]()]+\.js(?:\?[A-Za-z0-9_=&-]+)?/g)].map((m) => m[0]))]
  let js = ''
  for (const s of srcs) js += await (await fetch(BASE + s)).text()
  return { html, js }
}
const admin = await bundle('/admin'), store = await bundle('/store'), driver = await bundle('/driver')
console.log('admin', { loaded: admin.html.includes('لوحة أدمن مضمونة'), ratesScreen: admin.js.includes('نسبة مضمونة لكل خدمة'), ledgerScreen: admin.js.includes('العمولات المستحقة'), settingsScreen: admin.js.includes('إعدادات التشغيل'), corrupted: bad(admin.html) })
console.log('store', { loaded: store.html.includes('واجهة المحل'), commissionLine: store.js.includes('نسبة مضمونة المستحقة عليك') })
console.log('driver', { loaded: driver.html.includes('واجهة السواق'), commissionLine: driver.js.includes('نسبة مضمونة المستحقة عليك') })
console.log('calls wired in the live bundles', {
  adminRates: admin.js.includes('sharm_admin_set_commission'), adminSettings: admin.js.includes('sharm_admin_set_setting'),
  adminLedger: admin.js.includes('sharm_admin_commissions'), adminMarkPaid: admin.js.includes('sharm_admin_mark_commission_paid'),
  storeDue: store.js.includes('sharm_my_commission'), driverDue: driver.js.includes('sharm_my_commission'),
})

const env = Object.fromEntries(readFileSync('E:/madmona-app/.env.local', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf('=')), l.slice(l.indexOf('=') + 1).trim().replace(/^["']|["']$/g, '')]))
const { createClient } = require('@supabase/supabase-js')
const sb = createClient(env.NEXT_PUBLIC_SUPABASE_URL, env.NEXT_PUBLIC_SUPABASE_ANON_KEY)
const tryIt = async (fn, args) => { const { error } = await sb.rpc(fn, args); return error ? error.message : 'NOT BLOCKED' }
console.log('visitor (not admin)', {
  readConfig: await tryIt('sharm_admin_config'),
  setRate: await tryIt('sharm_admin_set_commission', { p_service: 'mart', p_percent: 99, p_fixed: 0 }),
  setSetting: await tryIt('sharm_admin_set_setting', { p_key: 'docs_after_orders', p_value: '0' }),
  readLedger: await tryIt('sharm_admin_commissions'),
  markPaid: await tryIt('sharm_admin_mark_commission_paid', { p_provider: '00000000-0000-0000-0000-000000000000', p_currency: 'EGP', p_ref: 'x' }),
})
