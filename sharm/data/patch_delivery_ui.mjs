// One-off patch script (kept for the record): wires delivery, rides and the driver app into the UI.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const ROOT = 'E:/madmona-app/src/'
let ok = true
const read = (f) => readFileSync(ROOT + f, 'utf8').replace(/\r\n/g, '\n')
function patch(file, pairs) {
  let s = read(file)
  for (const [a, b] of pairs) {
    if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, ':', a.slice(0, 70).replace(/\n/g, ' ')); continue }
    s = s.replace(a, () => b)
  }
  writeFileSync(ROOT + file, s)
}

// ── lib ──
writeFileSync(ROOT + 'lib/sharm.ts', read('lib/sharm.ts') + `
/** المسافة بالكيلومتر بين نقطتين (خط مستقيم). */
export function haversine(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const rad = (d: number) => (d * Math.PI) / 180
  const a = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2
  return 6371 * 2 * Math.asin(Math.sqrt(a))
}

/** إعدادات الأسعار من القاعدة: الحد الأدنى لتوصيلة المكان بالدولار، وتعريفة التاكسي. */
export async function getFares(): Promise<Record<string, number>> {
  const { data, error } = await sharmDb.rpc('sharm_fares')
  const out: Record<string, number> = {}
  if (!error && data) for (const [k, v] of Object.entries(data as Record<string, unknown>)) out[k] = Number(v)
  return out
}

/** سعر الدولار بالجنيه من مصدر مجاني، بيتحدّث كل 6 ساعات. لو فشل بيرجع null والواجهة تعرض الدولار بس. */
export async function getUsdRate(): Promise<number | null> {
  try {
    const r = await fetch('https://open.er-api.com/v6/latest/USD', { next: { revalidate: 21600 } })
    const v = r.ok ? (await r.json())?.rates?.EGP : null
    return typeof v === 'number' && v > 0 ? v : null
  } catch { return null }
}
`)

// ── pages ──
mkdirSync(ROOT + 'app/driver', { recursive: true })
writeFileSync(ROOT + 'app/driver/page.tsx', `import DriverClient from '@/components/sharm/DriverClient'

export const metadata = { title: 'واجهة السواق — مضمونة', robots: { index: false, follow: false } }

export default function DriverPage() {
  return <DriverClient />
}
`)
writeFileSync(ROOT + 'app/map/page.tsx', `import Link from 'next/link'
import MapClient from '@/components/sharm/MapClient'
import { getBoot, getFares, getUsdRate } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'خريطة شرم الشيخ — مضمونة' }

export default async function MapPage() {
  const [boot, fares, usdRate] = await Promise.all([getBoot(), getFares(), getUsdRate()])
  if (!boot) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 p-8 text-center">
        <p>الخريطة مش متاحة دلوقتي. جرّب تاني بعد شوية.</p>
        <Link href="/" className="font-bold text-[#2B4521] underline">مضمونة</Link>
      </main>
    )
  }
  return <MapClient boot={boot} usdRate={usdRate} minUsd={fares.shop_trip_fee_usd || 5} />
}
`)
for (const d of ['mart', 'pharmacy']) patch(`app/${d}/page.tsx`, [
  ["import { getBoot } from '@/lib/sharm'", "import { getBoot, getFares } from '@/lib/sharm'"],
  ['  const boot = await getBoot()', '  const [boot, fares] = await Promise.all([getBoot(), getFares()])'],
  ['<MartClient boot={boot} ', '<MartClient boot={boot} fares={fares} '],
])

// ── map: the ride button ──
patch('components/sharm/MapClient.tsx', [
  ["import { useLang } from './useLang'", "import { useLang } from './useLang'\nimport RideSheet from './RideSheet'"],
  ['export default function MapClient({ boot }: { boot: Boot }) {', 'export default function MapClient({ boot, usdRate, minUsd }: { boot: Boot; usdRate: number | null; minUsd: number }) {'],
  ['  const [sel, setSel] = useState<Place | null>(null)', '  const [sel, setSel] = useState<Place | null>(null)\n  const [rideFor, setRideFor] = useState<Place | null>(null)'],
  [`            {['ride', 'review', 'upload'].map((k) => (`,
   `            <button onClick={() => { setRideFor(sel); setSel(null) }} className="flex h-[50px] items-center justify-center gap-2 rounded-xl bg-[#FA8125] px-2 text-center text-sm font-bold text-[#16201A]">
              {t('ride')} · {t('from_fee').replace('{n}', String(minUsd))}
            </button>
            {['review', 'upload'].map((k) => (`],
])
{
  let s = read('components/sharm/MapClient.tsx')
  const tail = '    </div>\n  )\n}'
  const i = s.lastIndexOf(tail)
  if (i < 0) { ok = false; console.log('ANCHOR MISSING in MapClient tail') }
  else s = s.slice(0, i) + '      {rideFor && <RideSheet boot={boot} lang={lang} t={t} place={rideFor} usdRate={usdRate} minUsd={minUsd} onClose={() => setRideFor(null)} />}\n' + s.slice(i)
  writeFileSync(ROOT + 'components/sharm/MapClient.tsx', s)
}

// ── mart: delivery in checkout and after ordering ──
patch('components/sharm/MartClient.tsx', [
  ["import { sharmDb, pick, type Boot, type I18n } from '@/lib/sharm'", "import { sharmDb, pick, haversine, type Boot, type I18n } from '@/lib/sharm'"],
  ["export default function MartClient({ boot, kind, service }: { boot: Boot; kind: 'supermarket' | 'pharmacy'; service: string }) {",
   "export default function MartClient({ boot, kind, service, fares }: { boot: Boot; kind: 'supermarket' | 'pharmacy'; service: string; fares: Record<string, number> }) {"],
  ['  const [order, setOrder] = useState<any>(null)',
   "  const [order, setOrder] = useState<any>(null)\n  const [info, setInfo] = useState<any>(null) // بيانات المحل ومنها طريقة التوصيل\n  const [offer, setOffer] = useState('')\n  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null)"],
  ['    setMenu(((data as any)?.categories as Category[]) || [])', '    setMenu(((data as any)?.categories as Category[]) || [])\n    setInfo((data as any)?.store || null)'],
  ['  const setQty = (id: string, q: number) =>',
   `  const madmona = info?.delivery_mode === 'madmona'
  const fee = madmona ? Number(offer) || 0 : Number(info?.delivery_fee || 0)
  const grand = total + fee
  const km = loc && info?.lat != null && info?.lng != null ? haversine(loc.lat, loc.lng, info.lat, info.lng) : null
  const ref = km != null && fares.taxi_flag_egp ? Math.round(fares.taxi_flag_egp + (fares.taxi_per_km_egp || 0) * km) : null
  const locate = () => navigator.geolocation?.getCurrentPosition((p) => setLoc({ lat: p.coords.latitude, lng: p.coords.longitude }), () => {}, { enableHighAccuracy: true, timeout: 15000 })
  const setQty = (id: string, q: number) =>`],
  ['      p_name: form.name, p_phone: form.phone, p_hotel: form.hotel, p_room: form.room, p_notes: form.notes, p_lang: lang,',
   '      p_name: form.name, p_phone: form.phone, p_hotel: form.hotel, p_room: form.room, p_notes: form.notes, p_lang: lang,\n      p_delivery_offer: madmona ? fee : null, p_lat: loc?.lat ?? null, p_lng: loc?.lng ?? null,'],
  ["m.includes('store_closed') ? t('closed_now') : t('err_generic')", "m.includes('delivery_offer_required') ? t('err_offer_low') : m.includes('store_closed') ? t('closed_now') : t('err_generic')"],
  ['    const id = setInterval(tick, 15000)', '    const id = setInterval(tick, 8000)'],
  ["  const back = () => {",
   `  const acceptOffer = async (offerId: string) => {
    await sharmDb.rpc('sharm_ride_accept_offer', { p_ride: order.ride.id, p_offer: offerId })
    const { data } = await sharmDb.rpc('sharm_order', { p_id: order.id })
    if (data) setOrder((o: any) => ({ ...o, ...(data as any) }))
  }
  const back = () => {`],
  ['  const canOrder = lines.length > 0 && form.name.trim() && form.phone.trim() && !busy', '  const canOrder = lines.length > 0 && form.name.trim() && form.phone.trim() && !busy && (!madmona || fee > 0)'],
  [`            <div className="mt-2 flex items-center justify-between border-t border-[#E4E7E2] pt-2 text-base font-bold"><span>{t('total')}</span><span>{money(total)}</span></div>
            <p className="mt-1 text-xs text-[#55605A]">{t('fee_note')}</p>
          </section>`,
   `            <div className="mt-2 flex items-center justify-between border-t border-[#E4E7E2] pt-2 text-sm"><span>{madmona ? t('delivery') : t('delivery_store')}</span><span className="font-semibold">{fee > 0 ? money(fee) : '—'}</span></div>
            <div className="mt-1 flex items-center justify-between text-base font-bold"><span>{t('total')}</span><span>{money(grand)}</span></div>
          </section>
          {madmona && (
            <section className="flex flex-col gap-2.5 rounded-2xl bg-white p-4">
              <p className="text-sm font-semibold leading-6">{t('delivery_madmona')}</p>
              <input value={offer} onChange={(e) => setOffer(e.target.value.replace(/[^0-9.]/g, ''))} placeholder={\`\${t('offer_delivery')} (\${t('egp')})\`} aria-label={t('offer_delivery')} inputMode="decimal" dir="ltr" className={INPUT} />
              <div className="flex items-center justify-between gap-2 text-xs text-[#55605A]">
                <span>{ref != null ? \`\${t('ref_fare')}: \${money(ref)}\` : ''}</span>
                <button type="button" onClick={locate} className="h-10 shrink-0 rounded-full bg-[#F1F5EE] px-4 text-[13px] font-bold text-[#2B4521]">{loc ? t('location_set') : t('use_location')}</button>
              </div>
              <p className="text-xs leading-5 text-[#55605A]">{t('driver_pays_note')}</p>
            </section>
          )}`],
  ["{busy ? t('sending') : `${t('place_order')} · ${money(total)}`}", "{busy ? t('sending') : `${t('place_order')} · ${money(grand)}`}"],
  [`            <div className="mt-1 text-xs text-[#55605A]">{t('cod')} · {t('fee_note')}</div>`,
   `            <div className="mt-1 text-xs text-[#55605A]">{t('cod')}</div>
            {order.ride && (
              <div className="mt-3 border-t border-[#E4E7E2] pt-3">
                <div className="text-xs text-[#55605A]">{t('delivery')}</div>
                <div className="text-sm font-bold">{t(\`rs_\${order.ride.status}\`)}</div>
                {order.ride.driver && <div className="mt-1 text-sm">{t('driver')}: {pick(order.ride.driver.name, lang)} · <a href={\`tel:\${order.ride.driver.phone}\`} dir="ltr" className="font-bold text-[#2B4521] underline">{order.ride.driver.phone}</a></div>}
                {order.ride.status === 'searching' && order.ride.offers?.length > 0 && (
                  <div className="mt-2 flex flex-col gap-2">
                    <div className="text-xs font-bold text-[#3F4A43]">{t('driver_offers')}</div>
                    {order.ride.offers.map((f: any) => (
                      <div key={f.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F5F0] p-2.5">
                        <span className="text-sm">{pick(f.driver, lang)} · <b>{money(f.fare)}</b></span>
                        <button onClick={() => acceptOffer(f.id)} className="h-10 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white">{t('accept')}</button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}`],
])

// ── store: delivery settings and Madmona-delivered orders ──
patch('components/sharm/StoreClient.tsx', [
  ['  const shown = useMemo(() => {',
   `  const setDelivery = async (mode: string, feeVal: number) => {
    const { error } = await db.rpc('sharm_store_set_delivery', { p_provider: sid, p_mode: mode, p_fee: feeVal })
    if (error) setErr(error.message); else loadMe()
  }
  const shown = useMemo(() => {`],
  ['      <div className="flex gap-1 rounded-2xl bg-[#E9E9E2] p-1">',
   `      <div className={\`\${CARD} flex flex-col gap-2\`}>
        <div className="text-sm font-bold">التوصيل</div>
        <div className="flex gap-2">
          <button onClick={() => setDelivery('store', Number(store?.delivery_fee || 0))} className={\`h-12 flex-1 rounded-xl border-2 text-sm font-bold \${store?.delivery_mode === 'store' ? 'border-[#2B4521] bg-[#F1F5EE]' : 'border-[#E4E7E2] bg-white'}\`}>توصيلي أنا بسعري</button>
          <button onClick={() => setDelivery('madmona', 0)} className={\`h-12 flex-1 rounded-xl border-2 text-sm font-bold \${store?.delivery_mode === 'madmona' ? 'border-[#2B4521] bg-[#F1F5EE]' : 'border-[#E4E7E2] bg-white'}\`}>توصيل مضمونة بالسواقين</button>
        </div>
        {store?.delivery_mode === 'store' ? (
          <form onSubmit={(e) => { e.preventDefault(); setDelivery('store', Number((e.currentTarget.elements.namedItem('fee') as HTMLInputElement).value.replace(',', '.')) || 0) }} className="flex items-center gap-2">
            <span className="text-sm">سعر التوصيل</span>
            <input name="fee" key={String(store.delivery_fee)} defaultValue={String(store.delivery_fee)} inputMode="decimal" dir="ltr" aria-label="سعر التوصيل" className="h-11 w-24 rounded-xl border border-[#C9CFC6] px-2 text-center text-[15px] font-bold outline-none" />
            <span className="text-sm">ج</span>
            <button className="h-11 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white">احفظ</button>
          </form>
        ) : (
          <p className="text-xs leading-5 text-[#55605A]">الزبون بيعرض سعر التوصيل. بعد ما تقبل الطلب، سواق مسجل في مضمونة بييجي يدفعلك قيمة الأوردر كاش وياخده للزبون.</p>
        )}
      </div>

      <div className="flex gap-1 rounded-2xl bg-[#E9E9E2] p-1">`],
  [`              <div className="flex items-center justify-between text-sm"><span>نسبة مضمونة</span><span className="font-bold text-[#3F4A43]">{money(o.commission)}</span></div>`,
   `              <div className="flex items-center justify-between text-sm"><span>نسبة مضمونة</span><span className="font-bold text-[#3F4A43]">{money(o.commission)}</span></div>
              <div className="flex items-center justify-between text-sm"><span>{o.delivery_mode === 'madmona' ? 'التوصيل: سواق مضمونة' : 'التوصيل: توصيلك'}</span><span className="font-bold text-[#3F4A43]">{money(o.delivery_fee)}</span></div>
              {o.delivery_mode === 'madmona' && o.status !== 'new' && (
                <div className="rounded-xl bg-[#F1F5EE] px-3 py-2 text-sm font-semibold text-[#2B4521]">
                  {!o.ride || o.ride.status === 'searching' ? 'بندوّر على سواق. السواق هيدفعلك قيمة الأوردر كاش لما ييجي.' : \`السواق: \${pick(o.ride.driver, 'ar')}\${o.ride.driver_phone ? ' · ' + o.ride.driver_phone : ''}\`}
                </div>
              )}`],
  [`              {o.status === 'accepted' && <div className="mt-1 flex gap-2"><button onClick={() => setStatus(o.id, 'on_the_way')} className={YES}>خرج للتوصيل</button><button onClick={() => setStatus(o.id, 'cancelled')} className={NO}>الغِ</button></div>}
              {o.status === 'on_the_way' && <div className="mt-1 flex gap-2"><button onClick={() => setStatus(o.id, 'delivered')} className={YES}>اتسلّم وحصّلت الكاش</button></div>}`,
   `              {o.status === 'accepted' && o.delivery_mode !== 'madmona' && <div className="mt-1 flex gap-2"><button onClick={() => setStatus(o.id, 'on_the_way')} className={YES}>خرج للتوصيل</button><button onClick={() => setStatus(o.id, 'cancelled')} className={NO}>الغِ</button></div>}
              {o.status === 'accepted' && o.delivery_mode === 'madmona' && <div className="mt-1 flex gap-2"><button onClick={() => setStatus(o.id, 'cancelled')} className={NO}>الغِ الطلب</button></div>}
              {o.status === 'on_the_way' && o.delivery_mode !== 'madmona' && <div className="mt-1 flex gap-2"><button onClick={() => setStatus(o.id, 'delivered')} className={YES}>اتسلّم وحصّلت الكاش</button></div>}`],
])

// ── admin: drivers can be added too ──
patch('components/sharm/AdminClient.tsx', [
  ['<option value="supermarket">سوبرماركت</option><option value="pharmacy">صيدلية</option>', '<option value="supermarket">سوبرماركت</option><option value="pharmacy">صيدلية</option><option value="driver">سواق</option>'],
  ['<h2 className="text-base font-bold">ضيف سوبرماركت أو صيدلية</h2>', '<h2 className="text-base font-bold">ضيف محل أو سواق</h2>'],
  ['صاحب المحل بيدخل من <span dir="ltr">madmonacairo.com/store</span> بإيميل جوجل المسجل هنا.', 'صاحب المحل بيدخل من <span dir="ltr">madmonacairo.com/store</span> والسواق من <span dir="ltr">madmonacairo.com/driver</span> بإيميل جوجل المسجل هنا.'],
])
console.log('all anchors ok:', ok)
