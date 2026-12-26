'use client'

// الماركت والصيدلية للزبون: اختار محل → املى السلة → اطلب كاش عند الاستلام → تابع حالة الطلب.
// من غير حساب: الاسم ورقم الموبايل والفندق بس. كل النصوص والأصناف والأسعار من القاعدة.
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { ArrowRight, Globe, Minus, Plus, ShoppingBag, Store, Banknote } from 'lucide-react'
import { sharmDb, pick, haversine, type Boot, type I18n } from '@/lib/sharm'
import { useLang } from './useLang'
import { useMoney } from './useMoney'
import { attachRef } from './ref'
import NotifyMe from './NotifyMe'
import TrackMap from './TrackMap'
import { Avatar } from './Avatar'

type Product = { id: string; brand?: I18n; name: I18n; size?: string; rx?: boolean; price: number; img?: string }
type Category = { id: string; name: I18n; products: Product[] }
type StoreRow = { id: string; name: I18n; is_available: boolean; products: number }

const INPUT = 'h-12 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none'
const SAVED = 'sharm_customer'

export default function MartClient({ boot, kind, service, fares }: { boot: Boot; kind: 'supermarket' | 'pharmacy'; service: string; fares: Record<string, number> }) {
  const { lang, setLang, t } = useLang(boot)
  const title = pick(boot.services.find((s) => s.code === service)?.name, lang)
  const [stores, setStores] = useState<StoreRow[] | null>(null)
  const [store, setStore] = useState<StoreRow | null>(null)
  const [menu, setMenu] = useState<Category[] | null>(null)
  const [cart, setCart] = useState<Record<string, number>>({})
  const [step, setStep] = useState<'stores' | 'menu' | 'checkout' | 'done'>('stores')
  const [form, setForm] = useState({ name: '', phone: '', hotel: '', room: '', notes: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [order, setOrder] = useState<any>(null)
  const fx = useMoney(lang)
  const [info, setInfo] = useState<any>(null) // بيانات المحل ومنها طريقة التوصيل
  const [offer, setOffer] = useState('')
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null)

  useEffect(() => {
    sharmDb.rpc('sharm_stores', { p_kind: kind }).then(({ data }) => setStores((data as StoreRow[]) || []))
    try { const s = JSON.parse(localStorage.getItem(SAVED) || 'null'); if (s) setForm((f) => ({ ...f, ...s, notes: '' })) } catch {}
  }, [kind])

  const openStore = async (s: StoreRow) => {
    setStore(s); setMenu(null); setCart({}); setStep('menu')
    const { data } = await sharmDb.rpc('sharm_store_menu', { p_provider: s.id })
    setMenu(((data as any)?.categories as Category[]) || [])
    setInfo((data as any)?.store || null)
  }

  const all = useMemo(() => (menu || []).flatMap((c) => c.products), [menu])
  const lines = useMemo(() => all.filter((p) => cart[p.id]).map((p) => ({ p, qty: cart[p.id] })), [all, cart])
  const count = lines.reduce((a, l) => a + l.qty, 0)
  const total = lines.reduce((a, l) => a + l.qty * Number(l.p.price), 0)
  const madmona = info?.delivery_mode === 'madmona'
  const fee = madmona ? Number(offer) || 0 : Number(info?.delivery_fee || 0)
  const grand = total + fee
  const km = loc && info?.lat != null && info?.lng != null ? haversine(loc.lat, loc.lng, info.lat, info.lng) : null
  const ref = km != null && fares.taxi_flag_egp ? Math.round(fares.taxi_flag_egp + (fares.taxi_per_km_egp || 0) * km) : null
  const locate = () => navigator.geolocation?.getCurrentPosition((p) => setLoc({ lat: p.coords.latitude, lng: p.coords.longitude }), () => {}, { enableHighAccuracy: true, timeout: 15000 })
  const setQty = (id: string, q: number) => setCart((c) => { const n = { ...c }; if (q <= 0) delete n[id]; else n[id] = Math.min(q, 50); return n })
  const label = (p: { brand?: I18n; name: I18n }) => `${pick(p.brand, lang)} ${pick(p.name, lang)}`.trim()
  const money = (n: number) => `${Number(n).toFixed(2).replace(/\.00$/, '')} ${t('egp')}`

  const place = async () => {
    if (!store) return
    setBusy(true); setErr('')
    const { data, error } = await sharmDb.rpc('sharm_place_order', {
      p_provider: store.id, p_items: lines.map((l) => ({ id: l.p.id, qty: l.qty })),
      p_name: form.name, p_phone: form.phone, p_hotel: form.hotel, p_room: form.room, p_notes: form.notes, p_lang: lang,
      p_delivery_offer: madmona ? fee : null, p_lat: loc?.lat ?? null, p_lng: loc?.lng ?? null,
    })
    setBusy(false)
    if (error) {
      const m = error.message || ''
      setErr(m.includes('too_many_orders') ? t('err_too_many') : m.includes('phone_invalid') ? t('err_phone') : m.includes('delivery_offer_required') ? t('err_offer_low') : m.includes('store_closed') ? t('closed_now') : t('err_generic'))
      return
    }
    try { localStorage.setItem(SAVED, JSON.stringify({ name: form.name, phone: form.phone, hotel: form.hotel, room: form.room })) } catch {}
    fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'order', id: (data as any).id }) }).catch(() => {})
    attachRef(form.phone)
    setOrder({ ...(data as any), status: 'new' }); setCart({}); setStep('done')
  }

  // متابعة حالة الطلب
  useEffect(() => {
    if (step !== 'done' || !order?.id) return
    const tick = () => sharmDb.rpc('sharm_order', { p_id: order.id }).then(({ data }) => { if (data) setOrder((o: any) => ({ ...o, ...(data as any) })) })
    tick()
    const id = setInterval(tick, 8000)
    return () => clearInterval(id)
  }, [step, order?.id])

  const refresh = async () => {
    const { data } = await sharmDb.rpc('sharm_order', { p_id: order.id })
    if (data) setOrder((o: any) => ({ ...o, ...(data as any) }))
  }
  const raise = async () => {
    await sharmDb.rpc('sharm_ride_raise_offer', { p_ride: order.ride.id, p_fare: Number(order.ride.offered_fare) + 10 })
    fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'ride', id: order.ride.id }) }).catch(() => {})
    refresh()
  }
  const cancelOrder = async () => { await sharmDb.rpc('sharm_order_cancel', { p_id: order.id }); refresh() }
  const acceptOffer = async (offerId: string) => {
    await sharmDb.rpc('sharm_ride_accept_offer', { p_ride: order.ride.id, p_offer: offerId })
    const { data } = await sharmDb.rpc('sharm_order', { p_id: order.id })
    if (data) setOrder((o: any) => ({ ...o, ...(data as any) }))
  }
  const back = () => { setErr(''); if (step === 'checkout') setStep('menu'); else if (step === 'menu') { setStep('stores'); setStore(null) } }
  const canOrder = lines.length > 0 && form.name.trim() && form.phone.trim() && !busy && (!madmona || fee > 0)

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col bg-[#F6F5F0] text-[#16201A]">
      <header className="flex items-center gap-3 bg-[#2B4521] px-3 py-2.5 text-white">
        {step === 'stores' || step === 'done'
          ? <Link href="/" aria-label={t('nav_home')}><img src="/madmona-logo.png" alt="" width={40} height={40} className="rounded-xl" /></Link>
          : <button onClick={back} aria-label={t('back')} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15"><ArrowRight size={20} className="ltr:rotate-180" aria-hidden /></button>}
        <div className="min-w-0 flex-1">
          <div className="truncate text-base font-bold">{store && step !== 'stores' ? pick(store.name, lang) : title}</div>
          {boot.soft_opening && <span className="inline-block rounded-full bg-[#FA8125] px-2.5 text-[11px] font-bold leading-5 text-[#16201A]">{t('soft')}</span>}
        </div>
        <label className="flex h-10 items-center gap-1 rounded-xl bg-white px-2 text-[#16201A]">
          <Globe size={16} aria-hidden />
          <select aria-label="Language" value={lang} onChange={(e) => setLang(e.target.value)} className="max-w-[92px] bg-transparent text-sm font-semibold outline-none">
            {boot.languages.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </label>
      </header>

      {step === 'stores' && (
        <main className="flex flex-1 flex-col gap-3 p-4">
          <h1 className="text-xl font-bold">{t('choose_store')}</h1>
          {stores === null && <div className="h-20 animate-pulse rounded-2xl bg-white" />}
          {stores?.length === 0 && <p className="rounded-2xl bg-white p-5 text-center text-sm leading-7 text-[#55605A]">{t('no_stores')}</p>}
          {stores?.map((s) => (
            <button key={s.id} onClick={() => openStore(s)} className="flex items-center gap-3 rounded-2xl bg-white p-4 text-start shadow-[0_1px_6px_rgba(22,32,26,.08)]">
              <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F1F5EE] text-[#2B4521]"><Store size={24} aria-hidden /></span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-base font-bold">{pick(s.name, lang)}</span>
                <span className="block text-xs text-[#55605A]">{s.products} {t('items_count')}{!s.is_available ? ` · ${t('closed_now')}` : ''}</span>
              </span>
            </button>
          ))}
        </main>
      )}

      {step === 'menu' && (
        <main className="flex flex-1 flex-col gap-4 p-4 pb-28">
          {store && !store.is_available && <p className="rounded-xl bg-[#FDE7D3] px-4 py-2 text-sm font-bold text-[#7A3A05]">{t('closed_now')}</p>}
          {menu === null && <div className="h-40 animate-pulse rounded-2xl bg-white" />}
          {menu?.map((c) => (
            <section key={c.id}>
              <h2 className="mb-2 text-sm font-bold text-[#3F4A43]">{pick(c.name, lang)}</h2>
              <div className="divide-y divide-[#E4E7E2] rounded-2xl bg-white">
                {c.products.map((p) => (
                  <div key={p.id} className="flex items-center gap-3 p-3">
                    {p.img && <img src={p.img} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl bg-white object-contain" />}
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-semibold leading-5">{label(p)}</div>
                      <div className="text-xs text-[#55605A]">{p.size}</div>
                      {p.rx && <div className="text-[11px] leading-4 text-[#7A3A05]">{t('rx_note')}</div>}
                      <div className="mt-0.5 text-sm font-bold text-[#2B4521]">{money(p.price)}{fx.eq(p.price) && <span className="font-normal text-[#55605A]"> · {fx.eq(p.price)}</span>}</div>
                    </div>
                    {cart[p.id] ? (
                      <div className="flex items-center gap-2">
                        <button onClick={() => setQty(p.id, cart[p.id] - 1)} aria-label="-" className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#C9CFC6] bg-white"><Minus size={18} aria-hidden /></button>
                        <span className="w-6 text-center text-base font-bold">{cart[p.id]}</span>
                        <button onClick={() => setQty(p.id, cart[p.id] + 1)} aria-label="+" className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#2B4521] text-white"><Plus size={18} aria-hidden /></button>
                      </div>
                    ) : (
                      <button onClick={() => setQty(p.id, 1)} className="flex h-11 items-center gap-1 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white"><Plus size={16} aria-hidden />{t('add')}</button>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ))}
          {menu?.some((c) => c.products.some((p) => p.img)) && <p className="text-center text-[11px] text-[#55605A]" dir="ltr">Product photos: Open Food Facts (CC BY-SA)</p>}
          {count > 0 && (
            <button onClick={() => setStep('checkout')} className="fixed inset-x-4 bottom-4 z-50 mx-auto flex h-14 max-w-[30rem] items-center justify-between rounded-2xl bg-[#2B4521] px-4 text-white shadow-[0_6px_20px_rgba(0,0,0,.3)]">
              <span className="flex items-center gap-2 text-sm font-semibold"><ShoppingBag size={18} aria-hidden />{count} · {money(total)}</span>
              <span className="rounded-xl bg-[#FA8125] px-4 py-2 text-[13px] font-bold text-[#16201A]">{t('checkout')}</span>
            </button>
          )}
        </main>
      )}

      {step === 'checkout' && (
        <main className="flex flex-1 flex-col gap-3 p-4">
          <section className="rounded-2xl bg-white p-4">
            <h2 className="mb-2 text-sm font-bold text-[#3F4A43]">{t('cart')}</h2>
            {lines.length === 0 && <p className="text-sm text-[#55605A]">{t('empty_cart')}</p>}
            {lines.map(({ p, qty }) => (
              <div key={p.id} className="flex items-center justify-between gap-3 py-1.5 text-sm">
                <span className="min-w-0 flex-1">{label(p)} <span className="text-[#55605A]">{p.size}</span> × {qty}</span>
                <span className="whitespace-nowrap font-semibold">{money(qty * Number(p.price))}</span>
              </div>
            ))}
            <div className="mt-2 flex items-center justify-between border-t border-[#E4E7E2] pt-2 text-sm"><span>{madmona ? t('delivery') : t('delivery_store')}</span><span className="font-semibold">{fee > 0 ? money(fee) : '—'}</span></div>
            <div className="mt-1 flex items-center justify-between text-base font-bold"><span>{t('total')}</span><span>{money(grand)}</span></div>
            {fx.eq(grand) && <div className="text-end text-xs text-[#55605A]">{fx.eq(grand)}</div>}
          </section>
          {madmona && (
            <section className="flex flex-col gap-2.5 rounded-2xl bg-white p-4">
              <p className="text-sm font-semibold leading-6">{t('delivery_madmona')}</p>
              <input value={offer} onChange={(e) => setOffer(e.target.value.replace(/[^0-9.]/g, ''))} placeholder={`${t('offer_delivery')} (${t('egp')})`} aria-label={t('offer_delivery')} inputMode="decimal" dir="ltr" className={INPUT} />
              <div className="flex items-center justify-between gap-2 text-xs text-[#55605A]">
                <span>{ref != null ? `${t('ref_fare')}: ${money(ref)}` : ''}</span>
                <button type="button" onClick={locate} className="h-10 shrink-0 rounded-full bg-[#F1F5EE] px-4 text-[13px] font-bold text-[#2B4521]">{loc ? t('location_set') : t('use_location')}</button>
              </div>
              <p className="text-xs leading-5 text-[#55605A]">{t('driver_pays_note')}</p>
            </section>
          )}
          <section className="flex flex-col gap-2.5 rounded-2xl bg-white p-4">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('your_name')} aria-label={t('your_name')} autoComplete="name" className={INPUT} />
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder={t('your_phone')} aria-label={t('your_phone')} inputMode="tel" autoComplete="tel" dir="ltr" className={INPUT} />
            <div className="grid grid-cols-3 gap-2.5">
              <input value={form.hotel} onChange={(e) => setForm({ ...form, hotel: e.target.value })} placeholder={t('hotel')} aria-label={t('hotel')} className={`${INPUT} col-span-2`} />
              <input value={form.room} onChange={(e) => setForm({ ...form, room: e.target.value })} placeholder={t('room')} aria-label={t('room')} className={INPUT} />
            </div>
            <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder={t('notes')} aria-label={t('notes')} className={INPUT} />
          </section>
          <section className="flex items-center gap-3 rounded-2xl border-2 border-[#2B4521] bg-[#F1F5EE] p-3.5">
            <Banknote size={26} className="text-[#2B4521]" aria-hidden />
            <div><div className="text-sm font-bold">{t('cod')}</div><div className="text-xs text-[#3F4A43]">{t('cod_note')}</div></div>
          </section>
          {err && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{err}</p>}
          <button onClick={place} disabled={!canOrder} className="mt-auto h-14 rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A] disabled:bg-[#D8D9D2] disabled:text-[#3F4A43]">
            {busy ? t('sending') : `${t('place_order')} · ${money(grand)}`}
          </button>
        </main>
      )}

      {step === 'done' && order && (
        <main className="flex flex-1 flex-col gap-3 p-4">
          <section className="rounded-2xl bg-[#2B4521] p-5 text-center text-white">
            <div className="text-lg font-bold">{t('order_sent')}</div>
            <div className="mt-2 text-xs text-[#DCE6D6]">{t('order_code')}</div>
            <div className="text-3xl font-bold tracking-widest" dir="ltr">{order.code}</div>
          </section>
          <NotifyMe t={t} lang={lang} phone={form.phone} />
          <section className="rounded-2xl bg-white p-4">
            <div className="text-xs text-[#55605A]">{t('order_status')}</div>
            <div className="mt-1 text-base font-bold">{t(`st_${order.status}`)}</div>
            <div className="mt-3 flex items-center justify-between border-t border-[#E4E7E2] pt-3 text-base font-bold"><span>{t('total')}</span><span>{money(order.total)}</span></div>
            {fx.eq(order.total) && <div className="text-end text-xs text-[#55605A]">{fx.eq(order.total)}</div>}
            <div className="mt-1 text-xs text-[#55605A]">{t('cod')}</div>
            {order.ride && (
              <div className="mt-3 border-t border-[#E4E7E2] pt-3">
                <div className="text-xs text-[#55605A]">{t('delivery')}</div>
                <div className="text-sm font-bold">{t(`rs_${order.ride.status}`)}</div>
                {order.ride.status === 'searching' && (
                  <div className="mt-2 flex flex-col gap-2">
                    {order.ride.no_driver && <p className="rounded-xl bg-[#FDE7D3] px-3 py-2 text-xs font-bold leading-5 text-[#7A3A05]">{t('no_driver')}</p>}
                    <button onClick={raise} className="h-11 rounded-xl border border-[#2B4521] text-sm font-bold text-[#2B4521]">{t('raise_offer')} · {money(Number(order.ride.offered_fare) + 10)}</button>
                  </div>
                )}
                <TrackMap driver={order.ride.driver} from={order.ride.pickup} to={order.ride.dropoff} />
                {order.ride.driver && <div className="mt-2"><Avatar name={pick(order.ride.driver.name, lang)} path={order.ride.driver.avatar} size={40} /></div>}
                {order.ride.driver && <div className="mt-1 text-sm">{t('driver')}: {pick(order.ride.driver.name, lang)} · <a href={`tel:${order.ride.driver.phone}`} dir="ltr" className="font-bold text-[#2B4521] underline">{order.ride.driver.phone}</a></div>}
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
            )}
          </section>
          {(order.status === 'new' || (order.status === 'accepted' && order.ride?.status === 'searching')) && <button onClick={cancelOrder} className="h-12 rounded-2xl border border-[#C9CFC6] text-sm font-bold text-[#8A1C1C]">{t('cancel_order')}</button>}
          <button onClick={() => { setOrder(null); setStep('stores'); setStore(null) }} className="h-12 rounded-2xl border border-[#2B4521] text-sm font-bold text-[#2B4521]">{t('new_order')}</button>
        </main>
      )}
    </div>
  )
}
