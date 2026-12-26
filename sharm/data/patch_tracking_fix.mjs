// One-off patch (kept for the record), after the first real trial showed a ride with no driver position and no pickup point:
//  - the ride sheet asks for the customer's location as soon as it opens (it was a small optional button);
//  - the UI tests no longer send real notifications (there are real drivers now) and check that a driver on a job
//    keeps sending his position even when he is switched to "not available".
import { readFileSync, writeFileSync } from 'node:fs'
const ROOT = 'E:/madmona-app/'
let ok = true
const edit = (file, pairs) => {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) { if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, '->', a.slice(0, 70)) } else s = s.replace(a, () => b) }
  writeFileSync(ROOT + file, s)
}
edit('src/components/sharm/RideSheet.tsx', [[
  "hotel: s.hotel || '' })) } catch {}\n  }, [])",
  "hotel: s.hotel || '' })) } catch {}\n    // مكان الزبون هو نقطة الركوب: بنطلبه أول ما الشاشة تفتح عشان السواق يوصله والزبون يشوف المسافة والوقت\n    navigator.geolocation?.getCurrentPosition((p) => setLoc({ lat: p.coords.latitude, lng: p.coords.longitude }), () => {}, { enableHighAccuracy: true, timeout: 15000 })\n  }, [])",
]])
const MUTE = "  // real drivers are registered now: test requests must not ring their phones\n  await ctx.route('**/api/push', (r) => r.request().method() === 'POST' ? r.fulfill({ status: 200, contentType: 'application/json', body: '{\"sent\":0}' }) : r.continue())\n"
edit('sharm/data/e2e_orders.mjs', [
  ["  const ctx = await browser.newContext(phone)\n", "  const ctx = await browser.newContext(phone)\n" + MUTE],
  ["permissions: ['geolocation'] })\n", "permissions: ['geolocation'] })\n" + MUTE.replace(/ctx\.route/, 'ctx2.route').replace('  // real drivers are registered now: test requests must not ring their phones\n', '')],
  ["  await dlg.locator('div.flex.gap-2 > button').click() // share my location, so the driver's distance can be shown\n  await other.waitForTimeout(1500)\n", "  await other.waitForTimeout(1500) // the sheet asks for the location by itself\n"],
])
edit('sharm/data/e2e_ui.mjs', [[
  "  await ctx.close()\n\n  // ── visitor pages ──",
  `  // the real-life case: the driver has a job but is switched to "not available"; the customer must still see him move
  const off = page.getByRole('button', { name: /متاح دلوقتي/ })
  if (await off.count()) { await off.click(); await page.getByText('مش متاح').first().waitFor({ timeout: 15000 }).catch(() => {}) }
  await page.waitForTimeout(16000)
  await ctx.setGeolocation({ latitude: 27.925, longitude: 34.345 })
  let follows = false
  for (let i = 0; i < 16 && !follows; i++) { await page.waitForTimeout(1500); const rv = (await guest.rpc('sharm_ride', { p_id: asked.data.id })).data; follows = Math.abs(Number(rv?.driver?.lat) - 27.925) < 0.0005 }
  ok('a driver on a job keeps sending his position even when switched to not available', follows)
  await ctx.close()

  // ── visitor pages ──`,
]])
console.log('all ok:', ok)
