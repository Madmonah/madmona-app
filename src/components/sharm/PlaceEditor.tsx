'use client'

// محرر الأماكن في لوحة الأدمن: دوّر على أي مكان على الخريطة وحدد هل دخوله مجاني، سعره «يبدأ من»،
// وخدمات المنتجع (ببلاش للنزيل / بفلوس / موجودة). كل ده بيظهر في كارت المكان على الخريطة.
import { useEffect, useState } from 'react'
import { pick, type I18n } from '@/lib/sharm'
import { sharmAuth as db } from '@/lib/sharmAuth'

const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'
const INPUT = 'h-11 rounded-xl border border-[#C9CFC6] bg-white px-3 text-[15px] outline-none'

export default function PlaceEditor() {
  const [amen, setAmen] = useState<Record<string, I18n>>({})
  const [q, setQ] = useState('')
  const [list, setList] = useState<any[]>([])
  const [p, setP] = useState<any>(null)
  const [msg, setMsg] = useState('')

  useEffect(() => { db.rpc('sharm_amenities').then(({ data }) => setAmen((data as any) || {})) }, [])

  const find = async () => {
    setMsg('')
    if (q.trim().length < 2) return
    const { data, error } = await db.rpc('sharm_admin_find_places', { p_q: q.trim() })
    if (error) setMsg(error.message); else { setList((data as any[]) || []); setP(null) }
  }
  const open = (x: any) => {
    const am: Record<string, string> = {}
    ;(x.amenities || []).forEach((a: any) => { am[a.code] = a.free === true ? 'free' : a.free === false ? 'paid' : 'has' })
    setP({ id: x.id, name: x.name, free: x.is_free === true ? 'yes' : x.is_free === false ? 'no' : '', price: x.price_from ?? '', currency: x.price_currency || 'EGP', note: pick(x.price_note, 'ar'), am })
    setMsg('')
  }
  const save = async () => {
    const amenities = Object.entries(p.am as Record<string, string>).filter(([, v]) => v).map(([code, v]) => ({ code, free: v === 'free' ? true : v === 'paid' ? false : null }))
    const { error } = await db.rpc('sharm_admin_save_place', {
      p_id: p.id, p_free: p.free === 'yes' ? true : p.free === 'no' ? false : null,
      p_price: p.price === '' ? null : Number(p.price), p_currency: p.currency, p_note: p.note, p_amenities: amenities,
    })
    setMsg(error ? error.message : 'اتحفظ. هيظهر على الخريطة مع أول فتح.')
  }

  return (
    <section className={CARD}>
      <h2 className="text-base font-bold">أماكن الخريطة: المجاني، الأسعار، وخدمات المنتجعات</h2>
      <form onSubmit={(e) => { e.preventDefault(); find() }} className="mt-2 flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="اسم المكان بالعربي أو الإنجليزي" aria-label="بحث عن مكان" className={`${INPUT} min-w-0 flex-1`} />
        <button className="h-11 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white">دوّر</button>
      </form>
      {!p && list.length > 0 && (
        <ul className="mt-2 divide-y divide-[#E4E7E2] text-sm">
          {list.map((x) => (
            <li key={x.id}><button onClick={() => open(x)} className="flex w-full items-center justify-between gap-2 py-2.5 text-start">
              <span className="min-w-0 flex-1 truncate font-semibold">{pick(x.name, 'ar')}</span>
              <span className="text-xs text-[#55605A]">{x.category}{x.is_free ? ' · مجاني' : ''}{x.price_from ? ` · من ${x.price_from}` : ''}{x.amenities?.length ? ` · ${x.amenities.length} خدمة` : ''}</span>
            </button></li>
          ))}
        </ul>
      )}
      {p && (
        <div className="mt-3 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2"><span className="text-base font-bold">{pick(p.name, 'ar')}</span><button onClick={() => setP(null)} className="h-10 rounded-xl border border-[#C9CFC6] px-3 text-sm font-semibold">رجوع للنتايج</button></div>
          <div className="grid gap-2 sm:grid-cols-4">
            <label className="flex flex-col gap-1 text-xs text-[#55605A]">الدخول
              <select value={p.free} onChange={(e) => setP({ ...p, free: e.target.value })} className={INPUT}><option value="">مش محدد</option><option value="yes">مجاني</option><option value="no">بفلوس</option></select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-[#55605A]">السعر يبدأ من
              <input value={p.price} onChange={(e) => setP({ ...p, price: e.target.value.replace(/[^0-9.]/g, '') })} inputMode="decimal" dir="ltr" className={INPUT} />
            </label>
            <label className="flex flex-col gap-1 text-xs text-[#55605A]">العملة
              <select value={p.currency} onChange={(e) => setP({ ...p, currency: e.target.value })} className={INPUT}><option value="EGP">جنيه</option><option value="USD">دولار</option><option value="EUR">يورو</option></select>
            </label>
            <label className="flex flex-col gap-1 text-xs text-[#55605A]">ملاحظة السعر
              <input value={p.note} onChange={(e) => setP({ ...p, note: e.target.value })} placeholder="مثال: للفرد شامل الغدا" className={INPUT} />
            </label>
          </div>
          <div>
            <div className="mb-1 text-sm font-bold">الخدمات في المكان</div>
            <div className="grid gap-2 sm:grid-cols-2">
              {Object.keys(amen).map((code) => (
                <label key={code} className="flex items-center justify-between gap-2 rounded-xl bg-[#F6F5F0] px-3 py-1.5 text-sm">
                  <span>{pick(amen[code], 'ar')}</span>
                  <select value={p.am[code] || ''} onChange={(e) => setP({ ...p, am: { ...p.am, [code]: e.target.value } })} aria-label={pick(amen[code], 'ar')} className="h-10 rounded-lg border border-[#C9CFC6] bg-white px-2 text-sm">
                    <option value="">مش موجودة</option><option value="free">ببلاش للنزيل</option><option value="paid">بفلوس</option><option value="has">موجودة</option>
                  </select>
                </label>
              ))}
            </div>
          </div>
          <button onClick={save} className="h-12 rounded-xl bg-[#FA8125] text-base font-bold text-[#16201A]">احفظ</button>
        </div>
      )}
      {msg && <p className="mt-2 text-sm font-semibold text-[#2B4521]">{msg}</p>}
    </section>
  )
}
