'use client'

// كروت تفاصيل الطلب والمشوار والحجز للزبون. نفس الكارت بيظهر في «طلباتي» وبعد الطلب مباشرة:
// الحالة بخطواتها، الأصناف والأسعار، عنوان التوصيل، بيانات السواق وعربيته، خريطة التتبّع، وأزرار الاتصال والإلغاء.
import { useState } from 'react'
import { Phone, ChevronDown, ShoppingBag, CarFront, CalendarDays, MapPin, Banknote } from 'lucide-react'
import { sharmDb, pick } from '@/lib/sharm'
import TrackMap from './TrackMap'
import { Avatar } from './Avatar'
import { isActive, statusText } from './my'

type T = (k: string) => string
type Fx = { eq: (amount: number | null | undefined, from?: string) => string }
type Common = { t: T; lang: string; fx: Fx; onChange: () => void; open?: boolean }

const num = (v: any) => Number(v || 0).toFixed(2).replace(/\.00$/, '')
const cur = (c: string | undefined, t: T) => (c === 'USD' ? t('usd') : t('egp'))
const nameOf = (x: any, lang: string) => (!x ? '' : typeof x.name === 'string' ? x.name : pick(x.name, lang))
const addr = (d: any) => [d?.hotel, d?.room].filter(Boolean).join(' · ')
const when = (iso: string | undefined, lang: string) => {
  if (!iso) return ''
  try { return new Date(iso).toLocaleString(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) } catch { return '' }
}
const push = (kind: string, id: string) => fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind, id }) }).catch(() => {})
const CALL = 'flex h-12 items-center justify-center gap-2 rounded-xl bg-[#2B4521] text-sm font-bold text-white'

function Badge({ kind, status, text }: { kind: 'order' | 'ride' | 'rental'; status: string; text: string }) {
  const bad = ['cancelled', 'rejected', 'returned', 'returning'].includes(status)
  const cls = bad ? 'bg-[#FBE3E3] text-[#8A1C1C]' : isActive(kind, status) ? 'bg-[#FDE7D3] text-[#7A3A05]' : 'bg-[#E2EEDB] text-[#2B4521]'
  return <span data-status={status} className={`rounded-full px-2.5 py-0.5 text-xs font-bold leading-5 ${cls}`}>{text}</span>
}

/** خطوات الطلب: اللي خلص أخضر، والحالية برتقالي. */
function Steps({ labels, at }: { labels: string[]; at: number }) {
  return (
    <ol className="mt-3 grid" style={{ gridTemplateColumns: `repeat(${labels.length}, minmax(0, 1fr))` }}>
      {labels.map((l, i) => (
        <li key={i} aria-current={i === at ? 'step' : undefined} className="relative flex flex-col items-center gap-1 text-center">
          {i > 0 && <span className={`absolute end-1/2 top-[9px] h-[3px] w-full -translate-y-1/2 ${i <= at ? 'bg-[#2B4521]' : 'bg-[#DDE1DA]'}`} aria-hidden />}
          <span className={`relative z-[1] h-[18px] w-[18px] rounded-full border-[3px] ${i < at ? 'border-[#2B4521] bg-[#2B4521]' : i === at ? 'border-[#FA8125] bg-white' : 'border-[#DDE1DA] bg-white'}`} aria-hidden />
          <span className={`text-[11px] leading-4 ${i === at ? 'font-bold text-[#16201A]' : i < at ? 'font-semibold text-[#2B4521]' : 'text-[#6B746E]'}`}>{l}</span>
        </li>
      ))}
    </ol>
  )
}

function Head({ Icon, title, sub, badge, open, toggle }: { Icon: any; title: string; sub: string; badge: React.ReactNode; open: boolean; toggle?: () => void }) {
  const inner = (
    <>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#EEF3EA] text-[#2B4521]"><Icon size={22} aria-hidden /></span>
      <span className="min-w-0 flex-1 text-start">
        <span className="block truncate text-[15px] font-bold leading-6">{title}</span>
        <span className="block truncate text-xs text-[#55605A]" dir="auto">{sub}</span>
        <span className="mt-1 block">{badge}</span>
      </span>
      {toggle && <ChevronDown size={20} className={`mt-1 shrink-0 text-[#55605A] transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />}
    </>
  )
  return toggle
    ? <button onClick={toggle} aria-expanded={open} className="flex w-full items-start gap-3 p-4">{inner}</button>
    : <div className="flex items-start gap-3 p-4">{inner}</div>
}

/** السواق والخريطة والعروض: جزء مشترك بين المشوار وتوصيل الطلب. */
function RideBlock({ ride, t, lang, onChange, step }: { ride: any; t: T; lang: string; onChange: () => void; step: number }) {
  const [busy, setBusy] = useState(false)
  const run = async (fn: () => PromiseLike<any>) => { setBusy(true); try { await fn() } finally { setBusy(false); onChange() } }
  const raise = () => run(async () => {
    await sharmDb.rpc('sharm_ride_raise_offer', { p_ride: ride.id, p_fare: Number(ride.offered_fare) + step })
    push('ride', ride.id)
  })
  const accept = (offer: string) => run(() => sharmDb.rpc('sharm_ride_accept_offer', { p_ride: ride.id, p_offer: offer }))
  const dr = ride.driver
  const car = dr?.car ? [dr.car.make, dr.car.model, dr.car.color].filter(Boolean).join(' · ') : ''
  const dead = ['cancelled', 'done', 'returned'].includes(ride.status)
  return (
    <div className="flex flex-col gap-2.5">
      {dr && (
        <div data-driver className="rounded-2xl bg-[#F6F5F0] p-3.5">
          <div className="flex items-center gap-3">
            <Avatar name={pick(dr.name, lang)} path={dr.avatar} size={48} />
            <div className="min-w-0 flex-1">
              <div className="text-xs text-[#55605A]">{t('driver')}</div>
              <div className="truncate text-[15px] font-bold">{pick(dr.name, lang)}</div>
              {car && <div className="truncate text-xs text-[#3F4A43]">{car}</div>}
            </div>
            {dr.car?.plate && <span dir="ltr" className="shrink-0 rounded-lg border-2 border-[#16201A] bg-white px-2 py-1 text-sm font-bold tracking-wider">{dr.car.plate}</span>}
          </div>
          {dr.phone && !dead && <a href={`tel:${dr.phone}`} className={`${CALL} mt-3`}><Phone size={17} aria-hidden />{t('call_driver')} · <span dir="ltr">{dr.phone}</span></a>}
        </div>
      )}
      {!dead && <TrackMap driver={dr} from={ride.pickup} to={ride.dropoff} status={ride.status} t={t} toStore={!!ride.order_id} />}
      {ride.status === 'searching' && (
        <>
          {ride.no_driver && <p className="rounded-xl bg-[#FDE7D3] px-3 py-2 text-xs font-bold leading-5 text-[#7A3A05]">{t('no_driver')}</p>}
          {ride.offers?.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="text-xs font-bold text-[#3F4A43]">{t('driver_offers')}</div>
              {ride.offers.map((f: any) => (
                <div key={f.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F5F0] p-2.5">
                  <span className="text-sm">{pick(f.driver, lang)} · <b dir="ltr">{num(f.fare)} {cur(ride.currency, t)}</b></span>
                  <button onClick={() => accept(f.id)} disabled={busy} className="h-11 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white disabled:opacity-60">{t('accept')}</button>
                </div>
              ))}
            </div>
          )}
          <button onClick={raise} disabled={busy} className="h-12 rounded-xl border border-[#2B4521] text-sm font-bold text-[#2B4521] disabled:opacity-60">{t('raise_offer')} · <span dir="ltr">{num(Number(ride.offered_fare) + step)} {cur(ride.currency, t)}</span></button>
        </>
      )}
    </div>
  )
}

const ORDER_STEP: Record<string, number> = { new: 0, accepted: 1, on_the_way: 2, delivered: 3 }
const RIDE_STEP: Record<string, number> = { searching: 0, accepted: 1, started: 2, done: 3 }

export function OrderCard({ o, t, lang, fx, onChange, open: forced }: Common & { o: any }) {
  const active = isActive('order', o.status)
  const [open, setOpen] = useState(forced ?? active)
  const show = forced || open
  const money = (n: any) => `${num(n)} ${t('egp')}`
  const cancel = async () => { await sharmDb.rpc('sharm_order_cancel', { p_id: o.id }); onChange() }
  const canCancel = o.status === 'new' || (o.status === 'accepted' && o.ride?.status === 'searching')
  const byStore = o.delivery_mode === 'store' && ['accepted', 'on_the_way'].includes(o.status)
  const to = addr(o.delivery)
  return (
    <article data-order={o.id} className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_6px_rgba(22,32,26,.08)]">
      <Head Icon={ShoppingBag} title={pick(o.store, lang) || t('kind_order')} sub={`#${o.code || ''}${o.created_at ? ` · ${when(o.created_at, lang)}` : ''}`}
        badge={<Badge kind="order" status={o.status} text={statusText('order', o, t)} />} open={show} toggle={forced ? undefined : () => setOpen(!open)} />
      {show && (
        <div className="flex flex-col gap-3 border-t border-[#EEF0EC] p-4 pt-1">
          {o.status in ORDER_STEP && <Steps labels={[t('stp_sent'), t('stp_prep'), t('stp_way'), t('stp_done')]} at={ORDER_STEP[o.status]} />}
          {o.ride && o.ride.status !== 'cancelled' && <RideBlock ride={o.ride} t={t} lang={lang} onChange={onChange} step={10} />}
          {byStore && <TrackMap driver={o.courier} from={o.store_at} to={o.delivery} status={o.courier ? 'started' : undefined} t={t} note={o.courier && o.delivery?.lat != null ? undefined : t('trk_store_delivers')} etaKey="trk_courier" icon="🛵" />}
          {o.items?.length > 0 && (
            <div>
              <div className="text-xs font-bold text-[#3F4A43]">{t('order_items')}</div>
              <ul className="mt-1 divide-y divide-[#EEF0EC]">
                {o.items.map((i: any, n: number) => (
                  <li key={n} className="flex items-start justify-between gap-3 py-1.5 text-sm">
                    <span className="min-w-0 flex-1">{`${pick(i.title?.brand, lang)} ${pick(i.title?.name, lang)}`.trim()} <span className="text-[#55605A]">{i.title?.size}</span> × {i.qty}</span>
                    <span className="whitespace-nowrap font-semibold">{money(Number(i.qty) * Number(i.unit_price))}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          <div className="rounded-xl bg-[#F6F5F0] px-3.5 py-2.5 text-sm">
            {Number(o.delivery_fee) > 0 && <div className="flex justify-between"><span>{t('delivery')}</span><span className="font-semibold">{money(o.delivery_fee)}</span></div>}
            <div className="flex justify-between text-base font-bold"><span>{t('total')}</span><span data-total>{money(o.total)}</span></div>
            {fx.eq(o.total) && <div className="text-end text-xs text-[#55605A]">{fx.eq(o.total)}</div>}
            {Number(o.paid_voucher) > 0 && (
              <>
                <div className="flex justify-between text-[#2B4521]"><span>{t('paid_by_voucher')}</span><span className="font-semibold">− {money(o.paid_voucher)}</span></div>
                <div className="flex justify-between text-base font-bold"><span>{t('cash_due')}</span><span data-cash-due>{money(o.cash_due)}</span></div>
              </>
            )}
            <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#3F4A43]"><Banknote size={15} aria-hidden />{t('cod')}</div>
          </div>
          {to && <div className="flex items-start gap-2 text-sm"><MapPin size={17} className="mt-0.5 shrink-0 text-[#2B4521]" aria-hidden /><span><span className="block text-xs text-[#55605A]">{t('deliver_to')}</span><b>{to}</b></span></div>}
          {o.notes && <p className="rounded-xl bg-[#F6F5F0] px-3.5 py-2 text-sm leading-6">{o.notes}</p>}
          {o.store_phone && active && <a href={`tel:${o.store_phone}`} className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#2B4521] text-sm font-bold text-[#2B4521]"><Phone size={17} aria-hidden />{t('call_store')} · <span dir="ltr">{o.store_phone}</span></a>}
          {canCancel && <button onClick={cancel} className="h-12 rounded-xl border border-[#C9CFC6] text-sm font-bold text-[#8A1C1C]">{t('cancel_order')}</button>}
        </div>
      )}
    </article>
  )
}

export function RideCard({ r, t, lang, fx, onChange, open: forced }: Common & { r: any }) {
  const active = isActive('ride', r.status)
  const [open, setOpen] = useState(forced ?? active)
  const show = forced || open
  const fare = r.final_fare ?? r.offered_fare
  const cancel = async () => { await sharmDb.rpc('sharm_ride_cancel', { p_ride: r.id }); onChange() }
  const from = nameOf(r.pickup, lang)
  return (
    <article data-ride={r.id} className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_6px_rgba(22,32,26,.08)]">
      <Head Icon={CarFront} title={nameOf(r.dropoff, lang) || t('kind_ride')} sub={`#${r.code || ''}${r.created_at ? ` · ${when(r.created_at, lang)}` : ''}`}
        badge={<Badge kind="ride" status={r.status} text={statusText('ride', r, t)} />} open={show} toggle={forced ? undefined : () => setOpen(!open)} />
      {show && (
        <div className="flex flex-col gap-3 border-t border-[#EEF0EC] p-4 pt-1">
          {r.status in RIDE_STEP && <Steps labels={[t('stp_search'), t('stp_coming'), t('stp_trip'), t('stp_arrived')]} at={RIDE_STEP[r.status]} />}
          <RideBlock ride={r} t={t} lang={lang} onChange={onChange} step={r.currency === 'USD' ? 1 : 10} />
          <div className="rounded-xl bg-[#F6F5F0] px-3.5 py-2.5 text-sm">
            {from && <div className="flex justify-between gap-3"><span className="shrink-0 text-[#55605A]">{t('from_place')}</span><b className="truncate">{from}</b></div>}
            <div className="flex justify-between gap-3"><span className="shrink-0 text-[#55605A]">{t('going_to')}</span><b className="truncate">{nameOf(r.dropoff, lang)}</b></div>
            <div className="mt-1 flex justify-between text-base font-bold"><span>{t('fare')}</span><span dir="ltr" data-total>{num(fare)} {cur(r.currency, t)}</span></div>
            {fx.eq(fare, r.currency) && <div className="text-end text-xs text-[#55605A]">{fx.eq(fare, r.currency)}</div>}
            <div className="mt-1 flex items-center gap-1.5 text-xs font-semibold text-[#3F4A43]"><Banknote size={15} aria-hidden />{t('pay_driver')}</div>
          </div>
          {r.status === 'searching' && <button onClick={cancel} className="h-12 rounded-xl border border-[#C9CFC6] text-sm font-bold text-[#8A1C1C]">{t('cancel')}</button>}
        </div>
      )}
    </article>
  )
}

export function RentalCard({ b, t, lang, fx, onChange }: Common & { b: any }) {
  const active = isActive('rental', b.status)
  const [open, setOpen] = useState(active)
  const sym = b.currency === 'USD' ? '$' : b.currency === 'EUR' ? '€' : t('egp')
  const cancel = async () => {
    let phone = ''
    try { phone = JSON.parse(localStorage.getItem('sharm_customer') || 'null')?.phone || '' } catch {}
    await sharmDb.rpc('sharm_rental_cancel', { p_id: b.id, p_phone: phone }); onChange()
  }
  return (
    <article data-rental={b.id} className="overflow-hidden rounded-2xl bg-white shadow-[0_1px_6px_rgba(22,32,26,.08)]">
      <Head Icon={CalendarDays} title={b.title || t('kind_booking')} sub={`#${b.code || ''} · ${b.from}${b.to && b.to !== b.from ? ` → ${b.to}` : ''}`}
        badge={<Badge kind="rental" status={b.status} text={statusText('rental', b, t)} />} open={open} toggle={() => setOpen(!open)} />
      {open && (
        <div className="flex flex-col gap-3 border-t border-[#EEF0EC] p-4">
          <div className="rounded-xl bg-[#F6F5F0] px-3.5 py-2.5 text-sm">
            <div className="flex justify-between text-base font-bold"><span>{t('total')}</span><span dir="ltr">{num(b.total)} {sym}</span></div>
            {fx.eq(b.total, b.currency) && <div className="text-end text-xs text-[#55605A]">{fx.eq(b.total, b.currency)}</div>}
            <div className="mt-1 text-xs font-semibold text-[#3F4A43]">{t('pay_arrival')}</div>
          </div>
          {b.status === 'new' && <p className="text-xs leading-5 text-[#55605A]">{t('book_wait')}</p>}
          {b.by?.phone && <a href={`tel:${b.by.phone}`} className={CALL}><Phone size={17} aria-hidden />{t('contact_owner')} · <span dir="ltr">{b.by.phone}</span></a>}
          {active && <button onClick={cancel} className="h-12 rounded-xl border border-[#C9CFC6] text-sm font-bold text-[#8A1C1C]">{t('cancel')}</button>}
        </div>
      )}
    </article>
  )
}
