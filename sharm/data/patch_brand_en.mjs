// One-off patch (kept for the record): the name is written "Madmona" in Latin letters wherever a visitor or a
// search engine reads it (page titles, site name, app name, share image, notifications), with مضمونة beside it.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const ROOT = 'E:/madmona-app/'
let ok = true
const edit = (file, pairs) => {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) { if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, '->', a.slice(0, 70)) } else s = s.split(a).join(b) }
  writeFileSync(ROOT + file, s)
}
edit('src/app/layout.tsx', [
  ["const TITLE = 'مضمونة شرم الشيخ — مشاوير، غرف فندقية، رحلات وخريطة المدينة'", "const TITLE = 'Madmona مضمونة | شرم الشيخ Sharm El Sheikh: مشاوير، غرف فندقية، رحلات وخريطة المدينة'"],
  ["const DESC = 'كل اللي تحتاجه", "const DESC = 'Madmona (مضمونة): كل اللي تحتاجه"],
  ["template: '%s | مضمونة شرم الشيخ'", "template: '%s | Madmona مضمونة'"],
  ["applicationName: 'مضمونة'", "applicationName: 'Madmona'"],
  ["keywords: ['شرم الشيخ', 'مضمونة',", "keywords: ['Madmona', 'Madmona Sharm El Sheikh', 'Madmona app', 'شرم الشيخ', 'مضمونة',"],
  ["siteName: 'مضمونة شرم الشيخ'", "siteName: 'Madmona'"],
  ["alt: 'مضمونة شرم الشيخ'", "alt: 'Madmona Sharm El Sheikh'"],
  ["/og-sharm.png", "/og-madmona.png"], // a new address, so chat apps do not keep showing the old picture
  ["appleWebApp: { capable: true, title: 'مضمونة'", "appleWebApp: { capable: true, title: 'Madmona'"],
  ["name: 'مضمونة شرم الشيخ', alternateName: ['Madmona Sharm El Sheikh', 'Madmona']", "name: 'Madmona', alternateName: ['مضمونة', 'Madmona Sharm El Sheikh', 'مضمونة شرم الشيخ']"],
  ["name: 'مضمونة', alternateName: 'Madmona'", "name: 'Madmona', alternateName: 'مضمونة'"],
])
edit('src/app/place/[id]/page.tsx', [
  ['aria-label="مضمونة شرم الشيخ"><img src="/madmona-logo.png" alt="مضمونة"', 'aria-label="Madmona"><img src="/madmona-logo.png" alt="Madmona"'],
  ['leading-5">مضمونة شرم الشيخ<span', 'leading-5">Madmona · مضمونة شرم الشيخ<span'],
])
edit('src/app/not-found.tsx', [["مضمونة · شرم الشيخ", "Madmona · شرم الشيخ"]])
edit('src/app/page.tsx', [["مضمونة · شرم الشيخ", "Madmona · شرم الشيخ"]])
edit('public/sw.js', [["d.title || 'مضمونة'", "d.title || 'Madmona'"]])
for (const f of ['install', 'join']) edit(`src/app/${f}/page.tsx`, [["مضمونة شرم الشيخ", "Madmona مضمونة شرم الشيخ"]])

// share image: the Latin name is the big one
const require = createRequire(ROOT)
const { chromium } = require('playwright')
const logo = 'data:image/png;base64,' + readFileSync(ROOT + 'public/madmona-logo.png').toString('base64')
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@500;700&family=IBM+Plex+Sans:wght@500;700&display=swap" rel="stylesheet">
<style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#2B4521;color:#fff;font-family:'IBM Plex Sans','IBM Plex Sans Arabic',sans-serif;position:relative;overflow:hidden}
.c1{position:absolute;right:-140px;top:-160px;width:520px;height:520px;border-radius:50%;background:#FA8125;opacity:.9}
.c2{position:absolute;right:150px;bottom:-260px;width:520px;height:520px;border-radius:50%;background:#3C5E2E}
.w{position:absolute;inset:0;padding:60px 72px;display:flex;flex-direction:column;justify-content:space-between}
.top{display:flex;align-items:center;gap:24px}.top img{width:112px;height:112px;border-radius:28px;background:#fff}
.b{font-size:92px;font-weight:700;line-height:1;letter-spacing:-1px}.s{display:inline-block;background:#FA8125;color:#16201A;font-size:26px;font-weight:700;border-radius:999px;padding:4px 22px;margin-top:12px}
h1{font-size:58px;font-weight:700;line-height:1.2;max-width:980px}
.l{font-size:30px;font-weight:500;color:#DCE6D6;line-height:1.5;margin-top:10px}.a{font-size:30px;font-weight:500;direction:rtl;text-align:left;margin-top:6px;font-family:'IBM Plex Sans Arabic',sans-serif}</style></head>
<body><div class="c1"></div><div class="c2"></div><div class="w">
<div class="top"><img src="${logo}"><div><div class="b">Madmona</div><div class="s">Sharm El Sheikh · مضمونة شرم الشيخ</div></div></div>
<div><h1>Everything you need in Sharm, in one app</h1>
<div class="l">Rides · Hotel rooms · Car rental · Trips · Supermarket · Pharmacy · City map</div>
<div class="a">مشاوير · غرف فندقية · إيجار عربيات · رحلات · خريطة المدينة</div></div></div></body></html>`
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await page.setContent(html, { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: ROOT + 'public/og-madmona.png' })
edit('sharm/data/verify_seo.mjs', [['og-sharm', 'og-madmona'], ["ok('home has structured data',", "ok('the name is written Madmona in the title, site name and app name', /<title>Madmona /.test(home) && /property=\"og:site_name\" content=\"Madmona\"/.test(home) && /name=\"application-name\" content=\"Madmona\"/.test(home))\nconst mf = await (await get(S + '/manifest.webmanifest')).json()\nok('the installed app is called Madmona', mf.short_name === 'Madmona' && mf.name.startsWith('Madmona'), mf.name)\nok('home has structured data',"]])
await browser.close()
console.log('all ok:', ok)
