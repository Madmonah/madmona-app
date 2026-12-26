'use client'

// لوحة صاحب الشاليه/الغرفة، السمسار، مكتب تأجير العربيات، وشركة السياحة:
// يضيف عروضه بالصور والسعر، ويستقبل طلبات الحجز ويأكدها أو يعتذر. الدخول بحساب جوجل اللي سجّل بيه.
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Plus, ImagePlus, X } from 'lucide-react'
import { sharmDb, pick } from '@/lib/sharm'
import { sharmAuth as db } from '@/lib/sharmAuth'
import CommissionDue from './CommissionDue'
import Alerts from './Alerts'
import { listingPhoto } from './RentalsClient'
import { norm } from './MapClient'

const KINDS = ['host', 'broker', 'travel_agency', 'car_rental', 'trip_operator', 'restaurant', 'cafe']
const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'
const INPUT = 'h-12 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none'
const LABEL = 'text-xs font-semibold text-[#55605A]'
const YES = 'h-12 flex-[2] rounded-xl bg-[#2B4521] text-[15px] font-bold text-white'
const NO = 'h-12 flex-1 rounded-xl border border-[#C9CFC6] bg-white text-[15px] font-semibold'
const ST: Record<string, string> = { new: 'جديد', accepted: 'متأكد', rejected: 'اعتذرت', cancelled: 'اتلغى', completed: 'تم' }
const TRIP = [['sea', 'رحلة بحرية'], ['safari', 'سفاري'], ['diving', 'غطس وسنوركلينج'], ['night', 'سهرة وعرض'], ['city', 'جولة ومزارات']]
const TABLE = [['set_menu', 'عرض وجبة'], ['table', 'حجز ترابيزة']]
const STAY = [['hotel_room', 'غرفة فندقية'], ['chalet', 'شاليه فندقي'], ['apartment', 'شقة فندقية'], ['villa', 'فيلا'], ['studio', 'استوديو']]
const CAR = [['economy', 'اقتصادية'], ['sedan', 'سيدان'], ['suv', 'SUV'], ['van', 'فان / ميكروباص']]
const BOARD = [['AI', 'شامل كليًا (AI)'], ['FB', 'إقامة كاملة (FB)'], ['HB', 'نصف إقامة (HB)'], ['BB', 'إفطار (BB)'], ['RO', 'غرفة بس (RO)']]
const sym = (c: string) => (c === 'USD' ? '$' : c === 'EUR' ? '€' : 'ج')
const num = (v: any) => Number(v || 0).toFixed(2).replace(/\.00$/, '')
const blank = { id: '', subtype: '', title: '', description: '', place_id: '', area: '', price: '', currency: 'USD', min_units: '1', guests: '', bedrooms: '', seats: '', gear: 'auto', driver: false, photos: [] as string[], board: 'AI', room: '', per: 'room', discount: '', valid_to: '', note: '' }
const ERR: Record<string, string> = { title_required: 'اكتب عنوان للعرض.', price_required: 'اكتب السعر.', bad_subtype: 'اختار النوع.', hotel_required: 'اختار الفندق من القايمة.', bad_discount: 'الخصم من 0 لـ 90٪.', not_available: 'فيه حجز متأكد في نفس التواريخ.', bad_photos: 'الصور ما اتحفظتش، ارفعها تاني.' }
const say = (m: string) => ERR[Object.keys(ERR).find((k) => m.includes(k)) || ''] || m

export default function HostClient() {
  const [email, setEmail] = useState<string | null | undefined>(undefined)
  const [accounts, setAccounts] = useState<any[] | null>(null)
  const [pid, setPid] = useState('')
  const [tab, setTab] = useState<'bookings' | 'items'>('bookings')
  const [bookings, setBookings] = useState<any[]>([])
  const [items, setItems] = useState<any[]>([])
  const [f, setF] = useState<typeof blank | null>(null)
  const [hotels, setHotels] = useState<any[]>([])
  const [hq, setHq] = useState('')
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  const file = useRef<HTMLInputElement>(null)

  useEffect(() => {
    db.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? null))
    const { data: sub } = db.auth.onAuthStateChange((_e, s) => setEmail(s?.user?.email ?? null))
    sharmDb.rpc('sharm_places').then(({ data }) => setHotels(((data as any[]) || []).filter((p) => p.c === 'hotel')))
    return () => sub.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!email) return
    db.rpc('sharm_my_applications').then(({ data }) => {
      const list = ((data as any[]) || []).filter((a) => KINDS.includes(a.kind))
      setAccounts(list); setPid((cur) => cur || list[0]?.id || '')
    })
  }, [email])

  const acc = accounts?.find((a) => a.id === pid)
  const agency = acc?.kind === 'travel_agency'
  const car = acc?.kind === 'car_rental'
  const trip = acc?.kind === 'trip_operator'
  const table = acc?.kind === 'restaurant' || acc?.kind === 'cafe'
  const head = trip || table   // السعر للفرد ويوم واحد

  const load = useCallback(async () => {
    if (!pid) return
    const [b, i] = await Promise.all([db.rpc('sharm_my_rentals', { p_provider: pid }), db.rpc(agency ? 'sharm_my_offers' : 'sharm_my_listings', { p_provider: pid })])
    setBookings((b.data as any[]) || []); setItems((i.data as any[]) || [])
  }, [pid, agency])
  useEffect(() => {
    if (!pid) return
    load()
    const iv = setInterval(load, 20000)
    return () => clearInterval(iv)
  }, [pid, load])

  const login = () => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/host` } })
  const setStatus = async (id: string, status: string) => {
    const { error } = await db.rpc('sharm_rental_set_status', { p_provider: pid, p_id: id, p_status: status })
    if (!error) fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'c_rental', id: id }) }).catch(() => {})
    setMsg(error ? say(error.message) : ''); load()
  }
  const toggle = async (x: any) => { await db.rpc(agency ? 'sharm_offer_set_active' : 'sharm_listing_set_active', { p_provider: pid, p_id: x.id, p_on: !x.active }); load() }
  const edit = (x: any) => setF(agency
    ? { ...blank, id: x.id, place_id: x.place?.id || '', board: x.board, room: x.room || '', price: String(x.price), currency: x.currency, per: x.per, discount: String(x.discount || ''), valid_to: x.valid_to || '', note: x.note || '' }
    : { ...blank, id: x.id, subtype: x.subtype, title: x.title, description: x.description || '', place_id: x.place?.id || '', area: x.area || '', price: String(x.price), currency: x.currency, min_units: String(x.min_units), guests: String(x.specs?.guests || ''), bedrooms: String(x.specs?.bedrooms || ''), seats: String(x.specs?.seats || ''), gear: x.specs?.gear || 'auto', driver: !!x.specs?.driver, photos: x.photos || [] })

  const upload = async (files: FileList | null) => {
    if (!files || !f) return
    setBusy(true); setMsg('')
    const added: string[] = []
    for (const one of Array.from(files).slice(0, 10 - f.photos.length)) {
      const ext = (one.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg'
      const p = `${pid}/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`
      const up = await db.storage.from('listings').upload(p, one, { contentType: one.type || undefined })
      if (up.error) setMsg('فيه صورة ما اترفعتش. الصور JPG أو PNG وأقل من 5 ميجا.'); else added.push(p)
    }
    setF((cur) => (cur ? { ...cur, photos: [...cur.photos, ...added] } : cur)); setBusy(false)
  }

  const save = async () => {
    if (!f) return
    setBusy(true); setMsg('')
    const { error } = agency
      ? await db.rpc('sharm_offer_save', { p_provider: pid, p_id: f.id || null, p_data: { place_id: f.place_id, board: f.board, room: f.room, price: f.price, currency: f.currency, per: f.per, discount: f.discount, valid_to: f.valid_to, note: f.note } })
      : await db.rpc('sharm_listing_save', { p_provider: pid, p_id: f.id || null, p_data: {
          subtype: f.subtype, title: f.title, description: f.description, place_id: f.place_id, area: f.area, price: f.price, currency: f.currency, min_units: f.min_units, photos: f.photos,
          specs: head ? {} : car ? { seats: Number(f.seats) || undefined, gear: f.gear, driver: f.driver || undefined } : { guests: Number(f.guests) || undefined, bedrooms: Number(f.bedrooms) || undefined } } })
    setBusy(false)
    if (error) { setMsg(say(error.message)); return }
    fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'admin' }) }).catch(() => {})
    setF(null); setHq(''); setTab('items'); load()
  }

  const found = useMemo(() => { const w = norm(hq); return w.length < 2 ? [] : hotels.filter((h) => norm(Object.values(h.n || {}).join(' ')).includes(w)).slice(0, 6) }, [hq, hotels])
  const hotelName = (id: string) => pick(hotels.find((h) => h.id === id)?.n, 'ar')
  const newCount = bookings.filter((b) => b.status === 'new').length
  const set = (k: string, v: any) => setF((cur) => (cur ? { ...cur, [k]: v } : cur))

  if (email === undefined) return <main className="flex min-h-dvh items-center justify-center bg-[#F6F5F0] text-sm text-[#55605A]">لحظة...</main>
  if (!email) return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 bg-[#F6F5F0] p-6 text-center text-[#16201A]">
      <img src="/madmona-logo.png" alt="" width={72} height={72} className="rounded-2xl" />
      <h1 className="text-xl font-bold">لوحة الإيجارات والعروض</h1>
      <p className="text-sm leading-6 text-[#55605A]">ادخل بحساب جوجل اللي سجّلت بيه عشان تضيف عروضك وتشوف طلبات الحجز.</p>
      <button onClick={login} className="h-14 w-full rounded-2xl bg-[#2B4521] text-base font-bold text-white">ادخل بحساب جوجل</button>
      <Link href="/join" className="text-sm font-bold text-[#2B4521] underline">لسه ما سجلتش؟ سجّل من هنا</Link>
    </main>
  )
  if (accounts && !accounts.length) return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-4 bg-[#F6F5F0] p-6 text-center text-[#16201A]">
      <h1 className="text-xl font-bold">مفيش حساب إيجارات على الإيميل ده</h1>
      <p className="text-sm leading-6 text-[#55605A]" dir="ltr">{email}</p>
      <Link href="/join?kind=host" className="flex h-14 w-full items-center justify-center rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A]">سجّل كصاحب وحدة أو سمسار</Link>
      <Link href="/join?kind=car_rental" className="flex h-12 w-full items-center justify-center rounded-2xl border border-[#2B4521] bg-white text-sm font-bold text-[#2B4521]">سجّل كمكتب تأجير عربيات</Link>
      <Link href="/join?kind=travel_agency" className="flex h-12 w-full items-center justify-center rounded-2xl border border-[#2B4521] bg-white text-sm font-bold text-[#2B4521]">سجّل كشركة سياحة</Link>
    </main>
  )

  return (
    <div className="mx-auto flex min-h-dvh max-w-lg flex-col gap-3 bg-[#F6F5F0] p-4 pb-10 text-[#16201A]" dir="rtl">
      <header className="flex items-center gap-3 rounded-3xl bg-[#2B4521] p-4 text-white">
        <Link href="/"><img src="/madmona-logo.png" alt="" width={44} height={44} className="rounded-xl" /></Link>
        <div className="min-w-0 flex-1">
          <div className="truncate text-lg font-bold">{pick(acc?.name, 'ar') || '...'}</div>
          <div className="text-xs text-[#DCE6D6]">{agency ? 'شركة سياحة' : car ? 'تأجير عربيات' : trip ? 'منظم رحلات' : table ? 'مطعم / كافيه' : acc?.kind === 'broker' ? 'سمسار إيجارات' : 'صاحب وحدة'}</div>
        </div>
        <button onClick={() => db.auth.signOut()} className="h-10 rounded-xl bg-white/15 px-3 text-xs font-bold">خروج</button>
      </header>
      {accounts && accounts.length > 1 && (
        <select value={pid} onChange={(e) => { setPid(e.target.value); setF(null) }} aria-label="الحساب" className={INPUT}>
          {accounts.map((a) => <option key={a.id} value={a.id}>{pick(a.name, 'ar')}</option>)}
        </select>
      )}
      {pid && <CommissionDue id={pid} />}
      {pid && <Alerts id={pid} count={newCount} />}

      <div className="grid grid-cols-2 gap-2 rounded-2xl bg-white p-1.5 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
        {([['bookings', `طلبات الحجز${newCount ? ` (${newCount})` : ''}`], ['items', agency ? 'عروضي على الفنادق' : car ? 'عربياتي' : trip ? 'رحلاتي' : table ? 'عروضي' : 'وحداتي']] as const).map(([k, label]) => (
          <button key={k} onClick={() => setTab(k)} className={`h-11 rounded-xl text-sm font-bold ${tab === k ? 'bg-[#2B4521] text-white' : 'text-[#3F4A43]'}`}>{label}</button>
        ))}
      </div>
      {msg && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2.5 text-sm font-semibold text-[#8A1C1C]">{msg}</p>}

      {tab === 'bookings' && (bookings.length === 0
        ? <p className={CARD + ' text-sm leading-6 text-[#55605A]'}>لسه مفيش طلبات حجز. ضيف عروضك وشيّر لينك مضمونة عشان الناس تشوفها.</p>
        : bookings.map((b) => (
          <section key={b.id} data-booking={b.status} className={CARD}>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0"><div className="font-bold leading-6">{b.title}</div><div className="text-xs text-[#55605A]" dir="ltr">{b.code} · {b.from} → {b.to}</div></div>
              <span className="shrink-0 rounded-full bg-[#F1F2EE] px-2.5 text-xs font-bold leading-6">{ST[b.status]}</span>
            </div>
            <div className="mt-2 text-sm leading-7">
              <div>{b.customer?.name} · <a href={`tel:${b.customer?.phone}`} dir="ltr" className="font-bold text-[#2B4521] underline">{b.customer?.phone}</a></div>
              <div>{b.service === 'trips' || b.service === 'food' ? `${b.guests} أفراد` : `${b.units} ${b.service === 'car_rental' ? 'يوم' : `ليلة · ${b.guests} أفراد`}`} · الإجمالي <b dir="ltr">{num(b.total)} {sym(b.currency)}</b></div>
              <div className="text-xs text-[#55605A]">عمولة مضمونة لما الحجز يتم: <b dir="ltr">{num(b.commission)} {sym(b.currency)}</b>. الزبون بيدفعلك إنت عند الوصول.</div>
              {b.notes && <div className="text-[#3F4A43]">ملاحظات: {b.notes}</div>}
            </div>
            {b.status === 'new' && <div className="mt-3 flex gap-2"><button onClick={() => setStatus(b.id, 'accepted')} className={YES}>أكّد الحجز</button><button onClick={() => setStatus(b.id, 'rejected')} className={NO}>اعتذر</button></div>}
            {b.status === 'accepted' && <div className="mt-3 flex gap-2"><button onClick={() => setStatus(b.id, 'completed')} className={YES}>الزبون استلم ودفع</button><button onClick={() => setStatus(b.id, 'cancelled')} className={NO}>الغي</button></div>}
          </section>
        )))}

      {tab === 'items' && !f && (
        <>
          <button onClick={() => { setF({ ...blank }); setHq('') }} className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A]"><Plus size={20} aria-hidden />{agency ? 'ضيف عرض على فندق' : car ? 'ضيف عربية' : trip ? 'ضيف رحلة أو سهرة' : table ? 'ضيف عرض أو حجز ترابيزة' : 'ضيف غرفة أو وحدة فندقية'}</button>
          {items.map((x) => (
            <section key={x.id} data-item={x.id} className={CARD + (x.active ? '' : ' opacity-60')}>
              <div className="flex gap-3">
                {!agency && (x.photos?.[0] ? <img src={listingPhoto(x.photos[0])} alt="" className="h-20 w-24 shrink-0 rounded-xl object-cover" /> : <span className="h-20 w-24 shrink-0 rounded-xl bg-[#E2EEDB]" />)}
                <div className="min-w-0 flex-1">
                  <div className="font-bold leading-6">{agency ? pick(x.place?.n, 'ar') : x.title}</div>
                  <div className="text-xs text-[#55605A]">{agency ? `${x.board}${x.room ? ` · ${x.room}` : ''}${Number(x.discount) > 0 ? ` · خصم ${num(x.discount)}٪` : ''}` : [x.place ? pick(x.place.n, 'ar') : '', x.area].filter(Boolean).join(' · ')}</div>
                  <div className="mt-1 text-sm font-bold text-[#2B4521]" dir="ltr">{num(agency ? x.final : x.price)} {sym(x.currency)} <span className="text-xs font-semibold text-[#55605A]">/ {head ? 'فرد' : car ? 'يوم' : 'ليلة'}</span></div>
                </div>
              </div>
              <div className="mt-3 flex gap-2"><button onClick={() => edit(x)} className={NO}>عدّل</button><button onClick={() => toggle(x)} className={NO}>{x.active ? 'وقّف العرض' : 'شغّل العرض'}</button></div>
            </section>
          ))}
        </>
      )}

      {tab === 'items' && f && (
        <section className={CARD + ' flex flex-col gap-3'}>
          <h2 className="text-base font-bold">{f.id ? 'تعديل العرض' : agency ? 'عرض جديد على فندق' : car ? 'عربية جديدة' : 'وحدة جديدة'}</h2>
          {!agency && (
            <>
              <label className={LABEL}>النوع
                <select value={f.subtype} onChange={(e) => set('subtype', e.target.value)} aria-label="النوع" className={INPUT + ' mt-1'}>
                  <option value="">اختار</option>{(car ? CAR : trip ? TRIP : table ? TABLE : STAY).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
              </label>
              <label className={LABEL}>{car ? 'الماركة والموديل والسنة' : 'عنوان العرض'}<input value={f.title} onChange={(e) => set('title', e.target.value)} aria-label="العنوان" placeholder={car ? 'مثال: هيونداي إلنترا 2023' : trip ? 'مثال: رحلة رأس محمد باليخت مع الغدا' : table ? 'مثال: عشا سمك لفردين على البحر' : 'مثال: غرفة دبل بإطلالة بحر'} className={INPUT + ' mt-1'} /></label>
              <label className={LABEL}>الوصف<textarea value={f.description} onChange={(e) => set('description', e.target.value)} aria-label="الوصف" rows={3} placeholder={car ? 'الحالة، التأمين المطلوب، التوصيل للفندق...' : 'التجهيزات، الإطلالة، القرب من البحر، المتاح للنزيل...'} className="mt-1 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 py-2.5 text-[15px] outline-none" /></label>
            </>
          )}
          {!car && !head && (
            <div>
              <span className={LABEL}>{agency ? 'الفندق' : 'الفندق أو المنتجع (لازم، من القايمة)'}</span>
              {f.place_id
                ? <div className="mt-1 flex items-center justify-between gap-2 rounded-xl bg-[#EEF3EA] px-3.5 py-2.5 text-sm font-bold"><span data-hotel>{hotelName(f.place_id)}</span><button onClick={() => set('place_id', '')} aria-label="شيل" className="flex h-8 w-8 items-center justify-center rounded-full bg-white"><X size={15} aria-hidden /></button></div>
                : <>
                    <input value={hq} onChange={(e) => setHq(e.target.value)} placeholder="اكتب اسم الفندق" aria-label="اسم الفندق" className={INPUT + ' mt-1'} />
                    {found.map((h) => <button key={h.id} onClick={() => { set('place_id', h.id); setHq('') }} className="mt-1 flex min-h-[44px] w-full items-center rounded-xl bg-[#F6F5F0] px-3.5 text-start text-sm font-semibold">{pick(h.n, 'ar')}</button>)}
                  </>}
            </div>
          )}
          {!agency && <label className={LABEL}>المنطقة<input value={f.area} onChange={(e) => set('area', e.target.value)} aria-label="المنطقة" placeholder="نبق، خليج نعمة، الهضبة، شارم..." className={INPUT + ' mt-1'} /></label>}
          {agency && (
            <div className="grid grid-cols-2 gap-2.5">
              <label className={LABEL}>نظام الإقامة<select value={f.board} onChange={(e) => set('board', e.target.value)} aria-label="نظام الإقامة" className={INPUT + ' mt-1'}>{BOARD.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>
              <label className={LABEL}>نوع الغرفة<input value={f.room} onChange={(e) => set('room', e.target.value)} aria-label="نوع الغرفة" placeholder="Double / Family" dir="ltr" className={INPUT + ' mt-1'} /></label>
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5">
            <label className={LABEL}>{agency ? 'سعر الليلة قبل الخصم' : head ? 'سعر الفرد' : car ? 'سعر اليوم' : 'سعر الليلة'}<input value={f.price} onChange={(e) => set('price', e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" aria-label="السعر" dir="ltr" className={INPUT + ' mt-1'} /></label>
            <label className={LABEL}>العملة<select value={f.currency} onChange={(e) => set('currency', e.target.value)} aria-label="العملة" className={INPUT + ' mt-1'}><option value="USD">دولار $</option><option value="EGP">جنيه</option><option value="EUR">يورو €</option></select></label>
          </div>
          {agency ? (
            <>
              <div className="grid grid-cols-2 gap-2.5">
                <label className={LABEL}>السعر لـ<select value={f.per} onChange={(e) => set('per', e.target.value)} aria-label="السعر لـ" className={INPUT + ' mt-1'}><option value="room">الغرفة</option><option value="person">الفرد</option></select></label>
                <label className={LABEL}>الخصم ٪<input value={f.discount} onChange={(e) => set('discount', e.target.value.replace(/[^0-9.]/g, ''))} inputMode="decimal" aria-label="الخصم" dir="ltr" className={INPUT + ' mt-1'} /></label>
              </div>
              <label className={LABEL}>العرض ساري لحد<input type="date" value={f.valid_to} onChange={(e) => set('valid_to', e.target.value)} aria-label="ساري لحد" className={INPUT + ' mt-1'} /></label>
              <label className={LABEL}>ملاحظة للزبون<input value={f.note} onChange={(e) => set('note', e.target.value)} aria-label="ملاحظة" placeholder="مثال: شامل الانتقالات من المطار" className={INPUT + ' mt-1'} /></label>
            </>
          ) : (
            <>
              <div className={head ? 'hidden' : 'grid grid-cols-3 gap-2.5'}>
                <label className={LABEL}>{car ? 'أقل أيام' : 'أقل ليالي'}<input value={f.min_units} onChange={(e) => set('min_units', e.target.value.replace(/\D/g, ''))} inputMode="numeric" aria-label="أقل مدة" dir="ltr" className={INPUT + ' mt-1'} /></label>
                {car
                  ? <><label className={LABEL}>المقاعد<input value={f.seats} onChange={(e) => set('seats', e.target.value.replace(/\D/g, ''))} inputMode="numeric" aria-label="المقاعد" dir="ltr" className={INPUT + ' mt-1'} /></label>
                      <label className={LABEL}>الفتيس<select value={f.gear} onChange={(e) => set('gear', e.target.value)} aria-label="الفتيس" className={INPUT + ' mt-1'}><option value="auto">أوتوماتيك</option><option value="manual">مانيوال</option></select></label></>
                  : <><label className={LABEL}>الأفراد<input value={f.guests} onChange={(e) => set('guests', e.target.value.replace(/\D/g, ''))} inputMode="numeric" aria-label="الأفراد" dir="ltr" className={INPUT + ' mt-1'} /></label>
                      <label className={LABEL}>غرف النوم<input value={f.bedrooms} onChange={(e) => set('bedrooms', e.target.value.replace(/\D/g, ''))} inputMode="numeric" aria-label="غرف النوم" dir="ltr" className={INPUT + ' mt-1'} /></label></>}
              </div>
              {car && <label className="flex h-12 items-center gap-3 rounded-xl bg-[#F6F5F0] px-3.5 text-sm font-semibold"><input type="checkbox" checked={f.driver} onChange={(e) => set('driver', e.target.checked)} className="h-5 w-5 accent-[#2B4521]" />العربية بسواق</label>}
              <div>
                <span className={LABEL}>الصور (لحد 10، أول صورة هي الغلاف)</span>
                <div className="mt-1 flex flex-wrap gap-2">
                  {f.photos.map((p) => (
                    <span key={p} className="relative h-20 w-24 overflow-hidden rounded-xl"><img src={listingPhoto(p)} alt="" className="h-full w-full object-cover" />
                      <button onClick={() => set('photos', f.photos.filter((x) => x !== p))} aria-label="شيل الصورة" className="absolute end-1 top-1 flex h-7 w-7 items-center justify-center rounded-full bg-white/95"><X size={14} aria-hidden /></button></span>
                  ))}
                  {f.photos.length < 10 && <button onClick={() => file.current?.click()} disabled={busy} className="flex h-20 w-24 flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-[#9AA59C] text-xs font-bold text-[#2B4521]"><ImagePlus size={20} aria-hidden />{busy ? 'بترفع...' : 'ارفع صور'}</button>}
                </div>
                <input ref={file} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" onChange={(e) => { upload(e.target.files); e.target.value = '' }} />
              </div>
            </>
          )}
          <div className="flex gap-2"><button onClick={save} disabled={busy} className={YES + ' disabled:opacity-60'}>{busy ? 'لحظة...' : 'احفظ وانشر'}</button><button onClick={() => { setF(null); setMsg('') }} className={NO}>رجوع</button></div>
        </section>
      )}
    </div>
  )
}
