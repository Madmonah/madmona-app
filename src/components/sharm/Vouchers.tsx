'use client'

// فوتشرات الكافيه/المطعم للزبون: يشوف الفوتشرات المعروضة ويطلب واحد (بياخد كود ويدفع تمنه للمكان، والمكان يفعّله)،
// ويشوف رصيد فوتشراته، ويضيف كود فوتشر معاه. الكود هو مفتاح الفوتشر، وبيتحفظ على الموبايل.
import Link from 'next/link'
import { useCallback, useEffect, useState } from 'react'
import { Ticket } from 'lucide-react'
import { sharmDb, pick } from '@/lib/sharm'

type T = (k: string) => string
export type ActiveVoucher = { code: string; balance: number }
const KEY = 'sharm_vouchers'
const INPUT = 'h-12 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none'
const num = (v: any) => Number(v || 0).toFixed(2).replace(/\.00$/, '')

export function voucherCodes(): string[] {
  try { return (JSON.parse(localStorage.getItem(KEY) || '[]') as string[]).filter((c) => /^[A-Z0-9]{6,12}$/.test(c)) } catch { return [] }
}
export function rememberVoucher(code: string) {
  const c = String(code || '').toUpperCase().trim()
  if (!/^[A-Z0-9]{6,12}$/.test(c)) return
  try { localStorage.setItem(KEY, JSON.stringify([c, ...voucherCodes().filter((x) => x !== c)].slice(0, 30))) } catch {}
}
export async function loadVouchers(): Promise<any[]> {
  const codes = voucherCodes()
  if (!codes.length) return []
  const { data } = await sharmDb.rpc('sharm_my_vouchers', { p_codes: codes })
  return (data as any[]) || []
}

export function VoucherCard({ v, t, lang, link }: { v: any; t: T; lang: string; link?: boolean }) {
  const egp = t('egp')
  const tone = v.status === 'active' ? 'bg-[#E2EEDB] text-[#2B4521]' : v.status === 'pending' ? 'bg-[#FDE7D3] text-[#7A3A05]' : 'bg-[#EEEDE6] text-[#3F4A43]'
  return (
    <div data-voucher={v.status} className="rounded-2xl border-2 border-dashed border-[#C9D6C0] bg-white p-3.5">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFE6CF] text-[#A84B06]"><Ticket size={22} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-bold leading-6">{pick(v.store, lang)}</div>
          <div className="truncate text-xs text-[#55605A]">{v.title}</div>
          <span className={`mt-1 inline-block rounded-full px-2.5 text-xs font-bold leading-6 ${tone}`}>{t('vs_' + v.status)}</span>
        </div>
        <div className="shrink-0 text-end">
          <div className="text-[11px] text-[#55605A]">{v.status === 'pending' ? t('total') : t('voucher_balance')}</div>
          <div className="text-xl font-bold leading-7" dir="ltr" data-voucher-balance>{num(v.status === 'pending' ? v.price : v.balance)} {egp}</div>
        </div>
      </div>
      <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl bg-[#F6F5F0] px-3 py-2">
        <span className="text-xs text-[#55605A]">{t('voucher_code')}</span>
        <span className="text-lg font-bold tracking-[.18em]" dir="ltr" data-voucher-code>{v.code}</span>
      </div>
      {v.status === 'pending' && <p className="mt-2 text-[13px] font-semibold leading-6 text-[#7A3A05]">{t('voucher_pending').replace('{price}', `${num(v.price)} ${egp}`).replace('{place}', pick(v.store, lang))}</p>}
      {link && v.status === 'active' && <Link href="/food" className="mt-2.5 flex h-11 items-center justify-center rounded-xl bg-[#2B4521] text-sm font-bold text-white">{t('order_from_here')}</Link>}
    </div>
  )
}

/** جوه صفحة المكان: فوتشراتي هنا + الفوتشرات المعروضة + إضافة كود. بيبلّغ الصفحة بالفوتشر الشغال عشان الدفع. */
export default function VoucherShelf({ storeId, t, lang, onActive }: { storeId: string; t: T; lang: string; onActive: (v: ActiveVoucher | null) => void }) {
  const [plans, setPlans] = useState<any[]>([])
  const [mine, setMine] = useState<any[]>([])
  const [buy, setBuy] = useState<any | null>(null)
  const [form, setForm] = useState({ name: '', phone: '' })
  const [code, setCode] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)
  const egp = t('egp')

  const load = useCallback(async () => {
    const [p, all] = await Promise.all([sharmDb.rpc('sharm_voucher_plans', { p_provider: storeId }), loadVouchers()])
    setPlans((p.data as any[]) || [])
    const here = all.filter((v) => v.store_id === storeId && v.status !== 'cancelled')
    setMine(here)
    const act = here.filter((v) => v.status === 'active' && Number(v.balance) > 0).sort((a, b) => Number(b.balance) - Number(a.balance))[0]
    onActive(act ? { code: act.code, balance: Number(act.balance) } : null)
  }, [storeId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    load()
    try { const c = JSON.parse(localStorage.getItem('sharm_customer') || 'null'); if (c) setForm({ name: c.name || '', phone: c.phone || '' }) } catch {}
    // الفوتشر المستني بيتفعّل من عند المكان: نتابعه
    const iv = setInterval(load, 15000)
    return () => clearInterval(iv)
  }, [load])

  const order = async () => {
    setBusy(true); setMsg('')
    const { data, error } = await sharmDb.rpc('sharm_voucher_buy', { p_plan: buy.id, p_name: form.name, p_phone: form.phone })
    setBusy(false)
    if (error) { setMsg(error.message.includes('phone_invalid') ? t('err_phone') : error.message.includes('too_many') ? t('err_too_many') : t('fill_required')); return }
    rememberVoucher((data as any).code)
    try { const old = JSON.parse(localStorage.getItem('sharm_customer') || '{}'); localStorage.setItem('sharm_customer', JSON.stringify({ ...old, name: form.name, phone: form.phone })) } catch {}
    fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'admin' }) }).catch(() => {})
    setBuy(null); load()
  }
  const add = async () => {
    setBusy(true); setMsg('')
    const c = code.toUpperCase().trim()
    const { data } = await sharmDb.rpc('sharm_my_vouchers', { p_codes: [c] })
    setBusy(false)
    const v = ((data as any[]) || [])[0]
    if (!v || v.store_id !== storeId || v.status === 'cancelled') { setMsg(t('voucher_bad')); return }
    rememberVoucher(c); setCode(''); load()
  }

  if (!plans.length && !mine.length) {
    // مفيش فوتشرات معروضة: نسيب بس خانة الكود لو معاه واحد
    return (
      <details className="rounded-2xl bg-white px-4 py-2.5 text-sm">
        <summary className="flex min-h-[40px] cursor-pointer items-center font-bold text-[#2B4521]">{t('have_voucher')}</summary>
        <div className="flex gap-2 pb-2 pt-1">
          <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 12))} placeholder={t('voucher_code')} aria-label={t('voucher_code')} dir="ltr" className={INPUT} />
          <button onClick={add} disabled={busy || code.trim().length < 6} className="h-12 shrink-0 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white disabled:opacity-50">{t('voucher_add')}</button>
        </div>
        {msg && <p role="alert" className="pb-2 text-sm font-semibold text-[#8A1C1C]">{msg}</p>}
      </details>
    )
  }

  return (
    <section data-voucher-shelf className="flex flex-col gap-2.5 rounded-2xl bg-[#FFF6EC] p-3.5">
      <h2 className="flex items-center gap-2 text-sm font-bold text-[#7A3A05]"><Ticket size={17} aria-hidden />{t('vouchers')}</h2>
      {mine.map((v) => <VoucherCard key={v.code} v={v} t={t} lang={lang} />)}
      {plans.map((p) => (
        <div key={p.id} data-voucher-plan className="flex items-center gap-3 rounded-2xl bg-white p-3">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-bold">{p.title}</div>
            <div className="text-[13px] leading-5 text-[#3F4A43]">{t('voucher_deal').replace('{price}', `${num(p.price)} ${egp}`).replace('{value}', `${num(p.value)} ${egp}`)}</div>
          </div>
          <button onClick={() => { setBuy(p); setMsg('') }} className="h-11 shrink-0 rounded-xl bg-[#FA8125] px-3.5 text-sm font-bold text-[#16201A]">{t('voucher_buy')}</button>
        </div>
      ))}
      {buy && (
        <div data-voucher-form className="flex flex-col gap-2.5 rounded-2xl bg-white p-3.5">
          <div className="text-sm font-bold">{buy.title} · <span dir="ltr">{num(buy.price)} {egp}</span></div>
          <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder={t('your_name')} aria-label={t('your_name')} autoComplete="name" className={INPUT} />
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} placeholder={t('your_phone')} aria-label={t('your_phone')} inputMode="tel" autoComplete="tel" dir="ltr" className={INPUT} />
          <div className="flex gap-2">
            <button onClick={order} disabled={busy || !form.name.trim() || !form.phone.trim()} className="h-12 flex-[2] rounded-xl bg-[#2B4521] text-sm font-bold text-white disabled:opacity-50">{busy ? t('sending') : t('voucher_buy')}</button>
            <button onClick={() => setBuy(null)} className="h-12 flex-1 rounded-xl border border-[#C9CFC6] bg-white text-sm font-semibold">{t('cancel')}</button>
          </div>
        </div>
      )}
      <div className="flex gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value.toUpperCase().slice(0, 12))} placeholder={t('have_voucher')} aria-label={t('voucher_code')} dir="ltr" className={INPUT} />
        <button onClick={add} disabled={busy || code.trim().length < 6} className="h-12 shrink-0 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white disabled:opacity-50">{t('voucher_add')}</button>
      </div>
      {msg && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-3.5 py-2 text-sm font-semibold text-[#8A1C1C]">{msg}</p>}
    </section>
  )
}
