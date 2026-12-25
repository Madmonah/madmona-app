'use client'

// لوحة الأدمن: نسبة مضمونة لكل خدمة، إعدادات التشغيل، وكشف العمولات المستحقة على مقدمي الخدمة.
// الدفع كله كاش بين الزبون ومقدم الخدمة. العمولة بتتحصّل بلينك زبوني خارج المنصة، وهنا بتتعلّم «اتدفعت».
import { useCallback, useEffect, useState } from 'react'
import { pick } from '@/lib/sharm'
import { sharmAuth as db } from '@/lib/sharmAuth'

const CARD = 'rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]'
const NUM = 'h-11 w-24 rounded-xl border border-[#C9CFC6] bg-white px-2 text-center text-[15px] font-bold outline-none'
const BTN = 'h-11 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white'
const KINDS: Record<string, string> = { driver: 'سواق', supermarket: 'سوبرماركت', pharmacy: 'صيدلية', restaurant: 'مطعم', cafe: 'كافيه', trip_operator: 'منظم رحلات' }
const NUMBERS: [string, string][] = [
  ['docs_after_orders', 'المستندات تتطلب بعد كام طلب'],
  ['shop_trip_fee_usd', 'أقل سعر لتوصيلة المكان (دولار)'],
  ['taxi_flag_egp', 'فتح عداد التاكسي (ج)'],
  ['taxi_per_km_egp', 'سعر الكيلو للتاكسي (ج)'],
  ['driver_search_minutes', 'بعد كام دقيقة نقول للزبون والمحل مفيش سواق'],
  ['referral_percent', 'شير واكسب: نسبة صاحب الكود من عمولة مضمونة (٪)'],
  ['referral_days', 'شير واكسب: المدة بالأيام من أول ما الشخص ينضم'],
]
const TOGGLES: [string, string][] = [
  ['signup_auto_activate', 'الحساب يشتغل فورًا بعد التسجيل'],
  ['soft_opening', 'شارة «افتتاح تجريبي» ظاهرة'],
]
const sym = (c: string) => (c === 'USD' ? '$' : c === 'EUR' ? '€' : 'ج')
const num = (v: any) => Number(v || 0).toFixed(2).replace(/\.00$/, '')

export default function CommissionPanel() {
  const [cfg, setCfg] = useState<any>(null)
  const [rows, setRows] = useState<any[]>([])
  const [refs, setRefs] = useState<Record<string, string>>({})
  const [msg, setMsg] = useState('')

  const load = useCallback(async () => {
    const [c, l] = await Promise.all([db.rpc('sharm_admin_config'), db.rpc('sharm_admin_commissions')])
    if (c.error) { setMsg(c.error.message); return }
    setCfg(c.data); setRows((l.data as any[]) || [])
  }, [])
  useEffect(() => { load() }, [load])

  const run = async (fn: string, args: any, ok: string) => {
    setMsg('')
    const { error } = await db.rpc(fn, args)
    setMsg(error ? (error.message.includes('bad_value') ? 'القيمة مش صحيحة.' : error.message) : ok)
    load()
  }
  const val = (form: HTMLFormElement, name: string) => (form.elements.namedItem(name) as HTMLInputElement).value.replace(',', '.').trim()

  if (!cfg) return <section className={CARD}><p className="text-sm text-[#55605A]">بنحمّل النسب والعمولات...</p></section>
  const due = rows.filter((r) => Number(r.due) > 0)
  const totals: Record<string, number> = {}
  due.forEach((r) => { totals[r.currency] = (totals[r.currency] || 0) + Number(r.due) })

  return (
    <>
      <section className={CARD}>
        <h2 className="text-base font-bold">نسبة مضمونة لكل خدمة</h2>
        <p className="mt-1 text-xs leading-5 text-[#55605A]">العمولة = النسبة من قيمة الطلب أو المشوار + المبلغ الثابت (بعملة الطلب). التعديل بيمشي على الطلبات الجديدة بس.</p>
        <div className="mt-2 divide-y divide-[#E4E7E2]">
          {cfg.services.map((s: any) => (
            <form key={`${s.code}-${s.percent}-${s.fixed}`} onSubmit={(e) => { e.preventDefault(); run('sharm_admin_set_commission', { p_service: s.code, p_percent: Number(val(e.currentTarget, 'pct')) || 0, p_fixed: Number(val(e.currentTarget, 'fix')) || 0 }, `اتحفظت نسبة «${pick(s.name, 'ar')}».`) }} className="flex flex-wrap items-center gap-2 py-2.5">
              <span className="min-w-[8rem] flex-1 text-sm font-semibold">{pick(s.name, 'ar')}{s.is_active ? '' : ' (داخلي)'}</span>
              <label className="flex items-center gap-1 text-xs text-[#55605A]">٪<input name="pct" defaultValue={s.percent ?? ''} placeholder="0" inputMode="decimal" dir="ltr" aria-label={`نسبة ${pick(s.name, 'ar')}`} className={NUM} /></label>
              <label className="flex items-center gap-1 text-xs text-[#55605A]">ثابت<input name="fix" defaultValue={s.fixed ?? ''} placeholder="0" inputMode="decimal" dir="ltr" aria-label={`مبلغ ثابت ${pick(s.name, 'ar')}`} className={NUM} /></label>
              <button className={BTN}>احفظ</button>
            </form>
          ))}
        </div>
      </section>

      <section className={CARD}>
        <h2 className="text-base font-bold">العمولات المستحقة</h2>
        <p className="mt-1 text-xs leading-5 text-[#55605A]">الزبون بيدفع كاش لمقدم الخدمة. ابعت لمقدم الخدمة لينك زبوني بالمبلغ اللي عليه، ولما يحوّل علّم هنا إنه دفع.</p>
        <div className="mt-2 text-sm font-bold">{Object.keys(totals).length ? `الإجمالي المستحق: ${Object.entries(totals).map(([c, v]) => `${num(v)} ${sym(c)}`).join(' + ')}` : 'مفيش عمولات مستحقة دلوقتي.'}</div>
        <div className="mt-2 divide-y divide-[#E4E7E2]">
          {rows.map((r) => {
            const k = `${r.provider_id}-${r.currency}`
            return (
              <div key={k} className="flex flex-wrap items-center gap-2 py-2.5 text-sm">
                <div className="min-w-[9rem] flex-1">
                  <div className="font-semibold">{pick(r.name, 'ar')} <span className="text-xs font-normal text-[#55605A]">· {KINDS[r.kind] || r.kind}</span></div>
                  <a href={`tel:${r.phone}`} dir="ltr" className="text-xs text-[#2B4521] underline">{r.phone}</a>
                </div>
                <div className="text-end">
                  <div className="font-bold" dir="ltr">{num(r.due)} {sym(r.currency)}</div>
                  <div className="text-xs text-[#55605A]">{r.items_due} عملية · اتدفع قبل كده <span dir="ltr">{num(r.paid)} {sym(r.currency)}</span></div>
                </div>
                {Number(r.due) > 0 && (
                  <div className="flex w-full gap-2 sm:w-auto">
                    <input value={refs[k] || ''} onChange={(e) => setRefs({ ...refs, [k]: e.target.value })} placeholder="مرجع تحويل زبوني" aria-label="مرجع التحويل" dir="ltr" className="h-11 min-w-0 flex-1 rounded-xl border border-[#C9CFC6] px-3 text-sm outline-none sm:w-40" />
                    <button onClick={() => run('sharm_admin_mark_commission_paid', { p_provider: r.provider_id, p_currency: r.currency, p_ref: refs[k] || '' }, `اتعلّم إن «${pick(r.name, 'ar')}» دفع.`)} className={BTN}>اتدفع</button>
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </section>

      <section className={CARD}>
        <h2 className="text-base font-bold">إعدادات التشغيل</h2>
        <div className="mt-2 divide-y divide-[#E4E7E2]">
          {NUMBERS.map(([key, label]) => (
            <form key={`${key}-${cfg.settings[key]}`} onSubmit={(e) => { e.preventDefault(); run('sharm_admin_set_setting', { p_key: key, p_value: val(e.currentTarget, 'v') }, 'اتحفظ.') }} className="flex items-center gap-2 py-2.5">
              <span className="min-w-0 flex-1 text-sm">{label}</span>
              <input name="v" defaultValue={String(cfg.settings[key] ?? '')} inputMode="decimal" dir="ltr" aria-label={label} className={NUM} />
              <button className={BTN}>احفظ</button>
            </form>
          ))}
          {TOGGLES.map(([key, label]) => (
            <div key={key} className="flex items-center gap-2 py-2.5">
              <span className="min-w-0 flex-1 text-sm">{label}</span>
              <button onClick={() => run('sharm_admin_set_setting', { p_key: key, p_value: String(!cfg.settings[key]) }, 'اتحفظ.')} aria-pressed={!!cfg.settings[key]}
                className={`h-11 rounded-xl px-4 text-sm font-bold ${cfg.settings[key] ? 'bg-[#E7EEE2] text-[#2B4521]' : 'bg-[#FDE7D3] text-[#7A3A05]'}`}>{cfg.settings[key] ? 'شغال · اقفل' : 'مقفول · شغّل'}</button>
            </div>
          ))}
        </div>
      </section>
      {msg && <p role="status" className="rounded-xl bg-[#E7EEE2] px-4 py-2 text-sm font-semibold text-[#2B4521]">{msg}</p>}
    </>
  )
}
