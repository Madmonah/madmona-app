'use client'

// فوتشرات الكافيه/المطعم من لوحة صاحبه: يحدد الفوتشرات اللي بيبيعها (السعر والرصيد)، يفعّل الفوتشر لما الزبون يدفع تمنه،
// ويتابع الأرصدة المفتوحة. فلوس الفوتشر بتدخل له مباشرة.
import { useCallback, useEffect, useState } from 'react'
import { Plus } from 'lucide-react'
import { sharmAuth as db } from '@/lib/sharmAuth'

const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'
const INPUT = 'h-12 w-full rounded-xl border border-[#C9CFC6] bg-white px-3.5 text-[15px] outline-none'
const money = (n: any) => `${Number(n || 0).toFixed(2).replace(/\.00$/, '')} ج`
const ST: Record<string, string> = { pending: 'مستني الدفع', active: 'شغال', used: 'رصيده خلص', cancelled: 'ملغي' }

export default function VoucherDesk({ sid }: { sid: string }) {
  const [d, setD] = useState<any>(null)
  const [f, setF] = useState<{ title: string; price: string; value: string } | null>(null)
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  const load = useCallback(async () => {
    const { data, error } = await db.rpc('sharm_store_vouchers', { p_provider: sid })
    if (error) setMsg(error.message); else setD(data)
  }, [sid])
  useEffect(() => { setD(null); load(); const iv = setInterval(load, 20000); return () => clearInterval(iv) }, [load])

  const savePlan = async () => {
    if (!f) return
    const price = Number(f.price.replace(',', '.')), value = f.value.trim() ? Number(f.value.replace(',', '.')) : price
    if (!isFinite(price) || price <= 0) { setMsg('اكتب سعر الفوتشر.'); return }
    if (!isFinite(value) || value < price) { setMsg('الرصيد لازم يساوي السعر أو يزيد عنه.'); return }
    setBusy(true); setMsg('')
    const { error } = await db.rpc('sharm_voucher_plan_save', { p_provider: sid, p_id: null, p_data: { title: f.title, price, value } })
    setBusy(false)
    if (error) { setMsg('الفوتشر ما اتحفظش. راجع الأرقام.'); return }
    setF(null); load()
  }
  const togglePlan = async (p: any) => { await db.rpc('sharm_voucher_plan_save', { p_provider: sid, p_id: p.id, p_data: { title: p.title, price: p.price, value: p.value, active: !p.active } }); load() }
  const act = async (code: string, action: 'activate' | 'cancel') => {
    setBusy(true); setMsg('')
    const { error } = await db.rpc('sharm_voucher_set', { p_provider: sid, p_code: code, p_action: action })
    setBusy(false)
    if (error) setMsg('الفوتشر ده اتفعّل أو اتلغى قبل كده.')
    else fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ kind: 'admin' }) }).catch(() => {})
    load()
  }

  const pending = (d?.vouchers || []).filter((v: any) => v.status === 'pending')
  const rest = (d?.vouchers || []).filter((v: any) => v.status !== 'pending')
  return (
    <div data-voucher-desk className="flex flex-col gap-3">
      <div className="rounded-2xl bg-white px-4 py-3 text-sm leading-6">الزبون يطلب الفوتشر من التطبيق وياخد كود. لما يدفعلك تمنه، فعّله من هنا، وبعدها طلباته بتتخصم من رصيده.{d && <> <b>بعت فوتشرات بـ {money(d.sold)}</b>، والرصيد اللي لسه عند الزباين {money(d.open_balance)}.</>}</div>
      {msg && <p role="alert" className="rounded-xl bg-[#FBE3E3] px-4 py-2 text-sm font-semibold text-[#8A1C1C]">{msg}</p>}

      {pending.length > 0 && <h2 className="text-sm font-bold text-[#7A3A05]">مستنيين التفعيل ({pending.length})</h2>}
      {pending.map((v: any) => (
        <div key={v.code} data-voucher-pending className={`${CARD} flex flex-col gap-2 border-2 border-[#FA8125]`}>
          <div className="flex items-center justify-between gap-3"><span className="text-xl font-bold tracking-[.18em]" dir="ltr">{v.code}</span><span className="text-lg font-bold">{money(v.price)}</span></div>
          <div className="text-sm font-bold">{v.name} · <a href={`tel:${v.phone}`} dir="ltr" className="text-[#2B4521] underline">{v.phone}</a></div>
          <div className="text-xs text-[#55605A]">{v.title} · رصيد {money(v.value)}</div>
          <div className="flex gap-2">
            <button onClick={() => act(v.code, 'activate')} disabled={busy} className="h-12 flex-[2] rounded-xl bg-[#2B4521] text-[15px] font-bold text-white disabled:opacity-60">استلمت {money(v.price)} · فعّل</button>
            <button onClick={() => act(v.code, 'cancel')} disabled={busy} className="h-12 flex-1 rounded-xl border border-[#C9CFC6] bg-white text-[15px] font-semibold disabled:opacity-60">الغِ</button>
          </div>
        </div>
      ))}

      <h2 className="text-sm font-bold text-[#3F4A43]">الفوتشرات اللي بتبيعها</h2>
      {(d?.plans || []).length === 0 && !f && <p className={`${CARD} text-center text-sm leading-6 text-[#55605A]`}>لسه ما حددتش فوتشرات. ضيف واحد، مثلًا: الزبون يدفع 500 وياخد رصيد 550.</p>}
      {(d?.plans || []).map((p: any) => (
        <div key={p.id} data-voucher-plan-row className={`flex items-center gap-3 rounded-2xl bg-white px-4 py-3 ${p.active ? '' : 'opacity-55'}`}>
          <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{p.title}</div><div className="text-xs text-[#55605A]">يدفع {money(p.price)} · ياخد رصيد {money(p.value)}{!p.active && ' · موقوف'}</div></div>
          <input type="checkbox" checked={p.active} onChange={() => togglePlan(p)} aria-label="معروض" className="h-6 w-6 shrink-0 accent-[#2B4521]" />
        </div>
      ))}
      {!f && <button onClick={() => { setMsg(''); setF({ title: '', price: '', value: '' }) }} className="flex h-12 items-center justify-center gap-2 rounded-2xl border border-[#2B4521] bg-white text-sm font-bold text-[#2B4521]"><Plus size={18} aria-hidden />ضيف فوتشر</button>}
      {f && (
        <div className={`${CARD} flex flex-col gap-2.5`}>
          <label className="text-xs font-semibold text-[#55605A]">اسم الفوتشر (اختياري)
            <input value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} placeholder="مثلًا: فوتشر الأسبوع" className={`${INPUT} mt-1`} />
          </label>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="text-xs font-semibold text-[#55605A]">الزبون يدفع (ج)
              <input value={f.price} onChange={(e) => setF({ ...f, price: e.target.value.replace(/[^0-9.,]/g, '') })} inputMode="decimal" dir="ltr" placeholder="500" className={`${INPUT} mt-1 text-center font-bold`} />
            </label>
            <label className="text-xs font-semibold text-[#55605A]">ياخد رصيد (ج)
              <input value={f.value} onChange={(e) => setF({ ...f, value: e.target.value.replace(/[^0-9.,]/g, '') })} inputMode="decimal" dir="ltr" placeholder="550" className={`${INPUT} mt-1 text-center font-bold`} />
            </label>
          </div>
          <div className="flex gap-2">
            <button onClick={savePlan} disabled={busy} className="h-12 flex-[2] rounded-xl bg-[#2B4521] text-[15px] font-bold text-white disabled:opacity-60">احفظ الفوتشر</button>
            <button onClick={() => { setF(null); setMsg('') }} className="h-12 flex-1 rounded-xl border border-[#C9CFC6] bg-white text-[15px] font-semibold">رجوع</button>
          </div>
        </div>
      )}

      {rest.length > 0 && <h2 className="text-sm font-bold text-[#3F4A43]">فوتشرات الزباين ({rest.length})</h2>}
      {rest.length > 0 && (
        <div className="divide-y divide-[#E4E7E2] rounded-2xl bg-white">
          {rest.map((v: any) => (
            <div key={v.code} data-voucher-row={v.status} className="flex items-center gap-3 px-4 py-2.5">
              <div className="min-w-0 flex-1"><div className="truncate text-sm font-bold">{v.name} · <span dir="ltr">{v.phone}</span></div><div className="text-xs text-[#55605A]"><span dir="ltr" className="font-bold tracking-wider">{v.code}</span> · {ST[v.status] || v.status}</div></div>
              <div className="shrink-0 text-end"><div className="text-[11px] text-[#55605A]">الرصيد</div><div className="text-base font-bold">{money(v.balance)}</div></div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
