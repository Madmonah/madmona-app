// Draws the picture for one day's post (1080 x 1350) from its entry in calendar.json.
// Usage: node sharm/marketing/make_post.mjs 2026-12-27     -> sharm/marketing/out/2026-12-27.png
import { chromium } from 'playwright'
import { readFileSync, mkdirSync } from 'node:fs'
const DIR = 'E:/madmona-app/sharm/marketing/'
const date = process.argv[2]
const post = JSON.parse(readFileSync(DIR + 'calendar.json', 'utf8')).posts.find((p) => p.date === date)
if (!post) { console.log('NO POST FOR', date); process.exit(1) }
const im = post.image, ltr = im.dir === 'ltr'
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
const logo = 'data:image/png;base64,' + readFileSync('E:/madmona-app/public/madmona-logo.png').toString('base64')
const big = im.headline.length > 34
const html = `<!doctype html><html dir="${ltr ? 'ltr' : 'rtl'}"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@400;600;700&family=IBM+Plex+Sans:wght@400;600;700&display=swap" rel="stylesheet">
<style>
*{box-sizing:border-box;margin:0}
html{width:1080px;height:1350px;overflow:hidden}
body{width:1080px;height:1350px;background:#2B4521;color:#F6F5F0;font-family:'IBM Plex Sans Arabic','IBM Plex Sans',Tahoma,sans-serif;display:flex;flex-direction:column;padding:84px 80px 72px;position:relative;overflow:hidden}
.bg{position:absolute;inset:0;overflow:hidden}
.sea{position:absolute;inset:auto -80px -260px -80px;height:560px;border-radius:50% 50% 0 0/38% 38% 0 0;background:#35562A}
.sea.b{bottom:-330px;background:#3E6431;height:520px}
.top{display:flex;align-items:center;gap:22px;position:relative}
.top img{width:104px;height:104px;border-radius:26px;background:#fff}
.brand{font-size:40px;font-weight:700;line-height:1.15}.brand small{display:block;font-size:25px;font-weight:400;color:#C9D8C0}
.kick{margin-top:92px;align-self:flex-start;background:#FA8125;color:#16201A;font-weight:700;font-size:32px;padding:10px 26px;border-radius:999px;position:relative}
h1{margin-top:34px;font-size:${big ? 76 : 92}px;line-height:1.22;font-weight:700;position:relative;text-wrap:balance}
ul{list-style:none;margin-top:52px;display:flex;flex-direction:column;gap:24px;position:relative}
li{font-size:40px;line-height:1.35;font-weight:600;color:#E9F0E4;display:flex;gap:20px;align-items:flex-start}
li::before{content:'';flex:none;width:16px;height:16px;border-radius:50%;background:#FA8125;margin-top:20px}
.cta{margin-top:auto;position:relative;display:flex;align-items:center;justify-content:space-between;gap:20px;background:#F6F5F0;color:#2B4521;border-radius:28px;padding:26px 36px;font-size:42px;font-weight:700;direction:ltr}
.cta span{font-size:26px;font-weight:600;color:#55605A}
</style></head><body>
<div class="bg"><div class="sea"></div><div class="sea b"></div></div>
<div class="top"><img src="${logo}" alt=""><div class="brand">Madmona مضمونة<small>${ltr ? 'Sharm El Sheikh' : 'شرم الشيخ · Sharm El Sheikh'}</small></div></div>
${im.kicker ? `<div class="kick">${esc(im.kicker)}</div>` : ''}
<h1>${esc(im.headline)}</h1>
<ul>${im.lines.map((l) => `<li>${esc(l)}</li>`).join('')}</ul>
<div class="cta">${esc(im.cta)}<span>10 languages · cash</span></div>
</body></html>`
mkdirSync(DIR + 'out', { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1080, height: 1350 }, deviceScaleFactor: 1 })
await page.setContent(html, { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
const overflow = await page.evaluate(() => document.querySelector('ul').getBoundingClientRect().bottom > document.querySelector('.cta').getBoundingClientRect().top - 20)
await page.screenshot({ path: `${DIR}out/${date}.png` })
await browser.close()
console.log(`${DIR}out/${date}.png${overflow ? '  WARNING: text overflows the card' : ''}`)
