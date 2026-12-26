// One-off patch (kept for the record): rides are priced at the taxi tariff. The map button and the guide say so,
// the ride sheet gets the list of places for the pickup suggestions, and the live tests check the tariff price.
import { readFileSync, writeFileSync } from 'node:fs'
const ROOT = 'E:/madmona-app/'
let ok = true
const edit = (file, pairs) => {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) { if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, '->', a.slice(0, 70)) } else s = s.replace(a, () => b) }
  writeFileSync(ROOT + file, s)
}
edit('src/components/sharm/MapClient.tsx', [
  ["{t('ride')} · {t('from_fee').replace('{n}', String(minUsd))}{fx.eq(minUsd, 'USD') ? ` (${fx.eq(minUsd, 'USD')})` : ''}", "{t('ride')} · {t('by_tariff')}"],
  ["<RideSheet boot={boot} lang={lang} t={t} place={rideFor} usdRate", "<RideSheet boot={boot} lang={lang} t={t} place={rideFor} places={places} usdRate"],
])
edit('src/components/sharm/GuideClient.tsx', [
  ["{t('guide_ride_b').replace('{usd}', String(fares.shop_trip_fee_usd ?? 5))}", "{t('guide_ride_b').replace('{flag}', String(fares.taxi_flag_egp ?? '')).replace('{km}', String(fares.taxi_per_km_egp ?? ''))}"],
  ["            {fares.taxi_flag_egp > 0 && <p className=\"mt-1 text-xs leading-5 text-[#55605A]\">{t('taxi_ref').replace('{flag}', String(fares.taxi_flag_egp)).replace('{km}', String(fares.taxi_per_km_egp))}</p>}\n", ''],
])
edit('sharm/data/verify_guide.mjs', [
  ["ok('guide: money, getting around from 5 USD, taxi tariff and exchange rates', text.includes('كاش') && text.includes('5 دولار') && text.includes('32')", "ok('guide: money, rides at the taxi tariff, and exchange rates', text.includes('كاش') && text.includes('بتعريفة التاكسي') && !text.includes('5 دولار') && text.includes('32')"],
])
edit('sharm/data/e2e_orders.mjs', [
  ["  await other.waitForTimeout(1500) // the sheet asks for the location by itself\n",
   `  await other.waitForSelector('[role="dialog"] [data-fare="tariff"]', { timeout: 15000 }).catch(() => {})
  await other.waitForTimeout(2500) // the road distance arrives
  const tariff = (await call(guest, 'sharm_fares')).data
  const shownFare = parseInt(await dlg.locator('[data-fare-total]').innerText(), 10)
  const sheetText = await dlg.innerText()
  const kmShown = Number((sheetText.match(/× ([\\d.]+) كم/) || [])[1])
  ok('the ride price is the taxi tariff for the road distance, shown before asking', await dlg.locator('[data-fare="tariff"]').count() === 1 && kmShown > 0
    && Math.abs(shownFare - Math.round(tariff.taxi_flag_egp + tariff.taxi_per_km_egp * kmShown)) <= 2 && sheetText.includes('تعريفة التاكسي'), \`\${shownFare} EGP for \${kmShown} km\`)
  ok('the customer cannot go below the tariff, but can add to it', await dlg.locator('button[aria-label="-"]').isDisabled() && (await dlg.locator('button[aria-label="+"]').click(), parseInt(await dlg.locator('[data-fare-total]').innerText(), 10) === shownFare + 5))
`],
  ["  ok('the ride is in \"My orders\" after the sheet is closed',",
   "  const rideRow = (await call(guest, 'sharm_ride', { p_id: rid })).data\n  ok('the ride is saved in pounds at the price shown', rideRow?.currency === 'EGP' && Number(rideRow?.offered_fare) === shownFare + 5 && Number(rideRow?.reference_fare) <= shownFare, `${rideRow?.offered_fare} ${rideRow?.currency}, straight-line tariff ${rideRow?.reference_fare}`)\n  ok('the ride is in \"My orders\" after the sheet is closed',"],
])
console.log('all ok:', ok)
