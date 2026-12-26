// Draws the link picture shown by Facebook/WhatsApp (public/og-madmona-2.png, 1200x630):
// the Madmona logo and the Sharm El Sheikh mark, large, on a white panel; the name and what the app does beside them.
// Usage: node sharm/data/og_image.mjs   (change the file name in layout.tsx too if the picture must be re-fetched)
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const ROOT = 'E:/madmona-app/'
const require = createRequire(ROOT)
const { chromium } = require('playwright')
const logo = 'data:image/png;base64,' + readFileSync(ROOT + 'public/madmona-logo.png').toString('base64')
const sharm = `<svg width="132" height="132" viewBox="0 0 48 48"><circle cx="24" cy="18" r="10" fill="#FA8125"/><path d="M4 30c5-4 9-4 14 0s9 4 14 0 9-4 12-2v6H4z" fill="#0077B6"/><path d="M4 37c5-4 9-4 14 0s9 4 14 0 9-4 12-2v9H4z" fill="#023E8A"/></svg>`
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@500;700&family=IBM+Plex+Sans:wght@500;700&display=swap" rel="stylesheet">
<style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#2B4521;color:#fff;font-family:'IBM Plex Sans','IBM Plex Sans Arabic',sans-serif;display:flex;overflow:hidden}
.p{width:470px;height:630px;background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:34px;border-radius:0 56px 56px 0}
/* the logo file has a wide pale margin: show only its middle */
.lg{width:330px;height:270px;overflow:hidden;position:relative}.lg img{position:absolute;left:-125px;top:-150px;width:580px;height:580px}
.sh{display:flex;align-items:center;gap:18px;border-top:3px solid #E4E7E2;padding-top:30px;width:370px;justify-content:center}
.sh b{display:block;font-size:33px;line-height:1.1;color:#16201A;font-weight:700}.sh span{display:block;font-size:30px;color:#2B4521;font-weight:700;font-family:'IBM Plex Sans Arabic',sans-serif;direction:rtl;text-align:left}
.t{flex:1;padding:70px 60px 60px;display:flex;flex-direction:column;justify-content:space-between}
.b{font-size:104px;font-weight:700;line-height:1;letter-spacing:-2px}.s{display:inline-block;background:#FA8125;color:#16201A;font-size:28px;font-weight:700;border-radius:999px;padding:6px 24px;margin-top:18px}
h1{font-size:46px;font-weight:700;line-height:1.25}.l{font-size:27px;font-weight:500;color:#DCE6D6;line-height:1.5;margin-top:14px}
.a{font-size:28px;font-weight:500;direction:rtl;text-align:left;margin-top:8px;font-family:'IBM Plex Sans Arabic',sans-serif}</style></head>
<body><div class="p"><div class="lg"><img src="${logo}"></div><div class="sh">${sharm}<div><b>SHARM<br>EL SHEIKH</b><span>شرم الشيخ</span></div></div></div>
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
console.log('drawn')
