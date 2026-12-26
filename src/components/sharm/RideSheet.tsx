'use client'

// «توصيلة لهنا»: الزبون يطلب توصيلة لأي مكان على الخريطة.
// السعر بتعريفة التاكسي: فتح العداد + سعر الكيلو × مسافة الطريق من مكانه للوجهة (الرقمين من إعدادات الأدمن).
// يقدر يزوّد على التعريفة، والسواقين يقبلوا أو يعرضوا سعر تاني. الدفع كاش للسواق.
// مكانه بييجي من الـGPS أو من فندق يختاره من القايمة. لو مفيش مكان، بنرجع للحد الأدنى بالدولار لحد ما يحدده.
import Link from 'next/link'
import { useEffect, useMemo, useState } from 'react'
import { Minus, Plus, X, LocateFixed, MapPin } from 'lucide-react'
import { sharmDb, pick, haversine, type Boot, type Place } from '@/lib/sharm'
import { useMoney } from './useMoney'
import { attachRef } from './ref'
import NotifyMe from './NotifyMe'
import { RideCard } from './Activity'
import { remember } from './my'
import { getRoute } from './route'

const INPUT = 'h-12 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none'
const SAVED = 'sharm_customer'
const ROUND = 'flex h-12 w-12 items-center justify-center rounded-full border border-[#C9CFC6] bg-white disabled:opacity-40'
type Pt = { lat: number; lng: number }

export default function RideSheet({ boot, lang, t, place, places, usdRate, minUsd, onClose }: {
  boot: Boot; lang: string; t: (k: string) => string; place: Place; places?: Place[]; usdRate: number | null; minUsd: number; onClose: () => void
}) {
  const [form, setForm] = useState({ name: '', phone: '', hotel: '' })
  const [loc, setLoc] = useState<Pt | null>(null)                         // من الـGPS
  const [pin, setPin] = useState<(Pt & { name: string }) | null>(null)    // فندق أو مكان اختاره من القايمة
  const [tariff, setTariff] = useState<{ flag: number; rate: number } | null>(null)
  const [km, setKm] = useState<number | null>(null)
  const [extra, setExtra] = useState(0)     // زيادة على التعريفة بالجنيه
  const [usd, setUsd] = useState(minUsd)    // لو مفيش مكان محدد
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ride, setRide] = useState<any>(null)
  const fx = useMoney(lang)

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(SAVED) || 'null'); if (s) setForm((f) => ({ ...f, name: s.name || '', phone: s.phone || '', hotel: s.hotel || '' })) } catch {}
    // مكان الزبون هو نقطة الركوب: بنطلبه أول ما الشاشة تفتح عشان السعر يتحسب والسواق يوصله
    navigator.geolocation?.getCurrentPosition((p) => setLoc({ lat: p.coords.latitude, lng: p.coords.longitude }), () => {}, { enableHighAccuracy: true, timeout: 15000 })
    sharmDb.rpc('sharm_fares').then(({ data }) => {
      const d = (data || {}) as any
      if (Number(d.taxi_flag_egp) > 0) setTariff({ flag: Number(d.taxi_flag_egp), rate: Number(d.taxi_per_km_egp) || 0 })
    })
  }, [])

  useEffect(() => {
    if (!ride?.id) return
    const tick = () => sharmDb.rpc('sharm_ride', { p_id: ride.id }).then(({ data }) => { if (data) setRide(data) })
    const id = setInterval(tick, 8000)
    return () => clearInterval(id)
  }, [ride?.id])

  // نقطة الركوب: المكان اللي اختاره بإيده أولى من الـGPS
  const from: Pt | null = pin || loc
  useEffect(() => {
    if (!from) { setKm(null); return }
    let dead = false
    const straight = haversine(from.lat, from.lng, place.lat, place.lng)
    setKm(straight * 1.3)
    // مسافة الطريق الفعلية، ومش أقل من الخط المستقيم
    getRoute(from, { lat: place.lat, lng: place.lng }).then((r) => { if (!dead && r) setKm(Math.max(r.km, straight)) })
    return () => { dead = true }
  }, [from?.lat, from?.lng, place.id]) // eslint-disable-line react-hooks/exhaustive-deps

  const base = tariff && km != null ? Math.round(tariff.flag + tariff.rate * km) : null
  const byTariff = base != null
  const total = byTariff ? base + extra : usd

  // اقتراحات نقطة الركوب من أماكن الخريطة (الفنادق الأول)
  const hits = useMemo(() => {
    const q = form.hotel.trim().toLowerCase()
    if (q.length < 2 || !places || pin?.name === form.hotel) return []
    return places.filter((p) => p.id !== place.id && Object.values(p.n || {}).some((v) => String(v).toLowerCase().includes(q)))
      .sort((a, b) => Number(b.c === 'hotel') - Number(a.c === 'hotel')).slice(0, 5)
  }, [form.hotel, places, pin?.name, place.id])
  const choose = (p: Place) => { const name = pick(p.n, lang); setForm((f) => ({ ...f, hotel: name })); setPin({ lat: p.lat, lng: p.lng, name }) }
  const locate = () => navigator.geolocation?.getCurrentPosition((p) => { setLoc({ lat: p.coords.latitude, lng: p.coords.longitude }); setPin(null) }, () => {}, { enableHighAccuracy: true, timeout: 15000 })

  const send = async () => {
    setBusy(true); setErr('')
    const pickup: any = { name: form.hotel.trim() || undefined, ...(from ? { lat: from.lat, lng: from.lng } : {}) }
    const { data, error } = await sharmDb.rpc('sharm_request_ride', {
      p_service: 'shop_trip', p_name: form.name, p_phone: form.phone, p_pickup: pickup, p_dropoff: null,
      p_offer: total, p_currency: byTariff ? 'EGP' : 'USD', p_place: place.id, p_lang: lang,
    })
    setBusy(false)
    if (error) {
      const m = error.message || ''
      setErr(m.includes('offer_too_low') ? t('err_offer_low') : m.includes('phone_invalid') ? t('err_phone') : m.includes('too_many_orders') ? t('err_too_many') : t('err_generic'))
      return
    }
    try { const old = JSON.parse(localStorage.getItem(SAVED) || '{}'); localStorage.setItem(SAVED, JSON.stringify({ ...old, name: form.name, phone: form.phone, hotel: form.hotel })) } catch {}
    fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'ride', id: (data as any).id }) }).catch(() => {})
    attachRef(form.phone)
    remember('ride', (data as any).id)
    const r = await sharmDb.rpc('sharm_ride', { p_id: (data as any).id })
    setRide(r.data || { id: (data as any).id, code: (data as any).code, status: 'searching', offers: [] })
  }
  const reload = async () => { const r = await sharmDb.rpc('sharm_ride', { p_id: ride.id }); if (r.data) setRide(r.data) }
  const canSend = form.name.trim() && form.phone.trim() && (form.hotel.trim() || from) && !busy

  return (
    <div className="absolute inset-0 z-[1200] flex items-end bg-black/40" role="dialog" aria-modal="true">
      <div className="mx-auto max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <div className="text-xs text-[#55605A]">{t('ride')}</div>
            <h2 className="truncate text-lg font-bold">{pick(place.n, lang)}</h2>
          </div>
          <button onClick={onClose} aria-label="Close" className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F1F2EE]"><X size={18} aria-hidden /></button>
        </div>

        {!ride && (
          <div className="mt-3 flex flex-col gap-2.5">
            <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('your_name')} aria-label={t('your_name')} autoComplete="name" className={INPUT} />
            <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder={t('your_phone')} aria-label={t('your_phone')} inputMode="tel" autoComplete="tel" dir="ltr" className={INPUT} />
            <div>
              <div className="flex gap-2">
                <input value={form.hotel} onChange={(e) => { setForm({ ...form, hotel: e.target.value }); setPin(null) }} placeholder={`${t('pickup')} · ${t('hotel')}`} aria-label={t('pickup')} className={INPUT} />
                <button type="button" onClick={locate} aria-label={t('use_location')} aria-pressed={!!loc && !pin} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${loc && !pin ? 'bg-[#2B4521] text-white' : 'bg-[#F1F5EE] text-[#2B4521]'}`}><LocateFixed size={20} aria-hidden /></button>
              </div>
              {hits.length > 0 && (
                <ul data-pickup-hits className="mt-1.5 overflow-hidden rounded-xl border border-[#DDE1DA]">
                  {hits.map((p) => (
                    <li key={p.id} className="border-b border-[#EEF0EC] last:border-0">
                      <button type="button" onClick={() => choose(p)} className="flex min-h-[44px] w-full items-center gap-2 px-3 py-1.5 text-start text-sm">
                        <MapPin size={16} className="shrink-0 text-[#2B4521]" aria-hidden /><span className="min-w-0 flex-1 truncate font-semibold">{pick(p.n, lang)}</span>
                        <span className="shrink-0 text-xs text-[#55605A]">{pick(boot.categories.find((c) => c.code === p.c)?.name, lang)}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div data-fare={byTariff ? 'tariff' : 'usd'} className="rounded-2xl bg-[#F6F5F0] p-3.5">
              <div className="text-center text-xs text-[#55605A]">{t('fare')}</div>
              <div className="mt-1 flex items-center justify-between">
                <button onClick={() => (byTariff ? setExtra((e) => Math.max(0, e - 5)) : setUsd((f) => Math.max(minUsd, f - 1)))} disabled={byTariff ? extra === 0 : usd <= minUsd} aria-label="-" className={ROUND}><Minus size={20} aria-hidden /></button>
                <div className="text-center">
                  <div className="text-3xl font-bold" dir="ltr" data-fare-total>{total} {byTariff ? t('egp') : '$'}</div>
                  <div className="text-xs text-[#55605A]">{byTariff ? fx.eq(total) : `${t('usd')}${fx.eq(total, 'USD') ? ` · ${fx.eq(total, 'USD')}` : ''}`}</div>
                </div>
                <button onClick={() => (byTariff ? setExtra((e) => Math.min(500, e + 5)) : setUsd((f) => Math.min(200, f + 1)))} aria-label="+" className={ROUND}><Plus size={20} aria-hidden /></button>
              </div>
              <div className="mt-2 border-t border-[#DCDDD6] pt-2 text-center text-xs leading-5 text-[#3F4A43]">
                {byTariff && tariff
                  ? <>{t('tariff_line').replace('{flag}', String(tariff.flag)).replace('{rate}', String(tariff.rate)).replace('{km}', km!.toFixed(1))}<br />{t('tariff_plus')} · {t('pay_driver')}</>
                  : <>{t('tariff_need_loc')}<br />{t('pay_driver')}</>}
              </div>
            </div>
            {err && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{err}</p>}
            <button onClick={send} disabled={!canSend} className="h-14 rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A] disabled:bg-[#D8D9D2] disabled:text-[#3F4A43]">{busy ? t('sending') : t('request_ride')}</button>
          </div>
        )}

        {ride && (
          <div className="mt-3 flex flex-col gap-3">
            <RideCard r={ride} t={t} lang={lang} fx={fx} onChange={reload} open />
            <NotifyMe t={t} lang={lang} phone={form.phone} />
            <Link href="/orders" className="flex h-12 items-center justify-center rounded-2xl bg-[#2B4521] text-sm font-bold text-white">{t('all_orders')}</Link>
          </div>
        )}
      </div>
    </div>
  )
}
