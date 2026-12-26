'use client'

// «توصيلة لهنا»: الزبون يطلب توصيلة لأي مكان على الخريطة ويعرض سعره (يبدأ من الحد الأدنى بالدولار)،
// والسواقين يقبلوا أو يعرضوا سعر تاني. الدفع كاش للسواق.
import { useEffect, useState } from 'react'
import { Minus, Plus, X, LocateFixed } from 'lucide-react'
import { sharmDb, pick, type Boot, type Place } from '@/lib/sharm'
import { useMoney } from './useMoney'
import { attachRef } from './ref'
import NotifyMe from './NotifyMe'
import TrackMap from './TrackMap'
import { Avatar } from './Avatar'

const INPUT = 'h-12 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none'
const SAVED = 'sharm_customer'

export default function RideSheet({ boot, lang, t, place, usdRate, minUsd, onClose }: {
  boot: Boot; lang: string; t: (k: string) => string; place: Place; usdRate: number | null; minUsd: number; onClose: () => void
}) {
  const [form, setForm] = useState({ name: '', phone: '', hotel: '' })
  const [loc, setLoc] = useState<{ lat: number; lng: number } | null>(null)
  const [fare, setFare] = useState(minUsd)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ride, setRide] = useState<any>(null)

  useEffect(() => {
    try { const s = JSON.parse(localStorage.getItem(SAVED) || 'null'); if (s) setForm((f) => ({ ...f, name: s.name || '', phone: s.phone || '', hotel: s.hotel || '' })) } catch {}
  }, [])

  useEffect(() => {
    if (!ride?.id) return
    const tick = () => sharmDb.rpc('sharm_ride', { p_id: ride.id }).then(({ data }) => { if (data) setRide(data) })
    const id = setInterval(tick, 8000)
    return () => clearInterval(id)
  }, [ride?.id])

  const locate = () => navigator.geolocation?.getCurrentPosition((p) => setLoc({ lat: p.coords.latitude, lng: p.coords.longitude }), () => {}, { enableHighAccuracy: true, timeout: 15000 })
  const fx = useMoney(lang)
  // المعادل بعملة صاحب الحساب بالسعر الرسمي
  const egp = (usd: number) => (fx.eq(usd, 'USD') ? ` · ${fx.eq(usd, 'USD')}` : '')

  const send = async () => {
    setBusy(true); setErr('')
    const pickup: any = { name: form.hotel.trim() || undefined, ...(loc || {}) }
    const { data, error } = await sharmDb.rpc('sharm_request_ride', {
      p_service: 'shop_trip', p_name: form.name, p_phone: form.phone, p_pickup: pickup, p_dropoff: null,
      p_offer: fare, p_currency: 'USD', p_place: place.id, p_lang: lang,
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
    const r = await sharmDb.rpc('sharm_ride', { p_id: (data as any).id })
    setRide(r.data || { id: (data as any).id, code: (data as any).code, status: 'searching', offers: [] })
  }
  const accept = async (offerId: string) => {
    await sharmDb.rpc('sharm_ride_accept_offer', { p_ride: ride.id, p_offer: offerId })
    const r = await sharmDb.rpc('sharm_ride', { p_id: ride.id }); if (r.data) setRide(r.data)
  }
  const raise = async () => {
    await sharmDb.rpc('sharm_ride_raise_offer', { p_ride: ride.id, p_fare: Number(ride.offered_fare) + 1 })
    fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'ride', id: ride.id }) }).catch(() => {})
    const r = await sharmDb.rpc('sharm_ride', { p_id: ride.id }); if (r.data) setRide(r.data)
  }
  const cancel = async () => { await sharmDb.rpc('sharm_ride_cancel', { p_ride: ride.id }); onClose() }
  const cur = (r: any) => (r?.currency === 'USD' ? t('usd') : t('egp'))
  const canSend = form.name.trim() && form.phone.trim() && (form.hotel.trim() || loc) && !busy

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
            <div className="flex gap-2">
              <input value={form.hotel} onChange={(e) => setForm({ ...form, hotel: e.target.value })} placeholder={`${t('pickup')} · ${t('hotel')}`} aria-label={t('pickup')} className={INPUT} />
              <button type="button" onClick={locate} aria-label={t('use_location')} className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${loc ? 'bg-[#2B4521] text-white' : 'bg-[#F1F5EE] text-[#2B4521]'}`}><LocateFixed size={20} aria-hidden /></button>
            </div>
            <div className="rounded-2xl bg-[#F6F5F0] p-3.5">
              <div className="text-center text-xs text-[#55605A]">{t('your_offer')}</div>
              <div className="mt-1 flex items-center justify-between">
                <button onClick={() => setFare((f) => Math.max(minUsd, f - 1))} aria-label="-" className="flex h-12 w-12 items-center justify-center rounded-full border border-[#C9CFC6] bg-white"><Minus size={20} aria-hidden /></button>
                <div className="text-center"><div className="text-3xl font-bold" dir="ltr">{fare} $</div><div className="text-xs text-[#55605A]">{t('usd')}{egp(fare)}</div></div>
                <button onClick={() => setFare((f) => Math.min(200, f + 1))} aria-label="+" className="flex h-12 w-12 items-center justify-center rounded-full border border-[#C9CFC6] bg-white"><Plus size={20} aria-hidden /></button>
              </div>
              <div className="mt-2 border-t border-[#DCDDD6] pt-2 text-center text-xs leading-5 text-[#3F4A43]">{t('from_fee').replace('{n}', String(minUsd))} · {t('pay_driver')}</div>
            </div>
            {err && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{err}</p>}
            <button onClick={send} disabled={!canSend} className="h-14 rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A] disabled:bg-[#D8D9D2] disabled:text-[#3F4A43]">{busy ? t('sending') : t('request_ride')}</button>
          </div>
        )}

        {ride && (
          <div className="mt-3 flex flex-col gap-3">
            <div className="rounded-2xl bg-[#2B4521] p-4 text-center text-white">
              <div className="text-base font-bold">{t(`rs_${ride.status}`)}</div>
              <div className="mt-1 text-xs text-[#DCE6D6]" dir="ltr">#{ride.code} · {ride.final_fare ?? ride.offered_fare} {cur(ride)}</div>
            </div>
            {ride.driver && (
              <div className="rounded-2xl bg-[#F6F5F0] p-3.5 text-sm">
                <div className="flex items-center gap-2 font-bold"><Avatar name={pick(ride.driver.name, lang)} path={ride.driver.avatar} size={40} />{t('driver')}: {pick(ride.driver.name, lang)}</div>
                {ride.driver.car && <div className="text-xs text-[#55605A]">{[ride.driver.car.make, ride.driver.car.model, ride.driver.car.color, ride.driver.car.plate].filter(Boolean).join(' · ')}</div>}
                {ride.driver.phone && <a href={`tel:${ride.driver.phone}`} dir="ltr" className="mt-2 flex h-11 items-center justify-center rounded-xl bg-[#2B4521] font-bold text-white">{ride.driver.phone}</a>}
              </div>
            )}
            <TrackMap driver={ride.driver} from={ride.pickup} to={ride.dropoff} />
            <NotifyMe t={t} lang={lang} phone={form.phone} />
            {ride.status === 'searching' && ride.no_driver && <p className="rounded-xl bg-[#FDE7D3] px-3 py-2 text-xs font-bold leading-5 text-[#7A3A05]">{t('no_driver')}</p>}
            {ride.status === 'searching' && <button onClick={raise} className="h-11 rounded-xl border border-[#2B4521] text-sm font-bold text-[#2B4521]">{t('raise_offer')} · <span dir="ltr">{Number(ride.offered_fare) + 1} {cur(ride)}</span></button>}
            {ride.status === 'searching' && ride.offers?.length > 0 && (
              <div className="flex flex-col gap-2">
                <div className="text-xs font-bold text-[#3F4A43]">{t('driver_offers')}</div>
                {ride.offers.map((f: any) => (
                  <div key={f.id} className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F5F0] p-2.5">
                    <span className="text-sm">{pick(f.driver, lang)} · <b dir="ltr">{f.fare} {cur(ride)}</b></span>
                    <button onClick={() => accept(f.id)} className="h-10 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white">{t('accept')}</button>
                  </div>
                ))}
              </div>
            )}
            <p className="text-center text-xs text-[#55605A]">{t('pay_driver')}</p>
            {ride.status === 'searching' && <button onClick={cancel} className="h-12 rounded-2xl border border-[#C9CFC6] text-sm font-bold">{t('cancel')}</button>}
          </div>
        )}
      </div>
    </div>
  )
}
