// One-off patch script (kept for the record): a bell that keeps ringing for providers, a clear ask to turn on
// notifications, and notifications to the customer when the status of his order, ride or booking changes.
import { readFileSync, writeFileSync, existsSync, rmSync } from 'node:fs'
const ROOT = 'E:/madmona-app/'
let ok = true
function patch(file, pairs) {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) {
    if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, ':', a.slice(0, 90)); continue }
    s = s.replace(a, () => b)
  }
  writeFileSync(ROOT + file, s)
}
const C = 'src/components/sharm/'
const NEW = ROOT + 'sharm/data/_Alerts.new.txt'
if (existsSync(NEW)) { writeFileSync(ROOT + C + 'Alerts.tsx', readFileSync(NEW, 'utf8')); rmSync(NEW); console.log('Alerts replaced') }
const PUSH = (kind, id) => `fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: '${kind}', id: ${id} }) }).catch(() => {})`

patch('src/app/api/push/route.ts', [
  ["!['order', 'delivery', 'ride', 'rental'].includes(b.kind)", "!['order', 'delivery', 'ride', 'rental', 'c_order', 'c_ride', 'c_rental'].includes(b.kind)"],
  ["  if (!claim?.subs?.length) return NextResponse.json({ sent: 0 })", "  if (!claim?.subs?.length) return NextResponse.json({ sent: 0 })\n  const toCustomer = String(b.kind).startsWith('c_')"],
  ["  const claim = b.kind === 'rental' ?", "  const claim = String(b.kind).startsWith('c_') ? await rpc('sharm_push_claim_customer', { p_kind: String(b.kind).slice(2), p_id: b.id }) : b.kind === 'rental' ?"],
  ["  const payload = JSON.stringify({ title: claim.title, body: claim.body, url: claim.url })\n", "  // للزبون: كل موبايل بياخد النص بلغته. لمقدم الخدمة: الإشعار بيفضل ظاهر لحد ما يفتحه.\n  const payloadFor = (s: any) => JSON.stringify(toCustomer ? { title: s.title, body: s.body, url: claim.url } : { title: claim.title, body: claim.body, url: claim.url, sticky: true })\n"],
  ["{ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload,", "{ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payloadFor(s),"],
  ["await rpc('sharm_push_remove', { p_endpoint: s.endpoint })", "await rpc(toCustomer ? 'sharm_push_remove_customer' : 'sharm_push_remove', { p_endpoint: s.endpoint })"],
])
patch('public/sw.js', [
  ["tag: d.url || 'madmona', renotify: true, vibrate: [200, 100, 200], data: { url: d.url || '/' },", "tag: d.url || 'madmona', renotify: true, requireInteraction: !!d.sticky, vibrate: d.sticky ? [300, 120, 300, 120, 500] : [200, 100, 200], data: { url: d.url || '/' },"],
])

// providers tell the customer when the status changes
patch(C + 'StoreClient.tsx', [
  ["    const { error } = await db.rpc('sharm_store_set_order_status', { p_order: id, p_status: status })\n", `    const { error } = await db.rpc('sharm_store_set_order_status', { p_order: id, p_status: status })\n    if (!error) ${PUSH('c_order', 'id')}\n`],
])
patch(C + 'DriverClient.tsx', [
  ["    const { error } = await db.rpc(fn, args)\n    if (error) setErr(error.message.includes('ride_taken')", `    const { error } = await db.rpc(fn, args)\n    if (!error && args?.p_ride) ${PUSH('c_ride', 'args.p_ride')}\n    if (error) setErr(error.message.includes('ride_taken')`],
])
patch(C + 'HostClient.tsx', [
  ["    setMsg(error ? say(error.message) : ''); load()\n  }\n  const toggle", `    if (!error) ${PUSH('c_rental', 'id')}\n    setMsg(error ? say(error.message) : ''); load()\n  }\n  const toggle`],
])

// the customer is asked to turn notifications on right after ordering, and on the home page once we know his number
patch(C + 'MartClient.tsx', [
  ["import { attachRef } from './ref'", "import { attachRef } from './ref'\nimport NotifyMe from './NotifyMe'"],
  ["            <div className=\"text-3xl font-bold tracking-widest\" dir=\"ltr\">{order.code}</div>\n          </section>\n", "            <div className=\"text-3xl font-bold tracking-widest\" dir=\"ltr\">{order.code}</div>\n          </section>\n          <NotifyMe t={t} lang={lang} phone={form.phone} />\n"],
])
patch(C + 'RideSheet.tsx', [
  ["import { attachRef } from './ref'", "import { attachRef } from './ref'\nimport NotifyMe from './NotifyMe'"],
  ["{ride.status === 'searching' && ride.no_driver &&", "<NotifyMe t={t} lang={lang} phone={form.phone} />\n            {ride.status === 'searching' && ride.no_driver &&"],
])
patch(C + 'RentalsClient.tsx', [
  ["import { attachRef } from './ref'", "import { attachRef } from './ref'\nimport NotifyMe from './NotifyMe'"],
  ["          <h2 className=\"text-base font-bold\">{t('my_bookings')}</h2>\n", "          <h2 className=\"text-base font-bold\">{t('my_bookings')}</h2>\n          <div className=\"mt-2\"><NotifyMe t={t} lang={lang} phone={form.phone} /></div>\n"],
])
patch(C + 'HomeClient.tsx', [
  ["import BottomNav from './BottomNav'", "import BottomNav from './BottomNav'\nimport NotifyMe from './NotifyMe'"],
  ["      <main className=\"flex flex-1 flex-col gap-6 pb-6 pt-5\">\n", "      <main className=\"flex flex-1 flex-col gap-6 pb-6 pt-5\">\n        <div className=\"px-4 empty:hidden\"><NotifyMe t={t} lang={lang} /></div>\n"],
])
console.log('all anchors ok:', ok)
