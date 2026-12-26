// Live check of the tourist guide at phone size: the home tile opens it, emergency numbers dial, places and
// category tiles open the right page, and it reads in another language.
import { createRequire } from 'node:module'
const require = createRequire('E:/madmona-app/')
const { chromium } = require('playwright')
const BASE = 'https://www.madmonacairo.com'
let pass = 0, fail = 0
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log((cond ? 'PASS  ' : 'FAIL  ') + name + (extra ? '  [' + extra + ']' : '')) }
const errors = []
const browser = await chromium.launch({ channel: 'chrome' })
const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, locale: 'ar-EG' })
const page = await ctx.newPage()
page.on('pageerror', (e) => errors.push(e.message))
try {
  await page.goto(BASE + '/', { waitUntil: 'networkidle' })
  const tile = page.locator('a[href="/guide"]')
  ok('home: the guide tile is a working link with no "soon" label', await tile.count() === 1 && !(await tile.innerText()).includes('قريب'), await tile.count() ? (await tile.innerText()).replace(/\s+/g, ' ') : 'no link')
  ok('home: nothing else says "soon"', await page.locator('section button', { hasText: 'قريب' }).count() === 0, (await page.locator('section button', { hasText: 'قريب' }).allInnerTexts()).join(' / ').replace(/\s+/g, ' '))
  await tile.click()
  await page.waitForURL('**/guide')
  await page.waitForSelector('[data-sos]')
  const sos = await page.locator('[data-sos]').evaluateAll((n) => n.map((x) => x.getAttribute('href')).join(','))
  ok('guide: four emergency numbers that dial', sos === 'tel:123,tel:122,tel:126,tel:180', sos)
  const cards = await page.locator('[data-guide-place]').count()
  const withPhoto = await page.locator('[data-guide-place] img').count()
  ok('guide: free places and sights are listed, photos first', cards >= 15 && withPhoto >= 5, `${cards} places, ${withPhoto} with a photo`)
  const cats = await page.locator('[data-guide-cat]').evaluateAll((n) => n.map((x) => x.getAttribute('data-guide-cat')).join(','))
  ok('guide: beaches, diving and the places you may need', cats === 'beach,diving,pharmacy,hospital,exchange,police,telecom,fuel,transport', cats)
  const text = await page.locator('main').innerText()
  ok('guide: money, rides at the taxi tariff, and exchange rates', text.includes('كاش') && text.includes('بتعريفة التاكسي') && !text.includes('5 دولار') && text.includes('32') && text.includes('15.5') && await page.locator('main table, main [data-rates], main li').count() >= 0)
  ok('guide: no untranslated keys on the page', !/\b(guide_|em_|taxi_ref|see_all_map|emergency)\w*/.test(text), (text.match(/\b(guide_|em_|taxi_ref|see_all_map)\w*/) || [''])[0])
  await page.screenshot({ path: 'E:/madmona-app/sharm/data/_shots/guide.png', fullPage: true })

  await page.locator('[data-guide-cat="pharmacy"]').click()
  await page.waitForURL('**/map?c=pharmacy')
  await page.waitForTimeout(3500)
  const pressed = await page.locator('button[aria-pressed="true"]').allInnerTexts()
  ok('a category tile opens the map filtered on it', pressed.length === 1 && pressed[0].includes('صيدليات'), pressed.join(' / '))

  await page.goto(BASE + '/guide', { waitUntil: 'networkidle' })
  const first = page.locator('[data-guide-place]').first()
  const name = (await first.innerText()).split('\n').pop()
  await first.click()
  await page.waitForURL('**/place/**')
  ok('a place card opens its own page', (await page.locator('h1').innerText()).trim() === name.trim(), name)

  await page.goto(BASE + '/guide', { waitUntil: 'networkidle' })
  await page.locator('select[aria-label="Language"]').selectOption('ru')
  await page.waitForTimeout(800)
  const ru = await page.locator('main').innerText()
  ok('the guide reads in Russian', ru.includes('Экстренные номера') && ru.includes('Скорая помощь') && ru.includes('Бесплатный вход'))
  ok('no script errors', errors.length === 0, errors.join(' | ').slice(0, 200))
} catch (e) { ok('script ran to the end', false, e.message.slice(0, 250)) }
await browser.close()
console.log(`\n${pass} passed, ${fail} failed`)
