'use client'

// واجهة صاحب المحل (سوبرماركت / صيدلية): يستقبل الطلبات، ويختار أصنافه من الكتالوج الجاهز ويكتب السعر بس.
// الدخول بحساب جوجل المسجل على المحل من لوحة الأدمن.
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { haversine, pick } from '@/lib/sharm'
import { sharmAuth as db } from '@/lib/sharmAuth'
import CommissionDue from './CommissionDue'
import Alerts from './Alerts'
import MenuEditor from './MenuEditor'
import VoucherDesk from './VoucherDesk'
import TrackMap from './TrackMap'
import StoreCourier from './StoreCourier'

const ST: Record<string, string> = { new: 'جديد', accepted: 'بيتجهّز', on_the_way: 'في الطريق', delivered: 'اتسلّم', rejected: 'مرفوض', cancelled: 'ملغي', returning: 'راجع مع السواق', returned: 'رجع للمحل' }
const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'
const YES = 'h-12 flex-[2] rounded-xl bg-[#2B4521] text-[15px] font-bold text-white'
const NO = 'h-12 flex-1 rounded-xl border border-[#C9CFC6] bg-white text-[15px] font-semibold'
const money = (n: any) => `${Number(n || 0).toFixed(2).replace(/\.00$/, '')} ج`

export default function StoreClient() {
  const [email, setEmail] = useState<string | null | undefined>(undefined)
  const [stores, setStores] = useState<any[] | null>(null)
  const [sid, setSid] = useState('')
  const [tab, setTab] = useState<'orders' | 'catalog' | 'vouchers'>('orders')
  const [orders, setOrders] = useState<any[]>([])
  const [catalog, setCatalog] = useState<any[] | null>(null)
  const [prices, setPrices] = useState<Record<string, string>>({})
  const [q, setQ] = useState('')
  const [err, setErr] = useState('')

  useEffect(() => {
    db.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? null))
    const { data: sub } = db.auth.onAuthStateChange((_e, s) => setEmail(s?.user?.email ?? null))
    return () => sub.subscription.unsubscribe()
  }, [])

  const loadMe = useCallback(async () => {
    const { data, error } = await db.rpc('sharm_store_me')
    if (error) { setErr(error.message); setStores([]); return }
    const list = ((data as any)?.stores as any[]) || []
    setStores(list)
    setSid((cur) => cur || list[0]?.id || '')
  }, [])
  useEffect(() => { if (email) loadMe() }, [email, loadMe])

  const loadOrders = useCallback(async () => {
    if (!sid) return
    const { data } = await db.rpc('sharm_store_orders', { p_provider: sid })
    setOrders((data as any[]) || [])
  }, [sid])
  useEffect(() => {
    if (!sid) return
    loadOrders()
    const id = setInterval(loadOrders, 20000)
    return () => clearInterval(id)
  }, [sid, loadOrders])

  const loadCatalog = useCallback(async () => {
    if (!sid) return
    setCatalog(null)
    const { data, error } = await db.rpc('sharm_store_catalog', { p_provider: sid })
    if (error) { setErr(error.message); setCatalog([]); return }
    const cats = (data as any[]) || []
    setCatalog(cats)
    const p: Record<string, string> = {}
    cats.forEach((c) => c.products.forEach((x: any) => { if (x.price != null) p[x.id] = String(x.price) }))
    setPrices(p)
  }, [sid])
  // الكافيه والمطعم ليهم منيو خاص بيهم بدل الكتالوج الجاهز
  const hasMenu = !!stores?.find((s) => s.id === sid)?.menu
  useEffect(() => { if (sid && tab === 'catalog' && !hasMenu) loadCatalog() }, [sid, tab, loadCatalog, hasMenu])

  const store = stores?.find((s) => s.id === sid)
  const login = () => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/store` } })
  const logout = async () => { await db.auth.signOut(); setStores(null); setSid('') }

  const toggleOpen = async () => {
    if (!store) return
    const { error } = await db.rpc('sharm_store_set_available', { p_provider: sid, p_on: !store.is_available })
    if (error) setErr(error.message); else loadMe()
  }
  const setStatus = async (id: string, status: string) => {
    const { error } = await db.rpc('sharm_store_set_order_status', { p_order: id, p_status: status })
    if (!error) fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'c_order', id: id }) }).catch(() => {})
    if (error) setErr(error.message.includes('docs_required') ? 'ارفع مستنداتك الأول عشان تقبل طلبات جديدة.' : error.message.includes('order_with_driver') ? 'الأوردر مع السواق دلوقتي.' : error.message); else { if (status === 'accepted') fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'delivery', id: id }) }).catch(() => {}); loadOrders() }
  }
  const saveProduct = async (p: any, raw: string, available: boolean) => {
    const price = raw.trim() === '' ? null : Number(raw.replace(',', '.'))
    if (price !== null && (!isFinite(price) || price <= 0)) { setErr('اكتب السعر رقم صحيح.'); return }
    setErr('')
    const { error } = await db.rpc('sharm_store_set_product', { p_provider: sid, p_product: p.id, p_price: price, p_available: available })
    if (error) { setErr(error.message); return }
    setCatalog((cats) => (cats || []).map((c) => ({ ...c, products: c.products.map((x: any) => (x.id === p.id ? { ...x, price, available: price !== null && available } : x)) })))
  }

  const takeDelivery = async (id: string) => {
    const { error } = await db.rpc('sharm_store_take_delivery', { p_order: id })
    if (error) setErr(error.message.includes('driver_already_assigned') ? 'فيه سواق قبل الطلب خلاص.' : error.message); else loadOrders()
  }
  const setDelivery = async (mode: string, feeVal: number) => {
    const { error } = await db.rpc('sharm_store_set_delivery', { p_provider: sid, p_mode: mode, p_fee: feeVal })
    if (error) setErr(error.message); else loadMe()
  }
  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase()
    if (!needle) return catalog || []
    return (catalog || []).map((c) => ({ ...c, products: c.products.filter((p: any) => `${pick(p.brand, 'ar')} ${pick(p.brand, 'en')} ${pick(p.name, 'ar')} ${pick(p.name, 'en')}`.toLowerCase().includes(needle)) })).filter((c) => c.products.length)
  }, [catalog, q])
  const picked = (catalog || []).reduce((a, c) => a + c.products.filter((p: any) => p.price != null && p.available).length, 0)
  const newCount = orders.filter((o) => o.status === 'new').length

  const shell = (children: React.ReactNode) => (
    <div dir="rtl" lang="ar" className="min-h-dvh bg-[#F6F5F0] text-[#16201A]">
      <header className="flex items-center gap-3 bg-[#2B4521] px-4 py-3 text-white">
        <Link href="/"><img src="/madmona-logo.png" alt="" width={40} height={40} className="rounded-xl" /></Link>
        <div className="min-w-0 flex-1"><div className="truncate text-base font-bold">{store ? pick(store.name, 'ar') : 'واجهة المحل'}</div><div className="text-xs text-[#DCE6D6]">مضمونة · شرم الشيخ</div></div>
        {email && <button onClick={logout} className="h-10 rounded-xl bg-white/15 px-3 text-sm font-semibold">خروج</button>}
      </header>
      <main className="mx-auto flex max-w-2xl flex-col gap-3 p-4">{children}</main>
    </div>
  )

  if (email === undefined) return shell(<p className="text-sm text-[#55605A]">بنحمّل...</p>)
  if (!email) return shell(
    <div className={`${CARD} mx-auto mt-10 flex w-full max-w-sm flex-col gap-3 text-center`}>
      <h1 className="text-xl font-bold">دخول صاحب المحل</h1>
      <p className="text-sm leading-6 text-[#55605A]">ادخل بحساب جوجل اللي مضمونة سجّلته على محلك.</p>
      <button onClick={login} className="h-12 rounded-xl bg-[#2B4521] text-base font-bold text-white">ادخل بحساب جوجل</button>
      <Link href="/join" className="text-sm font-bold text-[#2B4521] underline">مش مسجل؟ سجّل محلك من هنا</Link>
    </div>,
  )
  if (stores === null) return shell(<p className="text-sm text-[#55605A]">بنحمّل محلاتك...</p>)
  if (!stores.length) return shell(
    <div className={`${CARD} mx-auto mt-10 flex w-full max-w-sm flex-col gap-3 text-center`}>
      <h1 className="text-xl font-bold">الإيميل ده مش مسجل على أي محل</h1>
      <p className="break-all text-sm text-[#55605A]" dir="ltr">{email}</p>
      <Link href="/join" className="flex h-12 items-center justify-center rounded-xl bg-[#FA8125] text-base font-bold text-[#16201A]">سجّل محلك من هنا</Link>
      <button onClick={logout} className="h-11 rounded-xl border border-[#2B4521] font-bold text-[#2B4521]">جرّب إيميل تاني</button>
    </div>,
  )

  return shell(
    <>
      {stores.length > 1 && (
        <select value={sid} onChange={(e) => { setSid(e.target.value); setCatalog(null); setOrders([]) }} aria-label="المحل" className="h-12 rounded-xl border border-[#C9CFC6] bg-white px-3 text-[15px] font-semibold">
          {stores.map((s) => <option key={s.id} value={s.id}>{pick(s.name, 'ar')}</option>)}
        </select>
      )}

      {store?.docs_due && <Link href={`/join?kind=${store?.kind}`} className="rounded-xl bg-[#FBE3E3] px-4 py-3 text-sm font-bold leading-6 text-[#8A1C1C] underline">ناقصك مستندات مطلوبة. ارفعها من هنا عشان تستقبل طلبات.</Link>}
      <div className="rounded-2xl bg-[#2B4521] px-4 py-3 text-sm font-semibold leading-6 text-white">فلوسك كاش كاملة من العميل.<br />مضمونة بتاخد نسبتها بس.</div>
      <CommissionDue id={sid} />
      <Link href="/share" className="flex h-12 items-center justify-center rounded-2xl border border-[#2B4521] bg-white text-sm font-bold text-[#2B4521]">شير واكسب: هات سواقين ومحلات وزباين وخد نصيبك</Link>
      <Alerts id={sid} count={newCount} />
      {hasMenu && <Link href="/host" className="flex h-12 items-center justify-center rounded-2xl border border-[#2B4521] bg-white text-sm font-bold text-[#2B4521]">حجز الترابيزات والعروض</Link>}

      {store?.status !== 'active' ? (
        <p className="rounded-xl bg-[#FDE7D3] px-4 py-3 text-sm font-bold text-[#7A3A05]">المحل موقوف من مضمونة. كلّمنا عشان نراجع الحساب.</p>
      ) : (
        <button onClick={toggleOpen} className={`flex h-14 items-center justify-between rounded-2xl px-4 text-base font-bold ${store.is_available ? 'bg-[#E7EEE2] text-[#2B4521]' : 'bg-[#FDE7D3] text-[#7A3A05]'}`}>
          <span>{store.is_available ? 'المحل مفتوح وبيستقبل طلبات' : 'المحل مقفول دلوقتي'}</span>
          <span className="rounded-xl bg-white px-3 py-1.5 text-sm">{store.is_available ? 'اقفل' : 'افتح'}</span>
        </button>
      )}

      <div className={`${CARD} flex flex-col gap-2`}>
        <div className="text-sm font-bold">التوصيل</div>
        <div className="flex gap-2">
          <button onClick={() => setDelivery('store', Number(store?.delivery_fee || 0))} className={`h-12 flex-1 rounded-xl border-2 text-sm font-bold ${store?.delivery_mode === 'store' ? 'border-[#2B4521] bg-[#F1F5EE]' : 'border-[#E4E7E2] bg-white'}`}>توصيلي أنا بسعري</button>
          <button onClick={() => setDelivery('madmona', 0)} className={`h-12 flex-1 rounded-xl border-2 text-sm font-bold ${store?.delivery_mode === 'madmona' ? 'border-[#2B4521] bg-[#F1F5EE]' : 'border-[#E4E7E2] bg-white'}`}>توصيل مضمونة بالسواقين</button>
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

      <div className="flex gap-1 rounded-2xl bg-[#E9E9E2] p-1">
        <button onClick={() => setTab('orders')} className={`h-11 flex-1 rounded-xl text-sm font-bold ${tab === 'orders' ? 'bg-white text-[#2B4521]' : 'text-[#3F4A43]'}`}>الطلبات{newCount ? ` (${newCount} جديد)` : ''}</button>
        <button onClick={() => setTab('catalog')} className={`h-11 flex-1 rounded-xl text-sm font-bold ${tab === 'catalog' ? 'bg-white text-[#2B4521]' : 'text-[#3F4A43]'}`}>{hasMenu ? 'المنيو' : 'أصنافي وأسعاري'}</button>
        {hasMenu && <button onClick={() => setTab('vouchers')} className={`h-11 flex-1 rounded-xl text-sm font-bold ${tab === 'vouchers' ? 'bg-white text-[#2B4521]' : 'text-[#3F4A43]'}`}>الفوتشرات</button>}
      </div>

      {err && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{err}</p>}

      <StoreCourier id={sid} on={orders.some((o) => o.status === 'on_the_way' && o.delivery_mode !== 'madmona')} />

      {tab === 'orders' && (
        <>
          {orders.length === 0 && <p className={`${CARD} text-center text-sm text-[#55605A]`}>لسه مفيش طلبات. أول ما طلب يوصل هيظهر هنا.</p>}
          {orders.map((o) => (
            <div key={o.id} className={`${CARD} flex flex-col gap-2`}>
              <div className="flex items-center justify-between">
                <span className={`rounded-full px-3 text-xs font-bold leading-6 ${o.status === 'new' ? 'bg-[#FDE7D3] text-[#7A3A05]' : 'bg-[#E7EEE2] text-[#2B4521]'}`}>{ST[o.status] || o.status}</span>
                <span className="text-xs text-[#55605A]" dir="ltr">#{o.code} · {new Date(o.created_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span>
              </div>
              <div className="text-sm font-bold">{o.customer_name} · <a href={`tel:${o.customer_phone}`} dir="ltr" className="text-[#2B4521] underline">{o.customer_phone}</a></div>
              {(o.delivery?.hotel || o.delivery?.room) && <div data-customer-address className="text-sm font-semibold">التوصيل إلى: {o.delivery?.hotel}{o.delivery?.room ? ` · أوضة ${o.delivery.room}` : ''}</div>}
              {o.delivery?.lat != null ? (
                <div data-customer-at className="flex flex-wrap items-center gap-2 text-sm">
                  <span>{store?.lat != null ? `مكان الزبون على بعد ${haversine(store.lat, store.lng, o.delivery.lat, o.delivery.lng).toFixed(1)} كم منك` : 'الزبون حدّد مكانه على الخريطة'}</span>
                  <a href={`https://www.google.com/maps/dir/?api=1&destination=${o.delivery.lat},${o.delivery.lng}`} target="_blank" rel="noreferrer" className="rounded-full bg-[#E7EEE2] px-3 text-xs font-bold leading-7 text-[#2B4521]">افتح الطريق لمكانه</a>
                </div>
              ) : ['new', 'accepted', 'on_the_way'].includes(o.status) && (
                <div className="rounded-lg bg-[#FDE7D3] px-3 py-1.5 text-xs font-bold leading-5 text-[#7A3A05]">الزبون ما حدّدش مكانه على الخريطة{o.delivery?.hotel ? '' : ' ولا كتب عنوان'}. كلّمه على رقمه قبل ما تخرج بالطلب.</div>
              )}
              {o.delivery?.lat != null && ['new', 'accepted', 'on_the_way'].includes(o.status) && <TrackMap driver={null} from={store?.lat != null ? { lat: store.lat, lng: store.lng } : null} to={o.delivery} t={() => ''} />}
              {o.notes && <div className="text-sm text-[#55605A]">ملاحظة: {o.notes}</div>}
              <ul className="rounded-xl bg-[#F6F5F0] p-3 text-sm leading-7">
                {o.items.map((i: any, k: number) => <li key={k} className="flex justify-between gap-3"><span>{`${pick(i.title?.brand, 'ar')} ${pick(i.title?.name, 'ar')}`.trim()} {i.title?.size} × {i.qty}</span><span className="whitespace-nowrap">{money(i.qty * i.unit_price)}</span></li>)}
              </ul>
              {Number(o.paid_voucher) > 0
                ? <><div className="flex items-center justify-between text-sm"><span>قيمة الأصناف</span><span className="font-bold">{money(o.items_total)}</span></div><div className="flex items-center justify-between text-sm text-[#2B4521]"><span>مدفوع من فوتشر الزبون</span><span className="font-bold">− {money(o.paid_voucher)}</span></div><div className="flex items-center justify-between"><span className="text-sm">هتحصّل كاش</span><span className="text-xl font-bold" data-store-cash>{money(Number(o.items_total) + (o.delivery_mode === 'madmona' ? 0 : Number(o.delivery_fee)) - Number(o.paid_voucher))}</span></div></>
                : <div className="flex items-center justify-between"><span className="text-sm">هتحصّل كاش</span><span className="text-xl font-bold">{money(o.items_total)}</span></div>}
              <div className="flex items-center justify-between text-sm"><span>نسبة مضمونة</span><span className="font-bold text-[#3F4A43]">{money(o.commission)}</span></div>
              <div className="flex items-center justify-between text-sm"><span>{o.delivery_mode === 'madmona' ? 'التوصيل: سواق مضمونة' : 'التوصيل: توصيلك'}</span><span className="font-bold text-[#3F4A43]">{money(o.delivery_fee)}</span></div>
              {o.delivery_mode === 'madmona' && o.status !== 'new' && (
                <div className="rounded-xl bg-[#F1F5EE] px-3 py-2 text-sm font-semibold text-[#2B4521]">
                  {!o.ride || o.ride.status === 'searching' ? (o.ride?.no_driver ? 'لسه مفيش سواق قبل الطلب. تقدر توصّله بنفسك بنفس سعر التوصيل، أو تستنى.' : 'بندوّر على سواق. السواق هيدفعلك قيمة الأوردر كاش لما ييجي.') : `السواق: ${pick(o.ride.driver, 'ar')}${o.ride.driver_phone ? ' · ' + o.ride.driver_phone : ''}`}
                </div>
              )}
              {o.status === 'new' && <div className="mt-1 flex gap-2"><button onClick={() => setStatus(o.id, 'accepted')} className={YES}>اقبل</button><button onClick={() => setStatus(o.id, 'rejected')} className={NO}>ارفض</button></div>}
              {o.status === 'accepted' && o.delivery_mode !== 'madmona' && <div className="mt-1 flex gap-2"><button onClick={() => setStatus(o.id, 'on_the_way')} className={YES}>خرج للتوصيل</button><button onClick={() => setStatus(o.id, 'cancelled')} className={NO}>الغِ</button></div>}
              {o.status === 'accepted' && o.delivery_mode === 'madmona' && <div className="mt-1 flex gap-2">{(!o.ride || o.ride.status === 'searching') && <button onClick={() => takeDelivery(o.id)} className={YES}>وصّله بنفسي</button>}<button onClick={() => setStatus(o.id, 'cancelled')} className={NO}>الغِ الطلب</button></div>}
              {o.status === 'returning' && (
                <div className="mt-1 flex flex-col gap-2 rounded-xl bg-[#FDE7D3] p-3">
                  <p className="text-sm font-bold leading-6 text-[#7A3A05]">الزبون ما استلمش. الأوردر راجع مع السواق، ورجّعله <span dir="ltr">{money(o.items_total)}</span> اللي دفعها.</p>
                  <button onClick={() => setStatus(o.id, 'returned')} className="h-12 rounded-xl bg-[#2B4521] text-[15px] font-bold text-white">استلمت المرتجع ورجّعت الفلوس للسواق</button>
                </div>
              )}
              {o.status === 'on_the_way' && o.delivery_mode !== 'madmona' && <div className="mt-1 flex gap-2"><button onClick={() => setStatus(o.id, 'delivered')} className={YES}>اتسلّم وحصّلت الكاش</button><button onClick={() => setStatus(o.id, 'returned')} className={NO}>الزبون ما استلمش</button></div>}
            </div>
          ))}
        </>
      )}

      {tab === 'catalog' && hasMenu && <MenuEditor sid={sid} kind={store?.kind} />}
      {tab === 'vouchers' && hasMenu && <VoucherDesk sid={sid} />}

      {tab === 'catalog' && !hasMenu && (
        <>
          <div className="rounded-2xl bg-white px-4 py-3 text-sm leading-6">الأصناف جاهزة. اكتب سعر الصنف اللي عندك بس، وهو يظهر للزبون. امسح السعر عشان تشيله. <b>اخترت {picked} صنف.</b></div>
          <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="دوّر على صنف أو ماركة" aria-label="بحث" className="h-12 rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none" />
          {catalog === null && <div className="h-40 animate-pulse rounded-2xl bg-white" />}
          {shown.map((c: any) => (
            <section key={c.id}>
              <h2 className="mb-1.5 text-sm font-bold text-[#3F4A43]">{pick(c.name, 'ar')} · {c.products.length}</h2>
              <div className="divide-y divide-[#E4E7E2] rounded-2xl bg-white">
                {c.products.map((p: any) => {
                  const has = p.price != null
                  return (
                    <div key={p.id} className="flex items-center gap-3 px-3 py-2.5">
                      <input type="checkbox" checked={has && p.available} disabled={!has} onChange={(e) => saveProduct(p, prices[p.id] || '', e.target.checked)} aria-label="متاح" className="h-6 w-6 shrink-0 accent-[#2B4521]" />
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold leading-5">{`${pick(p.brand, 'ar')} ${pick(p.name, 'ar')}`.trim()}</div>
                        <div className="text-xs text-[#55605A]">{p.size}{p.rx ? ' · يراجعه الصيدلي' : ''}</div>
                      </div>
                      <input value={prices[p.id] ?? ''} onChange={(e) => setPrices({ ...prices, [p.id]: e.target.value })}
                        onBlur={(e) => { if ((e.target.value.trim() || null) !== (p.price != null ? String(p.price) : null)) saveProduct(p, e.target.value, true) }}
                        onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
                        placeholder="السعر" inputMode="decimal" dir="ltr" aria-label={`سعر ${pick(p.name, 'ar')} ${p.size || ''}`}
                        className={`h-11 w-24 rounded-xl border px-2 text-center text-[15px] font-bold outline-none ${has ? 'border-[#2B4521] bg-[#F1F5EE]' : 'border-[#C9CFC6] bg-white'}`} />
                    </div>
                  )
                })}
              </div>
            </section>
          ))}
        </>
      )}
    </>,
  )
}
