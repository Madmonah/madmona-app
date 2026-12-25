// One-off patch script (kept for the record): no-driver handling, customer cancel, returned orders, vehicle photos
// required now, live driver location and tracking, and phone notifications, wired into the pages.
import { readFileSync, writeFileSync } from 'node:fs'

const ROOT = 'E:/madmona-app/src/'
let ok = true
const read = (f) => readFileSync(ROOT + f, 'utf8').replace(/\r\n/g, '\n')
function patch(file, pairs) {
  let s = read(file)
  for (const [a, b] of pairs) {
    const hit = a instanceof RegExp ? a.test(s) : s.includes(a)
    if (!hit) { ok = false; console.log('ANCHOR MISSING in', file, ':', String(a).slice(0, 80).replace(/\n/g, ' ')); continue }
    s = s.replace(a, () => b)
  }
  writeFileSync(ROOT + file, s)
}
const PUSH = (kind, id) => `fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: '${kind}', id: ${id} }) }).catch(() => {})`

// ── map: shared Leaflet loader, live drivers ──
patch('components/sharm/MapClient.tsx', [
  [/export function loadLeaflet\(\): Promise<any> \{[\s\S]*?\n\}\n\nexport default function MapClient/, "export { loadLeaflet }\n\nexport default function MapClient"],
  ["import { useMoney } from './useMoney'", "import { useMoney } from './useMoney'\nimport { loadLeaflet } from './leaflet'"],
  ['  const meRef = useRef<any>(null)', '  const meRef = useRef<any>(null)\n  const carsRef = useRef<any>(null)'],
  ['  const counts = useMemo(() => {',
   `  // السواقين المتاحين دلوقتي على الخريطة (من غير أسامي)، بيتحدّثوا كل 20 ثانية
  useEffect(() => {
    const L = (window as any).L
    if (!ready || !L) return
    const draw = () => sharmDb.rpc('sharm_drivers_live').then(({ data }) => {
      if (!mapRef.current) return
      if (!carsRef.current) carsRef.current = L.layerGroup().addTo(mapRef.current)
      carsRef.current.clearLayers()
      ;((data as any[]) || []).forEach((d) => L.marker([d.lat, d.lng], { interactive: false, icon: L.divIcon({ className: '', html: '<div style="font-size:22px;line-height:22px">🚕</div>', iconSize: [22, 22], iconAnchor: [11, 11] }) }).addTo(carsRef.current))
    })
    draw()
    const id = setInterval(draw, 20000)
    return () => clearInterval(id)
  }, [ready])

  const counts = useMemo(() => {`],
])

// ── mart: notify the store, raise the delivery offer, cancel, track the driver ──
patch('components/sharm/MartClient.tsx', [
  ["import { useMoney } from './useMoney'", "import { useMoney } from './useMoney'\nimport TrackMap from './TrackMap'"],
  ["    setOrder({ ...(data as any), status: 'new' }); setCart({}); setStep('done')", `    ${PUSH('order', '(data as any).id')}\n    setOrder({ ...(data as any), status: 'new' }); setCart({}); setStep('done')`],
  ['  const acceptOffer = async (offerId: string) => {',
   `  const refresh = async () => {
    const { data } = await sharmDb.rpc('sharm_order', { p_id: order.id })
    if (data) setOrder((o: any) => ({ ...o, ...(data as any) }))
  }
  const raise = async () => {
    await sharmDb.rpc('sharm_ride_raise_offer', { p_ride: order.ride.id, p_fare: Number(order.ride.offered_fare) + 10 })
    ${PUSH('ride', 'order.ride.id')}
    refresh()
  }
  const cancelOrder = async () => { await sharmDb.rpc('sharm_order_cancel', { p_id: order.id }); refresh() }
  const acceptOffer = async (offerId: string) => {`],
  ["                <div className=\"text-sm font-bold\">{t(`rs_${order.ride.status}`)}</div>",
   `                <div className="text-sm font-bold">{t(\`rs_\${order.ride.status}\`)}</div>
                {order.ride.status === 'searching' && (
                  <div className="mt-2 flex flex-col gap-2">
                    {order.ride.no_driver && <p className="rounded-xl bg-[#FDE7D3] px-3 py-2 text-xs font-bold leading-5 text-[#7A3A05]">{t('no_driver')}</p>}
                    <button onClick={raise} className="h-11 rounded-xl border border-[#2B4521] text-sm font-bold text-[#2B4521]">{t('raise_offer')} · {money(Number(order.ride.offered_fare) + 10)}</button>
                  </div>
                )}
                <TrackMap driver={order.ride.driver} from={order.ride.pickup} to={order.ride.dropoff} />`],
  ["          <button onClick={() => { setOrder(null); setStep('stores'); setStore(null) }}",
   `          {(order.status === 'new' || (order.status === 'accepted' && order.ride?.status === 'searching')) && <button onClick={cancelOrder} className="h-12 rounded-2xl border border-[#C9CFC6] text-sm font-bold text-[#8A1C1C]">{t('cancel_order')}</button>}
          <button onClick={() => { setOrder(null); setStep('stores'); setStore(null) }}`],
])

// ── ride sheet: notify drivers, raise the offer, track the driver ──
patch('components/sharm/RideSheet.tsx', [
  ["import { useMoney } from './useMoney'", "import { useMoney } from './useMoney'\nimport TrackMap from './TrackMap'"],
  ["    const r = await sharmDb.rpc('sharm_ride', { p_id: (data as any).id })", `    ${PUSH('ride', '(data as any).id')}\n    const r = await sharmDb.rpc('sharm_ride', { p_id: (data as any).id })`],
  ['  const cancel = async () =>',
   `  const raise = async () => {
    await sharmDb.rpc('sharm_ride_raise_offer', { p_ride: ride.id, p_fare: Number(ride.offered_fare) + 1 })
    ${PUSH('ride', 'ride.id')}
    const r = await sharmDb.rpc('sharm_ride', { p_id: ride.id }); if (r.data) setRide(r.data)
  }
  const cancel = async () =>`],
  ["            {ride.status === 'searching' && ride.offers?.length > 0 && (",
   `            <TrackMap driver={ride.driver} from={ride.pickup} to={ride.dropoff} />
            {ride.status === 'searching' && ride.no_driver && <p className="rounded-xl bg-[#FDE7D3] px-3 py-2 text-xs font-bold leading-5 text-[#7A3A05]">{t('no_driver')}</p>}
            {ride.status === 'searching' && <button onClick={raise} className="h-11 rounded-xl border border-[#2B4521] text-sm font-bold text-[#2B4521]">{t('raise_offer')} · <span dir="ltr">{Number(ride.offered_fare) + 1} {cur(ride)}</span></button>}
            {ride.status === 'searching' && ride.offers?.length > 0 && (`],
])

// ── store dashboard ──
patch('components/sharm/StoreClient.tsx', [
  ["import CommissionDue from './CommissionDue'", "import CommissionDue from './CommissionDue'\nimport Alerts from './Alerts'"],
  ["cancelled: 'ملغي' }", "cancelled: 'ملغي', returning: 'راجع مع السواق', returned: 'رجع للمحل' }"],
  ['      <CommissionDue id={sid} />', '      <CommissionDue id={sid} />\n      <Alerts id={sid} count={newCount} />'],
  ["'ارفع مستنداتك الأول عشان تقبل طلبات جديدة.' : error.message); else loadOrders()",
   `'ارفع مستنداتك الأول عشان تقبل طلبات جديدة.' : error.message.includes('order_with_driver') ? 'الأوردر مع السواق دلوقتي.' : error.message); else { if (status === 'accepted') ${PUSH('delivery', 'id')}; loadOrders() }`],
  ['  const setDelivery = async (mode: string, feeVal: number) => {',
   `  const takeDelivery = async (id: string) => {
    const { error } = await db.rpc('sharm_store_take_delivery', { p_order: id })
    if (error) setErr(error.message.includes('driver_already_assigned') ? 'فيه سواق قبل الطلب خلاص.' : error.message); else loadOrders()
  }
  const setDelivery = async (mode: string, feeVal: number) => {`],
  ["'بندوّر على سواق. السواق هيدفعلك قيمة الأوردر كاش لما ييجي.'", "(o.ride?.no_driver ? 'لسه مفيش سواق قبل الطلب. تقدر توصّله بنفسك بنفس سعر التوصيل، أو تستنى.' : 'بندوّر على سواق. السواق هيدفعلك قيمة الأوردر كاش لما ييجي.')"],
  ["<button onClick={() => setStatus(o.id, 'cancelled')} className={NO}>الغِ الطلب</button></div>}",
   `{(!o.ride || o.ride.status === 'searching') && <button onClick={() => takeDelivery(o.id)} className={YES}>وصّله بنفسي</button>}<button onClick={() => setStatus(o.id, 'cancelled')} className={NO}>الغِ الطلب</button></div>}
              {o.status === 'returning' && (
                <div className="mt-1 flex flex-col gap-2 rounded-xl bg-[#FDE7D3] p-3">
                  <p className="text-sm font-bold leading-6 text-[#7A3A05]">الزبون ما استلمش. الأوردر راجع مع السواق، ورجّعله <span dir="ltr">{money(o.items_total)}</span> اللي دفعها.</p>
                  <button onClick={() => setStatus(o.id, 'returned')} className="h-12 rounded-xl bg-[#2B4521] text-[15px] font-bold text-white">استلمت المرتجع ورجّعت الفلوس للسواق</button>
                </div>
              )}`],
  ["className={YES}>اتسلّم وحصّلت الكاش</button></div>}", "className={YES}>اتسلّم وحصّلت الكاش</button><button onClick={() => setStatus(o.id, 'returned')} className={NO}>الزبون ما استلمش</button></div>}"],
  ['كمّلت عدد الطلبات المسموح من غير مستندات. ارفع مستنداتك من هنا عشان تكمّل شغل.', 'ناقصك مستندات مطلوبة. ارفعها من هنا عشان تستقبل طلبات.'],
])

// ── driver dashboard ──
patch('components/sharm/DriverClient.tsx', [
  ["import CommissionDue from './CommissionDue'", "import CommissionDue from './CommissionDue'\nimport Alerts from './Alerts'\nimport DriverLocation from './DriverLocation'"],
  ['      <CommissionDue id={did} />', '      <CommissionDue id={did} />\n      <Alerts id={did} count={board.open.length} />\n      <DriverLocation id={did} on={!!me?.is_available} />'],
  ["className={NO}>اعتذر</button>}",
   `className={NO}>اعتذر</button>}
            {r.status === 'started' && r.order_amount != null && <button onClick={() => run('sharm_driver_set_status', { p_driver: did, p_ride: r.id, p_status: 'not_received' })} className={NO}>الزبون ما استلمش</button>}
            {r.status === 'returning' && <p className="w-full rounded-xl bg-[#FDE7D3] px-3 py-2 text-sm font-bold leading-6 text-[#7A3A05]">رجّع الأوردر للمحل واستلم منه <span dir="ltr">{Number(r.order_amount)} ج</span> اللي دفعتها. المحل هو اللي هيقفل الطلب.</p>}`],
  ['كمّلت عدد الطلبات المسموح من غير مستندات. ارفع مستنداتك من هنا عشان تكمّل شغل.', 'ناقصك صور العربية أو مستندات مطلوبة. ارفعها من هنا عشان تستقبل طلبات.'],
])

// ── join: documents needed now ──
patch('components/sharm/JoinClient.tsx', [
  ['required: boolean; blocking: boolean; status?: string }', 'required: boolean; blocking: boolean; now?: boolean; status?: string }'],
  [": !d.required ? t('optional') : d.blocking ? t('required') : t('later'))", ": !d.required ? t('optional') : d.now ? t('doc_now') : d.blocking ? t('required') : t('later'))"],
  ["{(app.docs_due ? t('docs_due_msg') : t('docs_after')).replace('{n}', String(app.docs_after))}", "{(app.docs_now > 0 ? t('docs_now_msg') : app.docs_due ? t('docs_due_msg') : t('docs_after')).replace('{n}', String(app.docs_after))}"],
])

// ── admin: the no-driver timeout is a setting ──
patch('components/sharm/CommissionPanel.tsx', [
  ["  ['taxi_per_km_egp', 'سعر الكيلو للتاكسي (ج)'],", "  ['taxi_per_km_egp', 'سعر الكيلو للتاكسي (ج)'],\n  ['driver_search_minutes', 'بعد كام دقيقة نقول للزبون والمحل مفيش سواق'],"],
])
console.log('all anchors ok:', ok)
