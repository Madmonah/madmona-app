'use client'

// لوحة الأدمن: أصحاب أكواد «شير واكسب»، جابوا كام، وليهم كام. المستحق بيتعلّم «اتدفع» بعد ما يتحوّل لهم.
import { useCallback, useEffect, useState } from 'react'
import { sharmAuth as db } from '@/lib/sharmAuth'

const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'
const sym = (c: string) => (c === 'USD' ? '$' : 'ج')
const num = (v: any) => Number(v || 0).toFixed(2).replace(/\.00$/, '')

export default function ReferralPanel() {
  const [rows, setRows] = useState<any[] | null>(null)
  const [refs, setRefs] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')
  const load = useCallback(async () => { const { data, error } = await db.rpc('sharm_admin_referrals'); if (error) setMsg(error.message); else setRows((data as any[]) || []) }, [])
  useEffect(() => { load() }, [load])
  const pay = async (r: any, k: string) => {
    const { error } = await db.rpc('sharm_admin_pay_referral', { p_referrer: r.referrer_id, p_currency: r.currency, p_ref: refs[k] || '' })
    setMsg(error ? error.message : `اتعلّم إن «${r.name}» اتدفعله.`); load()
  }
  if (!rows) return null
  return (
    <section className={CARD}>
      <h2 className="text-base font-bold">شير واكسب ({rows.length})</h2>
      <p className="mt-1 text-xs leading-5 text-[#55605A]">نصيب صاحب الكود بيبقى «مستحق» بعد ما تعلّم عمولة مقدم الخدمة «اتدفعت». قبل كده بيفضل «مستني».</p>
      {rows.length === 0 && <p className="mt-2 text-sm text-[#55605A]">لسه مفيش حد عمل كود شير.</p>}
      <div className="mt-2 divide-y divide-[#E4E7E2]">
        {rows.map((r) => {
          const k = `${r.referrer_id}-${r.currency}`
          return (
            <div key={k} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
              <div className="min-w-[9rem] flex-1">
                <div className="font-semibold">{r.name} <span className="text-xs font-normal text-[#55605A]" dir="ltr">· {r.code}</span></div>
                <a href={`tel:${r.phone}`} dir="ltr" className="text-xs text-[#2B4521] underline">{r.phone}</a>
                <div className="text-xs text-[#55605A]">جاب {r.providers} مقدم خدمة و{r.customers} زبون</div>
              </div>
              <div className="text-end text-xs text-[#55605A]">
                <div>مستني <b dir="ltr">{num(r.pending)} {sym(r.currency)}</b></div>
                <div className="text-sm text-[#16201A]">مستحق <b dir="ltr">{num(r.due)} {sym(r.currency)}</b></div>
                <div>اتدفع <b dir="ltr">{num(r.paid)} {sym(r.currency)}</b></div>
              </div>
              {Number(r.due) > 0 && (
                <div className="flex w-full gap-2 sm:w-auto">
                  <input value={refs[k] || ''} onChange={(e) => setRefs({ ...refs, [k]: e.target.value })} placeholder="مرجع التحويل" aria-label="مرجع التحويل" dir="ltr" className="h-11 min-w-0 flex-1 rounded-xl border border-[#C9CFC6] px-3 text-sm outline-none sm:w-40" />
                  <button onClick={() => pay(r, k)} className="h-11 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white">اتدفع</button>
                </div>
              )}
            </div>
          )
        })}
      </div>
      {msg && <p role="status" className="mt-2 text-sm font-semibold text-[#2B4521]">{msg}</p>}
    </section>
  )
}
