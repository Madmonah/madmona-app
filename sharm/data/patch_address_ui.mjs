// عنوان وموقع الزبون إجباري + يظهر لصاحب المكان + تتبّع توصيل المكان نفسه
import { readFileSync, writeFileSync } from 'node:fs'
const root = 'E:/madmona-app/'
let allOk = true
const patch = (file, reps) => {
  const p = root + file
  let s = readFileSync(p, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of reps) {
    if (s.includes(b)) continue
    if (!s.includes(a)) { allOk = false; console.log('ANCHOR MISSING', file, '::', a.slice(0, 80)); continue }
    s = s.replace(a, () => b)
  }
  writeFileSync(p, s)
}

patch('src/components/sharm/MartClient.tsx', [
  ["  const setQty = (id: string, q: number) =>",
   "  // أول ما الزبون يوصل لصفحة التأكيد بنطلب موقعه لوحدنا: من غيره صاحب المكان مش عارف يوصّل فين\n  useEffect(() => { if (step === 'checkout' && !loc) locate() }, [step]) // eslint-disable-line react-hooks/exhaustive-deps\n  const setQty = (id: string, q: number) =>"],
  ["    if (!store) return\n    setBusy(true); setErr('')\n    const { data, error } = await sharmDb.rpc('sharm_place_order', {",
   "    if (!store) return\n    if (!form.hotel.trim() && !loc) { setErr(t('addr_required')); locate(); return }\n    setBusy(true); setErr('')\n    const { data, error } = await sharmDb.rpc('sharm_place_order', {"],
  ["setErr(m.includes('too_many_orders') ? t('err_too_many') :", "setErr(m.includes('address_required') ? t('addr_required') : m.includes('too_many_orders') ? t('err_too_many') :"],
  ["            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}",
   "            <button type=\"button\" data-locate={loc ? 'set' : 'none'} onClick={locate} className={`h-11 rounded-xl text-[13px] font-bold ${loc ? 'bg-[#E7EEE2] text-[#2B4521]' : 'bg-[#FDE7D3] text-[#7A3A05]'}`}>{loc ? t('location_set') : t('use_location')}</button>\n            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })}"],
])

patch('src/components/sharm/TrackMap.tsx', [
  ["export default function TrackMap({ driver, from, to, status, t, note, toStore }: {\n  driver: Pt; from?: Pt; to?: Pt; status?: string; t: (k: string) => string; note?: string",
   "export default function TrackMap({ driver, from, to, status, t, note, toStore, etaKey, icon }: {\n  driver: Pt; from?: Pt; to?: Pt; status?: string; t: (k: string) => string; note?: string\n  /** نص المسافة والوقت لما اللي بيتحرك مش سواق مشوار (توصيل المكان نفسه)، وأيقونته */\n  etaKey?: string; icon?: string"],
  ["avatarPin(null, (d as any).avatar, '#FA8125', 40, '🚕')", "avatarPin(null, (d as any).avatar, '#FA8125', 40, icon || '🚕')"],
  ["fill(status === 'started' ? 'trk_to_dest' : 'trk_driver_to_you')", "fill(status === 'started' ? (etaKey || 'trk_to_dest') : 'trk_driver_to_you')"],
])

patch('src/components/sharm/Activity.tsx', [
  ["{byStore && <TrackMap driver={null} from={o.store_at} to={o.delivery} t={t} note={t('trk_store_delivers')} />}",
   "{byStore && <TrackMap driver={o.courier} from={o.store_at} to={o.delivery} status={o.courier ? 'started' : undefined} t={t} note={o.courier && o.delivery?.lat != null ? undefined : t('trk_store_delivers')} etaKey=\"trk_courier\" icon=\"🛵\" />}"],
])

patch('src/components/sharm/StoreClient.tsx', [
  ["import { pick } from '@/lib/sharm'", "import { haversine, pick } from '@/lib/sharm'"],
  ["import VoucherDesk from './VoucherDesk'", "import VoucherDesk from './VoucherDesk'\nimport TrackMap from './TrackMap'\nimport StoreCourier from './StoreCourier'"],
  ["      {tab === 'orders' && (\n        <>",
   "      <StoreCourier id={sid} on={orders.some((o) => o.status === 'on_the_way' && o.delivery_mode !== 'madmona')} />\n\n      {tab === 'orders' && (\n        <>"],
  ["              {(o.delivery?.hotel || o.delivery?.room) && <div className=\"text-sm\">التوصيل إلى: {o.delivery?.hotel}{o.delivery?.room ? ` · أوضة ${o.delivery.room}` : ''}</div>}",
   `              {(o.delivery?.hotel || o.delivery?.room) && <div data-customer-address className="text-sm font-semibold">التوصيل إلى: {o.delivery?.hotel}{o.delivery?.room ? \` · أوضة \${o.delivery.room}\` : ''}</div>}
              {o.delivery?.lat != null ? (
                <div data-customer-at className="flex flex-wrap items-center gap-2 text-sm">
                  <span>{store?.lat != null ? \`مكان الزبون على بعد \${haversine(store.lat, store.lng, o.delivery.lat, o.delivery.lng).toFixed(1)} كم منك\` : 'الزبون حدّد مكانه على الخريطة'}</span>
                  <a href={\`https://www.google.com/maps/dir/?api=1&destination=\${o.delivery.lat},\${o.delivery.lng}\`} target="_blank" rel="noreferrer" className="rounded-full bg-[#E7EEE2] px-3 text-xs font-bold leading-7 text-[#2B4521]">افتح الطريق لمكانه</a>
                </div>
              ) : ['new', 'accepted', 'on_the_way'].includes(o.status) && (
                <div className="rounded-lg bg-[#FDE7D3] px-3 py-1.5 text-xs font-bold leading-5 text-[#7A3A05]">الزبون ما حدّدش مكانه على الخريطة{o.delivery?.hotel ? '' : ' ولا كتب عنوان'}. كلّمه على رقمه قبل ما تخرج بالطلب.</div>
              )}
              {o.delivery?.lat != null && ['new', 'accepted', 'on_the_way'].includes(o.status) && <TrackMap driver={null} from={store?.lat != null ? { lat: store.lat, lng: store.lng } : null} to={o.delivery} t={() => ''} />}`],
])

patch('sharm/data/e2e_menu.mjs', [
  ["const octx = await browser.newContext(phone); await mute(octx)", "const octx = await browser.newContext({ ...phone, geolocation: { latitude: 27.9115, longitude: 34.3312 }, permissions: ['geolocation'] }); await mute(octx)"],
  ["const ctx = await browser.newContext(phone); await mute(ctx)", "const ctx = await browser.newContext({ ...phone, geolocation: { latitude: 27.9205, longitude: 34.3401 }, permissions: ['geolocation'] }); await mute(ctx)"],
  ["  ok('the cafe accepts and the customer sees it without refreshing', await seen(page, '[data-order] [data-status=\"accepted\"]'))\n",
   `  ok('the cafe accepts and the customer sees it without refreshing', await seen(page, '[data-order] [data-status="accepted"]'))

  // ── address, customer location and tracking of the cafe's own delivery ──
  const noAddr = await call(guest, 'sharm_place_order', { p_provider: cafeId, p_items: [{ id: cake.data, qty: 1 }], p_name: 'Иван Тест', p_phone: '+79005550005', p_hotel: ' ', p_room: '', p_notes: null, p_lang: 'ru' })
  ok('an order with no address and no location is refused', /address_required/.test(noAddr.err || ''), noAddr.err || 'accepted!')
  const got = (await call(guest, 'sharm_order', { p_id: oid })).data
  ok('the order carries the address and the customer location taken at checkout', got?.delivery?.hotel === 'Test Hotel' && Math.abs(Number(got?.delivery?.lat) - 27.9205) < 0.001, JSON.stringify(got?.delivery))
  const card = dash.locator('main > div', { hasText: 'Иван Тест' }).first()
  ok('the cafe sees the address, the distance to the customer, a route link and a map', await seen(dash, '[data-customer-at]') && (await card.innerText()).includes('Test Hotel') && /على بعد 1\\.\\d كم/.test(await card.innerText()) && await card.locator('a[href*="destination=27.9205"]').count() === 1 && await seen(dash, '[data-track]'), (await card.innerText()).slice(0, 160))
  ok('before the order leaves, the customer sees the cafe and his own place on a map', await seen(page, '[data-order] [data-track="route"]'))
  await card.getByRole('button', { name: 'خرج للتوصيل', exact: true }).click()
  ok('once the order is out, the dashboard phone shares its position', await seen(dash, '[data-courier="on"]', 20000))
  await dash.waitForTimeout(2500)
  const out = (await call(guest, 'sharm_order', { p_id: oid })).data
  ok('the customer order now carries the live position of the delivery', out?.status === 'on_the_way' && Math.abs(Number(out?.courier?.lat) - 27.9115) < 0.001, JSON.stringify(out?.courier))
  ok('the customer sees the delivery moving on the map with distance and time, without refreshing', await seen(page, '[data-order] [data-track="live"]', 30000) && /كم/.test(await page.locator('[data-order] [data-track="live"]').innerText().catch(() => '')), await page.locator('[data-order] [data-track]').innerText().catch(() => ''))
  const pingOther = await call(stranger.c, 'sharm_store_ping', { p_provider: cafeId, p_lat: 1, p_lng: 1 })
  await call(owner.c, 'sharm_store_set_order_status', { p_order: oid, p_status: 'delivered' })
  const fin = (await call(guest, 'sharm_order', { p_id: oid })).data
  ok('nobody else can move the marker, and the position is hidden again after delivery', !!pingOther.err && fin?.status === 'delivered' && !fin?.courier, pingOther.err + ' / ' + JSON.stringify(fin?.courier))
`],
])
console.log('ok:', allOk)
