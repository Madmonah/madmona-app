'use client'

// إيجار الشاليهات والغرف الفندقية (type=stay) وإيجار العربيات (type=car): الزبون يتفرج، يختار التواريخ، ويبعت طلب حجز.
// صاحب العرض بيأكد أو يعتذر من لوحته، والدفع عند الوصول. كمان بيتحجز من هنا عرض شركة سياحة على فندق (?offer=).
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { BedDouble, Users, MapPin, X, Phone, CarFront, Settings2, UserRound, Plus, Ship, UtensilsCrossed } from 'lucide-react'
import { sharmDb, pick, type Boot } from '@/lib/sharm'
import { useLang } from './useLang'
import { useMoney } from './useMoney'
import PageShell from './PageShell'
import { attachRef } from './ref'
import NotifyMe from './NotifyMe'
import { remember } from './my'

export const listingPhoto = (path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listings/${path}`
const INPUT = 'h-12 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none'
const sym = (c: string) => (c === 'USD' ? '$' : c === 'EUR' ? '€' : 'EGP')
const num = (v: any) => Number(v || 0).toFixed(2).replace(/\.00$/, '')
const day = (add: number) => { const d = new Date(Date.now() + add * 86400000); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
const BADGE: Record<string, string> = { new: 'bg-[#FDE7D3] text-[#7A3A05]', accepted: 'bg-[#E2EEDB] text-[#2B4521]', completed: 'bg-[#E2EEDB] text-[#2B4521]', rejected: 'bg-[#FBE3E3] text-[#8A1C1C]', cancelled: 'bg-[#EEEDE6] text-[#3F4A43]' }

export default function RentalsClient({ boot, type }: { boot: Boot; type: 'stay' | 'car' | 'trip' | 'table' }) {
  const { lang, setLang, t } = useLang(boot)
  const fx = useMoney(lang)
  const KEY = `sharm_rentals_${type}`
  const [items, setItems] = useState<any[] | null>(null)
  const [sel, setSel] = useState<any | null>(null)      // عرض مختار (وحدة/عربية)
  const [offer, setOffer] = useState<any | null>(null)  // عرض شركة سياحة على فندق
  const [mine, setMine] = useState<any[]>([])
  const [form, setForm] = useState({ from: day(1), to: day(type === 'stay' ? 3 : 2), guests: '2', name: '', phone: '', notes: '' })
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [shot, setShot] = useState(0)
  // الرحلات والمطاعم: يوم واحد والسعر للفرد
  const perHead = type === 'trip' || type === 'table'
  const TT = ({ stay: ['stays_title', 'stays_sub', 'host'], car: ['cars_title', 'cars_sub', 'car_rental'], trip: ['trips_title', 'trips_sub', 'trip_operator'], table: ['food_title', 'food_sub', 'restaurant'] } as const)[type]
  const unit = perHead ? t('per_person') : type === 'stay' ? t('per_night') : t('per_day')

  const loadMine = useCallback(async () => {
    let ids: string[] = []
    try { ids = JSON.parse(localStorage.getItem(KEY) || '[]') } catch {}
    const rows = await Promise.all(ids.slice(0, 5).map((id) => sharmDb.rpc('sharm_rental', { p_id: id }).then(({ data }) => data)))
    setMine(rows.filter(Boolean) as any[])
  }, [KEY])

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search)
    sharmDb.rpc('sharm_listings', { p_type: type, p_place: sp.get('place') || null }).then(({ data }) => {
      const list = (data as any[]) || []
      setItems(list)
      const id = sp.get('id'); if (id) setSel(list.find((x) => x.id === id) || null)
    })
    const off = sp.get('offer')
    if (off && type === 'stay') sharmDb.rpc('sharm_offer', { p_id: off }).then(({ data }) => { if (data) setOffer(data) })
    try { const c = JSON.parse(localStorage.getItem('sharm_customer') || 'null'); if (c) setForm((f) => ({ ...f, name: c.name || '', phone: c.phone || '' })) } catch {}
    loadMine()
    const iv = setInterval(loadMine, 20000)
    return () => clearInterval(iv)
  }, [type, loadMine])

  const cur = sel || offer
  const units = useMemo(() => {
    if (perHead) return Math.max(Number(form.guests) || 1, 1)
    const a = new Date(form.from).getTime(), b = new Date(form.to).getTime()
    if (!a || !b) return 0
    const n = Math.round((b - a) / 86400000)
    return type === 'stay' ? n : n + 1
  }, [form.from, form.to, form.guests, type, perHead])
  const total = cur ? (sel ? sel.price * units : offer.final * units * (offer.per === 'person' ? Math.max(Number(form.guests) || 1, 1) : 1)) : 0
  const close = () => { setSel(null); setOffer(null); setErr(''); setShot(0) }

  const book = async () => {
    setBusy(true); setErr('')
    const { data, error } = await sharmDb.rpc('sharm_rent', {
      p_listing: sel?.id || null, p_offer: sel ? null : offer?.id || null, p_name: form.name, p_phone: form.phone,
      p_from: form.from, p_to: perHead ? form.from : form.to, p_guests: Math.max(Number(form.guests) || 1, 1), p_notes: form.notes, p_lang: lang,
    })
    setBusy(false)
    if (error) {
      const m = error.message
      setErr(m.includes('bad_dates') ? t('bad_dates') : m.includes('not_available') ? t('not_available') : m.includes('phone_invalid') ? t('err_phone')
        : m.includes('min_units') ? t('min_stay').replace('{n}', `${m.split('min_units:')[1]?.trim() || ''} × ${unit}`) : m.includes('too_many') ? t('err_too_many') : t('fill_required'))
      return
    }
    const b = data as any
    try {
      localStorage.setItem('sharm_customer', JSON.stringify({ name: form.name, phone: form.phone }))
      localStorage.setItem(KEY, JSON.stringify([b.id, ...JSON.parse(localStorage.getItem(KEY) || '[]')].slice(0, 5)))
    } catch {}
    attachRef(form.phone)
    remember('rental', b.id)
    fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'rental', id: b.id }) }).catch(() => {})
    close(); loadMine(); window.scrollTo({ top: 0 })
  }
  const cancel = async (b: any) => { await sharmDb.rpc('sharm_rental_cancel', { p_id: b.id, p_phone: form.phone }); loadMine() }

  const chips = (x: any) => (
    <span className="flex flex-wrap gap-1.5">
      {type === 'stay' && x.specs?.guests && <span className="flex items-center gap-1 rounded-full bg-[#F1F2EE] px-2.5 text-xs font-semibold leading-6"><Users size={13} aria-hidden />{x.specs.guests} {t('guests')}</span>}
      {type === 'stay' && x.specs?.bedrooms && <span className="flex items-center gap-1 rounded-full bg-[#F1F2EE] px-2.5 text-xs font-semibold leading-6"><BedDouble size={13} aria-hidden />{x.specs.bedrooms} {t('bedrooms')}</span>}
      {type === 'car' && x.specs?.seats && <span className="flex items-center gap-1 rounded-full bg-[#F1F2EE] px-2.5 text-xs font-semibold leading-6"><Users size={13} aria-hidden />{x.specs.seats} {t('seats')}</span>}
      {type === 'car' && x.specs?.gear && <span className="flex items-center gap-1 rounded-full bg-[#F1F2EE] px-2.5 text-xs font-semibold leading-6"><Settings2 size={13} aria-hidden />{t(x.specs.gear === 'manual' ? 'manual' : 'automatic')}</span>}
      {type === 'car' && x.specs?.driver && <span className="flex items-center gap-1 rounded-full bg-[#F1F2EE] px-2.5 text-xs font-semibold leading-6"><UserRound size={13} aria-hidden />{t('with_driver')}</span>}
    </span>
  )
  const where = (x: any) => [x.place ? pick(x.place.n, lang) : '', x.area || ''].filter(Boolean).join(' · ')
  const Empty = type === 'stay' ? BedDouble : type === 'car' ? CarFront : type === 'trip' ? Ship : UtensilsCrossed

  return (
    <PageShell boot={boot} lang={lang} setLang={setLang} t={t} title={t(TT[0])} active="/">
      <section className="rounded-3xl bg-[#2B4521] p-5 text-white">
        <h1 className="text-[22px] font-bold leading-8">{t(TT[0])}</h1>
        <p className="mt-1.5 text-sm leading-6 text-[#DCE6D6]">{t(TT[1])}</p>
      </section>

      {mine.length > 0 && (
        <section className="rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
          <h2 className="text-base font-bold">{t('my_bookings')}</h2>
          <div className="mt-2"><NotifyMe t={t} lang={lang} phone={form.phone} /></div>
          <div className="mt-1 divide-y divide-[#EEF0EC]">
            {mine.map((b) => (
              <div key={b.id} data-booking={b.status} className="py-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0"><div className="truncate font-bold">{b.title}</div><div className="text-xs text-[#55605A]" dir="ltr">{b.code} · {b.from} → {b.to}</div></div>
                  <span className={`shrink-0 rounded-full px-2.5 text-xs font-bold leading-6 ${BADGE[b.status] || ''}`}>{t('bs_' + b.status)}</span>
                </div>
                <div className="mt-1 font-bold" dir="ltr">{num(b.total)} {sym(b.currency)}{fx.eq(b.total, b.currency) ? ` · ${fx.eq(b.total, b.currency)}` : ''}</div>
                {b.status === 'new' && <p className="mt-1 text-xs leading-5 text-[#55605A]">{t('book_wait')}</p>}
                {b.by?.phone && <a href={`tel:${b.by.phone}`} className="mt-2 flex h-11 items-center justify-center gap-2 rounded-xl bg-[#EEF3EA] text-sm font-bold text-[#2B4521]"><Phone size={16} aria-hidden />{t('contact_owner')} · <span dir="ltr">{b.by.phone}</span></a>}
                {(b.status === 'new' || b.status === 'accepted') && <button onClick={() => cancel(b)} className="mt-2 h-10 w-full rounded-xl border border-[#C9CFC6] text-sm font-semibold">{t('cancel')}</button>}
              </div>
            ))}
          </div>
        </section>
      )}

      {items && items.length === 0 && (
        <section className="flex flex-col items-center gap-3 rounded-2xl bg-white p-6 text-center shadow-[0_1px_6px_rgba(22,32,26,.08)]">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-[#E2EEDB]"><Empty size={30} className="text-[#2B4521]" aria-hidden /></span>
          <p className="text-sm font-semibold leading-6">{t('no_listings')}</p>
        </section>
      )}

      {(items || []).map((x) => (
        <button key={x.id} onClick={() => { setSel(x); setShot(0) }} data-listing={x.id} className="overflow-hidden rounded-3xl bg-white text-start shadow-[0_2px_12px_rgba(22,32,26,.09)] active:scale-[.99]">
          {x.photos?.[0]
            ? <img src={listingPhoto(x.photos[0])} alt="" loading="lazy" className="h-48 w-full object-cover" />
            : <span className="flex h-32 w-full items-center justify-center bg-[#E2EEDB]"><Empty size={36} className="text-[#2B4521]" aria-hidden /></span>}
          <span className="block p-4">
            <span className="flex items-start justify-between gap-3">
              <span className="min-w-0">
                <span className="block text-xs font-bold text-[#A84B06]">{t('sub_' + x.subtype)}</span>
                <span className="block text-[17px] font-bold leading-6">{x.title}</span>
              </span>
              <span className="shrink-0 text-end"><span className="block text-lg font-bold text-[#2B4521]" dir="ltr">{num(x.price)} {sym(x.currency)}</span><span className="block text-[11px] text-[#55605A]">{unit}</span></span>
            </span>
            {where(x) && <span className="mt-1 flex items-center gap-1 text-[13px] text-[#55605A]"><MapPin size={14} aria-hidden />{where(x)}</span>}
            <span className="mt-2 block">{chips(x)}</span>
          </span>
        </button>
      ))}

      <Link href={`/join?kind=${TT[2]}`} className="flex h-[52px] items-center justify-center gap-2 rounded-2xl border border-[#2B4521] bg-white text-sm font-bold text-[#2B4521]"><Plus size={18} aria-hidden />{t('add_yours')}</Link>

      {cur && (
        <div className="fixed inset-0 z-[1200] flex items-end justify-center bg-black/45" onClick={close}>
          <div className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl bg-white" onClick={(e) => e.stopPropagation()}>
            {sel?.photos?.length > 0 && (
              <div>
                <img src={listingPhoto(sel.photos[shot] || sel.photos[0])} alt="" className="h-56 w-full object-cover" />
                {sel.photos.length > 1 && <div className="flex gap-1.5 overflow-x-auto p-2">{sel.photos.map((p: string, i: number) => <button key={p} onClick={() => setShot(i)} className={`h-14 w-20 shrink-0 overflow-hidden rounded-xl border-2 ${i === shot ? 'border-[#FA8125]' : 'border-transparent'}`}><img src={listingPhoto(p)} alt="" className="h-full w-full object-cover" /></button>)}</div>}
              </div>
            )}
            <div className="relative p-4">
              <button onClick={close} aria-label="Close" className="absolute end-3 top-3 flex h-10 w-10 items-center justify-center rounded-full bg-[#F1F2EE]"><X size={18} aria-hidden /></button>
              {sel ? (
                <>
                  <div className="text-xs font-bold text-[#A84B06]">{t('sub_' + sel.subtype)}</div>
                  <h2 className="pe-12 text-xl font-bold leading-7">{sel.title}</h2>
                  {where(sel) && <div className="mt-1 flex items-center gap-1 text-[13px] text-[#55605A]"><MapPin size={14} aria-hidden />{where(sel)}</div>}
                  <div className="mt-2">{chips(sel)}</div>
                  {sel.description && <p className="mt-2.5 whitespace-pre-line text-sm leading-7">{sel.description}</p>}
                  <div className="mt-2 text-lg font-bold text-[#2B4521]"><span dir="ltr">{num(sel.price)} {sym(sel.currency)}</span> <span className="text-xs font-semibold text-[#55605A]">/ {unit}{sel.min_units > 1 ? ` · ${t('min_stay').replace('{n}', String(sel.min_units))}` : ''}</span></div>
                </>
              ) : (
                <>
                  <div className="text-xs font-bold text-[#A84B06]">{t('agency_offers')} · {pick(offer.by?.name, lang)}</div>
                  <h2 className="pe-12 text-xl font-bold leading-7">{pick(offer.place?.n, lang)}</h2>
                  <div className="mt-1 text-sm font-semibold" dir="ltr">{offer.board}{offer.room ? ` · ${offer.room}` : ''}</div>
                  {offer.note && <p className="mt-1.5 text-sm leading-6">{offer.note}</p>}
                  <div className="mt-2 text-lg font-bold text-[#2B4521]"><span dir="ltr">{num(offer.final)} {sym(offer.currency)}</span> <span className="text-xs font-semibold text-[#55605A]">/ {t('per_night')}{offer.per === 'person' ? ` · ${t('per_person')}` : ''}{Number(offer.discount) > 0 ? ` · ${num(offer.discount)}% ${t('discount')}` : ''}</span></div>
                </>
              )}

              <div className="mt-4 grid grid-cols-2 gap-2.5">
                <label className={(perHead ? 'col-span-2 ' : '') + 'text-xs font-semibold text-[#55605A]'}>{perHead ? t('date_day') : t('date_from')}<input type="date" value={form.from} min={day(0)} onChange={(e) => setForm({ ...form, from: e.target.value })} className={INPUT + ' mt-1'} /></label>
                <label className={(perHead ? 'hidden ' : '') + 'text-xs font-semibold text-[#55605A]'}>{t('date_to')}<input type="date" value={form.to} min={form.from} onChange={(e) => setForm({ ...form, to: e.target.value })} className={INPUT + ' mt-1'} /></label>
              </div>
              <div className="mt-2.5 flex flex-col gap-2.5">
                {type !== 'car' && <label className="text-xs font-semibold text-[#55605A]">{t('guests')}<input inputMode="numeric" value={form.guests} onChange={(e) => setForm({ ...form, guests: e.target.value.replace(/\D/g, '') })} aria-label={t('guests')} className={INPUT + ' mt-1'} /></label>}
                <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('your_name')} aria-label={t('your_name')} autoComplete="name" className={INPUT} />
                <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder={t('your_phone')} aria-label={t('your_phone')} inputMode="tel" autoComplete="tel" dir="ltr" className={INPUT} />
                <input value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} placeholder={t('notes')} aria-label={t('notes')} className={INPUT} />
              </div>
              {units > 0 && (
                <div className="mt-3 flex items-center justify-between rounded-2xl bg-[#F6F5F0] px-4 py-3">
                  <span className="text-sm font-semibold">{t('total')} · {units} × {unit}</span>
                  <span className="text-end"><span className="block text-lg font-bold" dir="ltr" data-total>{num(total)} {sym(cur.currency)}</span>{fx.eq(total, cur.currency) && <span className="block text-xs text-[#55605A]">{fx.eq(total, cur.currency)}</span>}</span>
                </div>
              )}
              <p className="mt-2 text-xs leading-5 text-[#55605A]">{t('pay_arrival')}</p>
              {err && <p role="alert" className="mt-2 rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{err}</p>}
              <button onClick={book} disabled={busy || units < 1 || !form.name.trim() || !form.phone.trim()} className="mt-3 h-14 w-full rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A] disabled:bg-[#D8D9D2] disabled:text-[#3F4A43]">{busy ? t('sending') : t('book_now')}</button>
            </div>
          </div>
        </div>
      )}
    </PageShell>
  )
}
