// Read-only: opens each Madmona social account in the automation Chrome (port 9223) and reports whether it is signed in
// and what name / bio it shows now.
const puppeteer = require('puppeteer-core')
const path = require('path'), fs = require('fs')
const OUT = path.join(__dirname, 'diag', 'logins'); fs.mkdirSync(OUT, { recursive: true })
const SITES = (process.env.SITES ? JSON.parse(process.env.SITES) : [
  ['instagram', 'https://www.instagram.com/accounts/edit/'],
  ['x', 'https://x.com/settings/profile'],
  ['pinterest', 'https://www.pinterest.com/settings/edit-profile/'],
  ['threads', 'https://www.threads.com/settings/account'],
])
;(async () => {
  const browser = await puppeteer.connect({ browserURL: 'http://localhost:9223', defaultViewport: null })
  for (const [name, url] of SITES) {
    let page
    try {
      page = await browser.newPage()
      await page.setViewport({ width: 1100, height: 900 })
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 })
      await new Promise((r) => setTimeout(r, 16000))
      const info = await page.evaluate(() => ({
        title: document.title,
        fields: Array.from(document.querySelectorAll('input:not([type=hidden]):not([type=file]), textarea')).slice(0, 14).map((e) => `${e.name || e.id || e.getAttribute('aria-label') || e.placeholder || '?'}=${String(e.value || '').slice(0, 90)}`),
        text: (document.body ? document.body.innerText : '').replace(/\s+/g, ' ').slice(0, 420),
      }))
      await page.screenshot({ path: path.join(OUT, name + '.jpg'), type: 'jpeg', quality: 55 })
      console.log(`## ${name} | ${page.url().slice(0, 90)} | ${info.title}\n   fields: ${info.fields.join(' ; ')}\n   text: ${info.text}`)
    } catch (e) { console.log(`## ${name} | ERROR ${e.message.slice(0, 160)}`) }
    try { await page?.close() } catch {}
  }
  browser.disconnect()
})().catch((e) => { console.log('FATAL', e.message); process.exit(1) })
