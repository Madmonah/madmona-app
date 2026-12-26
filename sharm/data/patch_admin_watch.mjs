// One-off patch (kept for the record):
//  - admin watch: visit counter on every page, the activity + traffic panel in /admin, admin notifications;
//  - the link picture for Facebook/WhatsApp now carries the Madmona logo and the Sharm El Sheikh mark, large.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const ROOT = 'E:/madmona-app/'
let ok = true
const edit = (file, pairs) => {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) { if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, '->', a.slice(0, 70)) } else s = s.split(a).join(b) }
  writeFileSync(ROOT + file, s)
}
const PING = "fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'admin' }) }).catch(() => {})"
edit('src/app/layout.tsx', [
  ["import './globals.css'\n", "import './globals.css'\nimport Track from '@/components/sharm/Track'\n"],
  ["        {children}\n", "        {children}\n        <Track />\n"],
  ["/og-madmona.png", "/og-madmona-2.png"],
])
edit('src/components/sharm/AdminClient.tsx', [
  ["import ReferralPanel from './ReferralPanel'\n", "import ReferralPanel from './ReferralPanel'\nimport AdminActivity from './AdminActivity'\n"],
  ["    <>\n      <section>\n        <h2 className=\"mb-2 text-sm font-bold text-[#3F4A43]\">نظرة عامة</h2>", "    <>\n      <AdminActivity />\n\n      <section>\n        <h2 className=\"mb-2 text-sm font-bold text-[#3F4A43]\">نظرة عامة</h2>"],
])
edit('public/sw.js', [["tag: d.url || 'madmona'", "tag: d.tag || d.url || 'madmona'"]])
// the admin hears about sign-ups, new referrers and new listings too
edit('src/components/sharm/JoinClient.tsx', [["t('err_phone') : t('err_generic'))\n      return\n    }\n", "t('err_phone') : t('err_generic'))\n      return\n    }\n    " + PING + "\n"]])
edit('src/components/sharm/ShareClient.tsx', [["    const mine = { code: (data as any).code, phone: form.phone }\n", "    const mine = { code: (data as any).code, phone: form.phone }\n    " + PING + "\n"]])
edit('src/components/sharm/HostClient.tsx', [["    if (error) { setMsg(say(error.message)); return }\n    setF(null); setHq(''); setTab('items'); load()", "    if (error) { setMsg(say(error.message)); return }\n    " + PING + "\n    setF(null); setHq(''); setTab('items'); load()"]])
edit('sharm/data/verify_seo.mjs', [['og-madmona', 'og-madmona-2']])
edit('sharm/data/e2e_live_cleanup.sql', [["commit;", "delete from sharm.visits where device like 'e2e-test-%';\ncommit;"]])

// link picture: both marks large on a white panel, the name and what the app does beside them
const require = createRequire(ROOT)
const { chromium } = require('playwright')
const logo = 'data:image/png;base64,' + readFileSync(ROOT + 'public/madmona-logo.png').toString('base64')
const sharm = `<svg width="150" height="150" viewBox="0 0 48 48"><circle cx="24" cy="18" r="10" fill="#FA8125"/><path d="M4 30c5-4 9-4 14 0s9 4 14 0 9-4 12-2v6H4z" fill="#0077B6"/><path d="M4 37c5-4 9-4 14 0s9 4 14 0 9-4 12-2v9H4z" fill="#023E8A"/></svg>`
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@500;700&family=IBM+Plex+Sans:wght@500;700&display=swap" rel="stylesheet">
<style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#2B4521;color:#fff;font-family:'IBM Plex Sans','IBM Plex Sans Arabic',sans-serif;display:flex;overflow:hidden}
.p{width:470px;height:630px;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;border-radius:0 56px 56px 0}
.p img{width:330px;height:330px;object-fit:contain}
.sh{display:flex;align-items:center;gap:18px;border-top:3px solid #E4E7E2;padding-top:22px;margin-top:-18px}
.sh b{display:block;font-size:34px;line-height:1.1;color:#16201A;font-weight:700}.sh span{display:block;font-size:30px;color:#2B4521;font-weight:700;font-family:'IBM Plex Sans Arabic',sans-serif;direction:rtl}
.t{flex:1;padding:70px 60px 60px;display:flex;flex-direction:column;justify-content:space-between}
.b{font-size:104px;font-weight:700;line-height:1;letter-spacing:-2px}.s{display:inline-block;background:#FA8125;color:#16201A;font-size:28px;font-weight:700;border-radius:999px;padding:6px 24px;margin-top:18px}
h1{font-size:46px;font-weight:700;line-height:1.25}.l{font-size:27px;font-weight:500;color:#DCE6D6;line-height:1.5;margin-top:14px}
.a{font-size:28px;font-weight:500;direction:rtl;text-align:left;margin-top:8px;font-family:'IBM Plex Sans Arabic',sans-serif}</style></head>
<body><div class="p"><img src="${logo}"><div class="sh">${sharm}<div><b>SHARM<br>EL SHEIKH</b><span>شرم الشيخ</span></div></div></div>
<div class="t"><div><div class="b">Madmona</div><div class="s">مضمونة · Soft opening</div></div>
<div><h1>Everything you need in Sharm, in one app</h1>
<div class="l">Rides · Hotel rooms · Car rental · Trips · Supermarket · Pharmacy · City map</div>
<div class="a">مشاوير · غرف فندقية · رحلات · خريطة المدينة</div></div></div></body></html>`
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await page.setContent(html, { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: ROOT + 'public/og-madmona-2.png' })
await browser.close()
console.log('all ok:', ok)
