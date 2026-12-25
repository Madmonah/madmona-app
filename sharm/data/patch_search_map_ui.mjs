// One-off patch script (kept for the record): working search (home + map), one-choice category chips that move the
// map to what they show, floating map layout, nicer service tiles. Also adds the checks for them to e2e_ui.mjs.
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
const ROOT = 'E:/madmona-app/'
let ok = true
function patch(file, pairs) {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b, all] of pairs) {
    if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, ':', a.slice(0, 80)); continue }
    s = all ? s.split(a).join(b) : s.replace(a, () => b)
  }
  writeFileSync(ROOT + file, s)
}
const C = 'src/components/sharm/'
const NEW = ROOT + 'sharm/data/_MapClient.new.txt'
if (existsSync(NEW)) { writeFileSync(ROOT + C + 'MapClient.tsx', readFileSync(NEW, 'utf8')); rmSync(NEW); console.log('map page replaced') }

const ICON = `<Icon size={26} className="text-[#2B4521]" aria-hidden />`
const SOON = `<span className="text-[10px] font-bold text-[#7A3A05]">{t('soon')}</span>`
patch(C + 'HomeClient.tsx', [
  ["const TILE = 'flex h-[96px] flex-col items-center justify-center gap-1 rounded-2xl bg-white px-1 text-center text-[13px] font-semibold leading-5 text-[#16201A] shadow-[0_1px_6px_rgba(22,32,26,.08)] active:scale-[.98]'",
   "const TILE = 'relative flex h-[112px] flex-col items-center justify-center gap-1.5 rounded-3xl bg-white px-1 text-center text-[13px] font-bold leading-5 shadow-[0_2px_10px_rgba(22,32,26,.07)] transition-transform active:scale-[.97]'\nconst BUBBLE = 'flex h-12 w-12 items-center justify-center rounded-2xl'"],
  ["  const [toast, setToast] = useState(false)", "  const [toast, setToast] = useState(false)\n  const [find, setFind] = useState('')"],
  [`        <Link href="/map" className="flex h-12 items-center gap-2 rounded-2xl bg-white px-4 text-sm text-[#55605A] shadow-[0_1px_6px_rgba(22,32,26,.08)]">
          <Search size={18} aria-hidden />{t('search')}
        </Link>`,
   `        <form role="search" action="/map" onSubmit={(e) => { e.preventDefault(); window.location.href = find.trim() ? \`/map?q=\${encodeURIComponent(find.trim())}\` : '/map' }}
          className="flex h-14 items-center gap-2 rounded-2xl bg-white pe-1.5 ps-4 shadow-[0_2px_10px_rgba(22,32,26,.10)]">
          <Search size={20} className="shrink-0 text-[#55605A]" aria-hidden />
          <input name="q" value={find} onChange={(e) => setFind(e.target.value)} placeholder={t('search')} aria-label={t('search')} enterKeyHint="search" autoComplete="off" className="h-full min-w-0 flex-1 bg-transparent text-[15px] outline-none" />
          <button type="submit" aria-label={t('search')} className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FA8125] text-[#16201A]"><Search size={20} aria-hidden /></button>
        </form>`],
  ["          {boot.services.map((s) => {", "          {[...boot.services].sort((a, b) => Number(!!b.config?.href) - Number(!!a.config?.href)).map((s) => {"],
  [ICON, `<span className={BUBBLE + ' bg-[#E7EEE2]'}><Icon size={24} className="text-[#2B4521]" aria-hidden /></span>`],
  [ICON, `<span className={BUBBLE + ' bg-[#F1F2EE]'}><Icon size={24} className="text-[#6B746E]" aria-hidden /></span>`],
  [`<button key={s.code} onClick={soon} className={TILE}>`, `<button key={s.code} onClick={soon} className={TILE + ' text-[#6B746E]'}>`],
  [`<button onClick={soon} className={TILE}>`, `<button onClick={soon} className={TILE + ' text-[#6B746E]'}>`],
  [`<MapPin size={26} className="text-[#2B4521]" aria-hidden />`, `<span className={BUBBLE + ' bg-[#E7EEE2]'}><MapPin size={24} className="text-[#2B4521]" aria-hidden /></span>`],
  [`<BookOpen size={26} className="text-[#2B4521]" aria-hidden />`, `<span className={BUBBLE + ' bg-[#F1F2EE]'}><BookOpen size={24} className="text-[#6B746E]" aria-hidden /></span>`],
  [SOON, `<span className="absolute end-2 top-2 rounded-full bg-[#FDE7D3] px-2 text-[10px] font-bold leading-5 text-[#7A3A05]">{t('soon')}</span>`, true],
  [`<span className="text-[10px] font-bold text-[#2B4521]">{boot.place_count} {t('places')}</span>`, `<span className="absolute end-2 top-2 rounded-full bg-[#E7EEE2] px-2 text-[10px] font-bold leading-5 text-[#2B4521]">{boot.place_count}</span>`],
])

// tests
let s = readFileSync(ROOT + 'sharm/data/e2e_ui.mjs', 'utf8')
const m = s.match(/  ok\('map page opens with the free filter'[^\n]*\n/)
if (!m || s.includes('data-cat="shop"')) console.log('test anchor missing or already patched')
else {
  s = s.replace(m[0], () => m[0] + `  // categories and search on the map
  const shownN = async () => Number(await v.locator('[data-shown]').getAttribute('data-shown').catch(() => -1))
  const chipN = async (c) => Number((((await v.locator(\`[data-cat="\${c}"]\`).textContent()) || '').match(/(\\d+)\\s*$/) || [])[1] || -2)
  await v.waitForTimeout(1500)
  for (const c of ['shop', 'pharmacy', 'hotel']) {
    await v.locator(\`[data-cat="\${c}"]\`).scrollIntoViewIfNeeded(); await v.locator(\`[data-cat="\${c}"]\`).click(); await v.waitForTimeout(700)
    ok(\`category "\${c}" shows all its places on the map\`, (await shownN()) > 0 && (await shownN()) === (await chipN(c)), (await shownN()) + ' shown')
  }
  await v.screenshot({ path: SHOTS + '8-map-hotels.png' })
  await v.getByRole('button', { name: /مجاني/ }).click(); await v.waitForTimeout(400)
  await v.locator('[data-cat="shop"]').scrollIntoViewIfNeeded(); await v.locator('[data-cat="shop"]').click(); await v.waitForTimeout(600)
  ok('choosing "free" and then "shops" shows all the shops, not an empty map', (await shownN()) === (await chipN('shop')), (await shownN()) + ' shown')
  const box = v.locator('form[role="search"] input')
  await box.fill('صيدليه'); await v.waitForTimeout(600)
  const ph = await v.locator('form[role="search"] ~ div li, ul li').count()
  ok('searching a category word (written with a different final letter) lists its places', ph >= 5, ph + ' results')
  await box.fill('الصحابه'); await v.waitForTimeout(600)
  const hits = await v.locator('ul li button').count()
  await v.screenshot({ path: SHOTS + '8-map-search.png' })
  await v.locator('ul li button').first().click(); await v.waitForTimeout(900)
  ok('searching a place name finds it and a tap opens its card', hits >= 1 && await v.locator('h2').count() === 1, hits + ' results')
  await v.screenshot({ path: SHOTS + '8-map-place.png' })
  await box.fill('zzqqxx'); await v.waitForTimeout(500)
  ok('a search with no match says so', (await shownN()) <= 0 && await v.locator('ul li').count() === 0 && await v.getByText('مفيش نتيجة').count() === 1)
  ok('map page has the five bottom tabs', await v.locator('nav a').count() === 5)
  // search from the home page
  await v.goto(BASE + '/', { waitUntil: 'networkidle' })
  await v.locator('form[role="search"] input').fill('soho')
  await v.locator('form[role="search"] button[type="submit"]').click()
  await v.waitForURL(/\\/map\\?q=soho/, { timeout: 15000 }).catch(() => {})
  await v.waitForTimeout(2500)
  ok('search on the home page opens the map with the results', /q=soho/.test(v.url()) && await v.locator('ul li button').count() >= 1, v.url())
`)
  writeFileSync(ROOT + 'sharm/data/e2e_ui.mjs', s); console.log('tests patched')
}
console.log('all anchors ok:', ok)
