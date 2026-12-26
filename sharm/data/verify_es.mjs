// Live check that Spanish is offered and the customer pages read in Spanish. Read-only: creates nothing.
import { chromium } from 'playwright'
const BASE = process.env.BASE || 'https://www.madmonacairo.com'
const results = []
const ok = (n, c, d = '') => results.push([c ? 'PASS' : 'FAIL', n, d])
const browser = await chromium.launch({ channel: 'chrome' })
try {
  // a Spanish phone that never chose a language
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'es-ES' })
  await ctx.route('**/api/push', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{"sent":0}' }))
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  const home = await page.locator('body').innerText()
  const opts = await page.locator('select option').allInnerTexts()
  ok('Español is in the language list', opts.includes('Español'), opts.join(','))
  ok('a Spanish phone gets the home page in Spanish, left to right', home.includes('¿Qué necesitas en Sharm?') && await page.locator('[dir="ltr"]').count() > 0 && !/What do you need/.test(home), home.slice(0, 120).replace(/\n/g, ' / '))
  const leftovers = (txt) => (txt.match(/[\u0600-\u06FF]{3,}/g) || []).filter((w) => !['العربية', 'مضمونة'].includes(w))
  ok('no Arabic words left on the Spanish home page', leftovers(home).length === 0, leftovers(home).slice(0, 8).join(' '))
  for (const [path, must] of [['/guide', 'Números de emergencia'], ['/orders', 'Busca un pedido por su código'], ['/stays', 'Habitaciones de hotel y alojamientos en alquiler'], ['/cars', 'Alquiler de coches en Sharm'], ['/trips', 'Excursiones y noches en Sharm'], ['/food', 'Restaurantes y cafeterías'], ['/share', 'Comparte Madmona y gana']]) {
    const r = await page.goto(BASE + path, { waitUntil: 'networkidle' })
    await page.waitForTimeout(800)
    const txt = await page.locator('body').innerText()
    ok(path + ' reads in Spanish', r.status() === 200 && txt.includes(must), txt.slice(0, 90).replace(/\n/g, ' / '))
  }
  await page.goto(BASE + '/map', { waitUntil: 'networkidle' })
  await page.waitForTimeout(1500)
  const map = await page.locator('body').innerText()
  ok('the map categories are in Spanish', map.includes('Hoteles y resorts') && map.includes('Farmacias'), map.slice(0, 120).replace(/\n/g, ' / '))
  ok('no script errors', errors.length === 0, errors.join(' | ').slice(0, 200))
} catch (e) { ok('script ran to the end', false, e.message.slice(0, 300)) } finally { await browser.close() }
for (const [s, n, d] of results) console.log(`${s}  ${n}${d ? '  [' + d + ']' : ''}`)
console.log(`\n${results.filter((r) => r[0] === 'PASS').length} passed, ${results.filter((r) => r[0] === 'FAIL').length} failed`)
