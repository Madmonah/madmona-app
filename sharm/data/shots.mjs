// Phone-size screenshots of the live visitor pages, to review the design. Output: sharm/data/_shots/look-*.png
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
const require = createRequire('E:/madmona-app/')
const { chromium } = require('playwright')
const BASE = process.argv[2] || 'https://www.madmonacairo.com', SHOTS = 'E:/madmona-app/sharm/data/_shots/'
mkdirSync(SHOTS, { recursive: true })
const browser = await chromium.launch({ channel: 'chrome' })
for (const lang of (process.argv[3] || 'ar').split(',')) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  await ctx.addInitScript((l) => { try { localStorage.setItem('sharm_lang', l) } catch {} }, lang)
  const page = await ctx.newPage()
  for (const [name, path, full] of [['home', '/', true], ['mart', '/mart', false], ['map', '/map', false], ['join', '/join', true], ['share', '/share', true], ['install', '/install', true]]) {
    await page.goto(BASE + path, { waitUntil: 'networkidle' }).catch(() => {})
    await page.waitForTimeout(1500)
    await page.screenshot({ path: `${SHOTS}look-${lang}-${name}.png`, fullPage: full })
  }
  await ctx.close()
}
await browser.close()
console.log('done')
