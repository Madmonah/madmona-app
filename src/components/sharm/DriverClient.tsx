'use client'

// واجهة السواق: يشوف الطلبات المفتوحة (مشاوير، توصيلات للمحلات، توصيل أوردرات)، يقبل بسعر الزبون أو يعرض سعره،
// وفي توصيل الأوردرات بيشوف قيمة الأوردر اللي هيدفعها للمحل. الدخول بحساب جوجل المسجل على السواق.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { pick } from '@/lib/sharm'
import { sharmAuth as db } from '@/lib/sharmAuth'
import CommissionDue from './CommissionDue'
import Alerts from './Alerts'
import DriverLocation from './DriverLocation'
import DriverMap from './DriverMap'
import { AvatarPicker } from './Avatar'

const KIND: Record<string, string> = { delivery: 'توصيل أوردر', shop_trip: 'توصيلة لمكان', ride: 'مشوار' }
const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'
const YES = 'h-12 flex-[2] rounded-xl bg-[#2B4521] text-[15px] font-bold text-white'
const NO = 'h-12 flex-1 rounded-xl border border-[#C9CFC6] bg-white text-[15px] font-semibold'
const cur = (c: string) => (c === 'USD' ? '$' : 'ج')
const spot = (x: any) => [pick(typeof x?.name === 'string' ? { default: x.name } : x?.name, 'ar'), x?.hotel, x?.room ? `أوضة ${x.room}` : ''].filter(Boolean).join(' · ') || 'موقع على الخريطة'

export default function DriverClient() {
  const [email, setEmail] = useState<string | null | undefined>(undefined)
  const [drivers, setDrivers] = useState<any[] | null>(null)
  const [did, setDid] = useState('')
  const [board, setBoard] = useState<{ open: any[]; mine: any[] }>({ open: [], mine: [] })
  const [offers, setOffers] = useState<Record<string, string>>({})
  const [err, setErr] = useState('')
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(null)

  useEffect(() => {
    db.auth.getSession().then(({ data }) => setEmail(data.session?.user?.email ?? null))
    const { data: sub } = db.auth.onAuthStateChange((_e, s) => setEmail(s?.user?.email ?? null))
    return () => sub.subscription.unsubscribe()
  }, [])

  const loadMe = useCallback(async () => {
    const { data, error } = await db.rpc('sharm_driver_me')
    if (error) { setErr(error.message); setDrivers([]); return }
    const list = ((data as any)?.drivers as any[]) || []
    setDrivers(list)
    setDid((c) => c || list[0]?.id || '')
  }, [])
  useEffect(() => { if (email) loadMe() }, [email, loadMe])

  const loadBoard = useCallback(async () => {
    if (!did) return
    const { data, error } = await db.rpc('sharm_driver_board', { p_driver: did })
    if (!error && data) setBoard(data as any)
  }, [did])
  useEffect(() => {
    if (!did) return
    loadBoard()
    const id = setInterval(loadBoard, 10000)
    return () => clearInterval(id)
  }, [did, loadBoard])

  const me = drivers?.find((d) => d.id === did)
  const login = () => db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: `${window.location.origin}/driver` } })
  const logout = async () => { await db.auth.signOut(); setDrivers(null); setDid('') }
  const run = async (fn: string, args: any) => {
    setErr('')
    const { error } = await db.rpc(fn, args)
    if (!error && args?.p_ride) fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'c_ride', id: args.p_ride }) }).catch(() => {})
    if (error) setErr(error.message.includes('ride_taken') ? 'الطلب ده سواق تاني أخده.' : error.message.includes('docs_required') ? 'ارفع مستنداتك الأول عشان تقبل طلبات جديدة.' : error.message.includes('driver_not_active') ? 'حسابك موقوف.' : error.message)
    loadBoard(); loadMe()
  }
  const sendOffer = (r: any) => {
    const v = Number((offers[r.id] || '').replace(',', '.'))
    if (!isFinite(v) || v <= 0) { setErr('اكتب السعر اللي تعرضه.'); return }
    run('sharm_driver_offer', { p_driver: did, p_ride: r.id, p_fare: v, p_eta: null })
  }

  const shell = (children: React.ReactNode) => (
    <div dir="rtl" lang="ar" className="min-h-dvh bg-[#F6F5F0] text-[#16201A]">
      <header className="flex items-center gap-3 bg-[#2B4521] px-4 py-3 text-white">
        <Link href="/"><img src="/madmona-logo.png" alt="" width={40} height={40} className="rounded-xl" /></Link>
        <div className="min-w-0 flex-1"><div className="truncate text-base font-bold">{me ? pick(me.name, 'ar') : 'واجهة السواق'}</div><div className="text-xs text-[#DCE6D6]">مضمونة · شرم الشيخ</div></div>
        {email && <button onClick={logout} className="h-10 rounded-xl bg-white/15 px-3 text-sm font-semibold">خروج</button>}
      </header>
      <main className="mx-auto flex max-w-2xl flex-col gap-3 p-4">{children}</main>
    </div>
  )

  if (email === undefined) return shell(<p className="text-sm text-[#55605A]">بنحمّل...</p>)
  if (!email) return shell(
    <div className={`${CARD} mx-auto mt-10 flex w-full max-w-sm flex-col gap-3 text-center`}>
      <h1 className="text-xl font-bold">دخول السواق</h1>
      <p className="text-sm leading-6 text-[#55605A]">ادخل بحساب جوجل اللي مضمونة سجّلته عليك.</p>
      <button onClick={login} className="h-12 rounded-xl bg-[#2B4521] text-base font-bold text-white">ادخل بحساب جوجل</button>
      <Link href="/join?kind=driver" className="text-sm font-bold text-[#2B4521] underline">مش مسجل؟ سجّل كسواق من هنا</Link>
    </div>,
  )
  if (drivers === null) return shell(<p className="text-sm text-[#55605A]">بنحمّل حسابك...</p>)
  if (!drivers.length) return shell(
    <div className={`${CARD} mx-auto mt-10 flex w-full max-w-sm flex-col gap-3 text-center`}>
      <h1 className="text-xl font-bold">الإيميل ده مش مسجل كسواق</h1>
      <p className="break-all text-sm text-[#55605A]" dir="ltr">{email}</p>
      <Link href="/join?kind=driver" className="flex h-12 items-center justify-center rounded-xl bg-[#FA8125] text-base font-bold text-[#16201A]">سجّل كسواق من هنا</Link>
      <button onClick={logout} className="h-11 rounded-xl border border-[#2B4521] font-bold text-[#2B4521]">جرّب إيميل تاني</button>
    </div>,
  )

  return shell(
    <>
      {drivers.length > 1 && (
        <select value={did} onChange={(e) => setDid(e.target.value)} aria-label="السواق" className="h-12 rounded-xl border border-[#C9CFC6] bg-white px-3 text-[15px] font-semibold">
          {drivers.map((d) => <option key={d.id} value={d.id}>{pick(d.name, 'ar')}</option>)}
        </select>
      )}
      {me?.docs_due && <Link href={'/join?kind=driver'} className="rounded-xl bg-[#FBE3E3] px-4 py-3 text-sm font-bold leading-6 text-[#8A1C1C] underline">ناقصك صور العربية أو مستندات مطلوبة. ارفعها من هنا عشان تستقبل طلبات.</Link>}
      <DriverMap me={pos} name={pick(me?.name, 'ar')} avatar={me?.avatar_path} open={board.open} mine={board.mine} />
      <div className="rounded-2xl bg-[#2B4521] px-4 py-3 text-sm font-semibold leading-6 text-white">فلوسك كاش كاملة من الزبون.<br />مضمونة بتاخد نسبتها بس.</div>
      <CommissionDue id={did} />
      <Link href="/share" className="flex h-12 items-center justify-center rounded-2xl border border-[#2B4521] bg-white text-sm font-bold text-[#2B4521]">شير واكسب: هات سواقين ومحلات وزباين وخد نصيبك</Link>
      <Alerts id={did} count={board.open.length} />
      {/* الموقع بيتبعت وهو «متاح»، وكمان طول ما معاه مشوار أو توصيلة حتى لو مش متاح، عشان الزبون يتابعه */}
      <DriverLocation id={did} on={!!me?.is_available || board.mine.length > 0} job={board.mine.length > 0} onPos={setPos} />
      <AvatarPicker id={did} name={pick(me?.name, 'ar')} path={me?.avatar_path} onChange={loadMe} />

      {me?.status !== 'active' ? (
        <p className="rounded-xl bg-[#FDE7D3] px-4 py-3 text-sm font-bold text-[#7A3A05]">حسابك موقوف من مضمونة. كلّمنا عشان نراجع الحساب.</p>
      ) : (
        <button onClick={() => run('sharm_driver_set_available', { p_driver: did, p_on: !me.is_available })} className={`flex h-14 items-center justify-between rounded-2xl px-4 text-base font-bold ${me.is_available ? 'bg-[#E7EEE2] text-[#2B4521]' : 'bg-[#FDE7D3] text-[#7A3A05]'}`}>
          <span>{me.is_available ? 'متاح دلوقتي' : 'مش متاح'}</span>
          <span className="rounded-xl bg-white px-3 py-1.5 text-sm">{me.is_available ? 'وقّف' : 'ابدأ'}</span>
        </button>
      )}

      {err && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{err}</p>}

      {board.mine.length > 0 && <h2 className="text-sm font-bold text-[#3F4A43]">شغلك الحالي ({board.mine.length})</h2>}
      {board.mine.map((r) => (
        <div key={r.id} className={`${CARD} flex flex-col gap-2 border-2 border-[#2B4521]`}>
          <div className="flex items-center justify-between"><span className="rounded-full bg-[#E7EEE2] px-3 text-xs font-bold leading-6 text-[#2B4521]">{KIND[r.service] || r.service}</span><span className="text-xs text-[#55605A]" dir="ltr">#{r.code}</span></div>
          <div className="text-sm"><b>من:</b> {spot(r.pickup)}</div>
          <div className="text-sm"><b>إلى:</b> {spot(r.dropoff)}</div>
          <div className="text-sm font-bold">{r.customer_name} · <a href={`tel:${r.customer_phone}`} dir="ltr" className="text-[#2B4521] underline">{r.customer_phone}</a></div>
          {r.order_amount != null && <div className="flex items-center justify-between rounded-xl bg-[#FDE7D3] px-3 py-2"><span className="text-sm font-bold">هتدفع للمحل قيمة الأوردر</span><span className="text-lg font-bold">{Number(r.order_amount)} ج</span></div>}
          <div className="flex items-center justify-between"><span className="text-sm">{r.order_amount != null ? 'هتحصّل من الزبون (الأوردر + التوصيل)' : 'هتحصّل كاش من الزبون'}</span><span className="text-xl font-bold" dir="ltr">{r.order_amount != null ? Number(r.order_amount) + Number(r.final_fare) : Number(r.final_fare)} {cur(r.currency)}</span></div>
          <div className="flex items-center justify-between text-sm"><span>نسبة مضمونة</span><span className="font-bold text-[#3F4A43]">{Number(r.commission)} ج</span></div>
          <div className="mt-1 flex gap-2">
            {r.status === 'accepted' && <button onClick={() => run('sharm_driver_set_status', { p_driver: did, p_ride: r.id, p_status: 'started' })} className={YES}>{r.order_amount != null ? 'استلمت الأوردر من المحل' : 'الزبون ركب'}</button>}
            {r.status === 'started' && <button onClick={() => run('sharm_driver_set_status', { p_driver: did, p_ride: r.id, p_status: 'done' })} className={YES}>{r.order_amount != null ? 'سلّمت الأوردر وحصّلت الكاش' : 'وصّلت وحصّلت الكاش'}</button>}
            {r.status === 'accepted' && <button onClick={() => run('sharm_driver_set_status', { p_driver: did, p_ride: r.id, p_status: 'cancelled' })} className={NO}>اعتذر</button>}
            {r.status === 'started' && r.order_amount != null && <button onClick={() => run('sharm_driver_set_status', { p_driver: did, p_ride: r.id, p_status: 'not_received' })} className={NO}>الزبون ما استلمش</button>}
            {r.status === 'returning' && <p className="w-full rounded-xl bg-[#FDE7D3] px-3 py-2 text-sm font-bold leading-6 text-[#7A3A05]">رجّع الأوردر للمحل واستلم منه <span dir="ltr">{Number(r.order_amount)} ج</span> اللي دفعتها. المحل هو اللي هيقفل الطلب.</p>}
          </div>
        </div>
      ))}

      <h2 className="text-sm font-bold text-[#3F4A43]">طلبات مفتوحة ({board.open.length})</h2>
      {board.open.length === 0 && <p className={`${CARD} text-center text-sm text-[#55605A]`}>مفيش طلبات دلوقتي. الصفحة بتتحدّث لوحدها.</p>}
      {board.open.map((r) => (
        <div key={r.id} id={`job-${r.id}`} className={`${CARD} flex flex-col gap-2`}>
          <div className="flex items-center justify-between"><span className="rounded-full bg-[#FDE7D3] px-3 text-xs font-bold leading-6 text-[#7A3A05]">{KIND[r.service] || r.service}</span><span className="text-xs text-[#55605A]" dir="ltr">#{r.code} · {new Date(r.created_at).toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })}</span></div>
          <div className="text-sm"><b>من:</b> {spot(r.pickup)}</div>
          <div className="text-sm"><b>إلى:</b> {spot(r.dropoff)}</div>
          {r.order_amount != null && <div className="flex items-center justify-between rounded-xl bg-[#FDE7D3] px-3 py-2"><span className="text-sm font-bold">هتدفع للمحل قيمة الأوردر</span><span className="text-lg font-bold">{Number(r.order_amount)} ج</span></div>}
          <div className="flex items-center justify-between"><span className="text-sm">{r.order_amount != null ? 'الزبون عارض للتوصيل' : 'الزبون عارض'}</span><span className="text-xl font-bold" dir="ltr">{Number(r.offered_fare)} {cur(r.currency)}</span></div>
          {r.reference_fare != null && <div className="flex items-center justify-between text-sm"><span>التعريفة الرسمية للمقارنة (تقريبي)</span><span className="font-bold text-[#3F4A43]">{Number(r.reference_fare)} ج</span></div>}
          {r.my_offer != null && <div className="text-sm font-bold text-[#2B4521]">عرضك الحالي: <span dir="ltr">{Number(r.my_offer)} {cur(r.currency)}</span>. مستني رد الزبون.</div>}
          <div className="mt-1 flex gap-2">
            <button onClick={() => run('sharm_driver_accept', { p_driver: did, p_ride: r.id })} disabled={me?.status !== 'active'} className={`${YES} disabled:opacity-50`}>اقبل بـ <span dir="ltr">{Number(r.offered_fare)} {cur(r.currency)}</span></button>
          </div>
          <div className="flex gap-2">
            <input value={offers[r.id] ?? ''} onChange={(e) => setOffers({ ...offers, [r.id]: e.target.value })} placeholder={`سعرك (${cur(r.currency)})`} inputMode="decimal" dir="ltr" aria-label="سعرك" className="h-12 min-w-0 flex-1 rounded-xl border border-[#C9CFC6] px-3 text-center text-[15px] font-bold outline-none" />
            <button onClick={() => sendOffer(r)} disabled={me?.status !== 'active'} className={`${NO} disabled:opacity-50`}>اعرض سعرك</button>
          </div>
        </div>
      ))}
    </>,
  )
}
