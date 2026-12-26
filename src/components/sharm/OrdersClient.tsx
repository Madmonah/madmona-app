'use client'

// «طلباتي»: كل طلب أو مشوار أو حجز عمله الزبون من الموبايل ده، الشغال فوق بتفاصيله وخريطة تتبّع السواق، والقديم تحت.
// الصفحة بتتحدّث لوحدها كل 6 ثواني طول ما فيه حاجة شغالة. ومنها يقدر يلاقي طلب عمله من موبايل تاني بالكود ورقم الموبايل.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { ClipboardList, Search } from 'lucide-react'
import { sharmDb, type Boot } from '@/lib/sharm'
import { useLang } from './useLang'
import { useMoney } from './useMoney'
import PageShell from './PageShell'
import NotifyMe from './NotifyMe'
import { OrderCard, RideCard, RentalCard } from './Activity'
import { VoucherCard, loadVouchers } from './Vouchers'
import { loadActivity, isActive, remember, type Activity, type MyKind } from './my'

const INPUT = 'h-12 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none'

export default function OrdersClient({ boot }: { boot: Boot }) {
  const { lang, setLang, t } = useLang(boot)
  const fx = useMoney(lang)
  const [a, setA] = useState<Activity | null>(null)
  const [ready, setReady] = useState(false)
  const [find, setFind] = useState({ code: '', phone: '' })
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const [vouchers, setVouchers] = useState<any[]>([])

  const load = useCallback(async () => { const [d, v] = await Promise.all([loadActivity(), loadVouchers()]); if (d) setA(d); setVouchers(v.filter((x) => x.status !== 'cancelled')); setReady(true) }, [])

  const rows = a
    ? [...a.orders.map((row) => ({ k: 'order' as MyKind, row })), ...a.rides.map((row) => ({ k: 'ride' as MyKind, row })), ...a.rentals.map((row) => ({ k: 'rental' as MyKind, row }))]
        .sort((x, y) => String(y.row.created_at).localeCompare(String(x.row.created_at)))
    : []
  const now = rows.filter((x) => isActive(x.k, x.row.status))
  const past = rows.filter((x) => !isActive(x.k, x.row.status))
  const live = now.length > 0

  useEffect(() => {
    load()
    try { const c = JSON.parse(localStorage.getItem('sharm_customer') || 'null'); if (c?.phone) setFind((f) => ({ ...f, phone: c.phone })) } catch {}
    const again = () => { if (document.visibilityState === 'visible') load() }
    window.addEventListener('sharm-my', load)
    document.addEventListener('visibilitychange', again)
    return () => { window.removeEventListener('sharm-my', load); document.removeEventListener('visibilitychange', again) }
  }, [load])

  useEffect(() => {
    const iv = setInterval(load, live ? 6000 : 30000)
    return () => clearInterval(iv)
  }, [load, live])

  const lookup = async () => {
    setBusy(true); setMsg('')
    const { data, error } = await sharmDb.rpc('sharm_find', { p_code: find.code, p_phone: find.phone })
    setBusy(false)
    if (error) { setMsg(error.message.includes('phone_invalid') ? t('err_phone') : t('err_generic')); return }
    if (!data) { setMsg(t('find_none')); return }
    const hit = data as { kind: MyKind; id: string }
    remember(hit.kind, hit.id); setFind((f) => ({ ...f, code: '' })); load()
  }

  const card = ({ k, row }: { k: MyKind; row: any }) =>
    k === 'order' ? <OrderCard key={row.id} o={row} t={t} lang={lang} fx={fx} onChange={load} />
      : k === 'ride' ? <RideCard key={row.id} r={row} t={t} lang={lang} fx={fx} onChange={load} />
        : <RentalCard key={row.id} b={row} t={t} lang={lang} fx={fx} onChange={load} />

  return (
    <PageShell boot={boot} lang={lang} setLang={setLang} t={t} title={t('nav_orders')} active="/orders">
      {rows.length > 0 && <NotifyMe t={t} lang={lang} />}

      {!ready && <div className="h-28 animate-pulse rounded-2xl bg-white" />}

      {ready && rows.length === 0 && (
        <section data-empty className="flex flex-col items-center gap-3 rounded-2xl bg-white p-6 text-center shadow-[0_1px_6px_rgba(22,32,26,.08)]">
          <span className="flex h-16 w-16 items-center justify-center rounded-3xl bg-[#E2EEDB]"><ClipboardList size={30} className="text-[#2B4521]" aria-hidden /></span>
          <p className="text-sm font-semibold leading-7">{t('orders_empty')}</p>
          <Link href="/" className="flex h-12 items-center justify-center rounded-2xl bg-[#FA8125] px-6 text-sm font-bold text-[#16201A]">{t('order_browse')}</Link>
        </section>
      )}

      {now.length > 0 && <h2 className="flex items-center gap-2 text-base font-bold"><span className="h-2.5 w-2.5 animate-pulse rounded-full bg-[#FA8125]" aria-hidden />{t('orders_now')}</h2>}
      {now.map(card)}
      {past.length > 0 && <h2 className="mt-1 text-base font-bold">{t('orders_past')}</h2>}
      {past.map(card)}

      {vouchers.length > 0 && <h2 className="mt-1 text-base font-bold">{t('my_vouchers')}</h2>}
      {vouchers.map((v) => <VoucherCard key={v.code} v={v} t={t} lang={lang} link />)}

      <section className="mt-1 flex flex-col gap-2.5 rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
        <h2 className="text-base font-bold">{t('find_order')}</h2>
        <p className="text-xs leading-5 text-[#55605A]">{t('find_hint')}</p>
        <div className="grid grid-cols-5 gap-2.5">
          <input value={find.code} onChange={(e) => setFind({ ...find, code: e.target.value.toUpperCase().slice(0, 12) })} placeholder={t('order_code')} aria-label={t('order_code')} dir="ltr" autoCapitalize="characters" className={`${INPUT} col-span-2`} />
          <input value={find.phone} onChange={(e) => setFind({ ...find, phone: e.target.value })} placeholder={t('your_phone')} aria-label={t('your_phone')} inputMode="tel" autoComplete="tel" dir="ltr" className={`${INPUT} col-span-3`} />
        </div>
        {msg && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{msg}</p>}
        <button onClick={lookup} disabled={busy || find.code.trim().length < 4 || !find.phone.trim()} className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#2B4521] text-sm font-bold text-white disabled:bg-[#D8D9D2] disabled:text-[#3F4A43]"><Search size={17} aria-hidden />{busy ? t('sending') : t('find_btn')}</button>
      </section>
    </PageShell>
  )
}
