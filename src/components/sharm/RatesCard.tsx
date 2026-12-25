'use client'

// كارت أسعار العملات في الرئيسية: سعر الشراء والبيع بالجنيه، ومنه المستخدم يختار العملة اللي يشوف بيها الأسعار.
import { useState } from 'react'
import { useMoney } from './useMoney'

const ORDER = ['USD', 'EUR', 'GBP', 'RUB', 'UAH', 'PLN', 'KZT', 'CNY', 'JPY', 'SAR', 'AED', 'KWD', 'CHF']
const n = (v: number) => (v >= 100 ? v.toFixed(1) : v.toFixed(2))

export default function RatesCard({ lang, t }: { lang: string; t: (k: string) => string }) {
  const { fx, cur, setCur } = useMoney(lang)
  const [all0, setAll] = useState(false)
  if (!fx || !fx.rates?.USD) return null
  const codes = ORDER.filter((c) => fx.rates[c])
  const all = ['EGP', ...codes, ...Object.keys(fx.rates).filter((c) => !codes.includes(c)).sort()]
  let names: Intl.DisplayNames | null = null
  try { names = new Intl.DisplayNames([lang], { type: 'currency' }) } catch {}
  const official = fx.source === 'cbe' || fx.source === 'saved'
  const cross = official && codes.some((c) => fx.rates[c].via === 'cross')

  return (
    <section className="rounded-2xl bg-white p-4 shadow-[0_1px_6px_rgba(22,32,26,.08)]">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-base font-bold">{t('rates_title')}</h2>
        <label className="flex items-center gap-1.5 text-xs text-[#55605A]">
          {t('your_currency')}
          <select value={cur} onChange={(e) => setCur(e.target.value)} aria-label={t('your_currency')} className="h-10 rounded-xl border border-[#C9CFC6] bg-white px-2 text-sm font-bold text-[#16201A]">
            {all.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
      </div>
      <table className="mt-2 w-full text-sm">
        <thead>
          <tr className="text-xs text-[#55605A]"><th className="py-1 text-start font-normal" /><th className="py-1 text-end font-normal">{t('buy')}</th><th className="py-1 text-end font-normal">{t('sell')}</th></tr>
        </thead>
        <tbody className="divide-y divide-[#E4E7E2]">
          {(all0 ? codes : codes.filter((c, i) => i < 4 || c === cur)).map((c) => {
            const r = fx.rates[c]
            const unit = r.buy < 1 ? 100 : 1
            return (
              <tr key={c} className={c === cur ? 'bg-[#F1F5EE]' : ''}>
                <td className="py-2 ps-1"><span className="font-bold" dir="ltr">{unit === 1 ? '1' : '100'} {c}{r.via === 'cross' ? ' *' : ''}</span> <span className="text-xs text-[#55605A]">{names?.of(c)}</span></td>
                <td className="py-2 text-end font-semibold" dir="ltr">{n(r.buy * unit)}</td>
                <td className="py-2 pe-1 text-end font-semibold" dir="ltr">{r.sell ? n(r.sell * unit) : '—'}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      {!all0 && codes.length > 4 && <button onClick={() => setAll(true)} className="mt-2 h-10 w-full rounded-xl border border-[#C9CFC6] text-sm font-bold text-[#2B4521]">{t('show_all')}</button>}
      <p className="mt-2 text-[11px] leading-5 text-[#55605A]">
        {official ? t('rates_cbe') : t('rates_market')}{fx.as_of ? <> · <span dir="ltr">{fx.as_of}</span></> : null} · {t('egp')}
        {cross && <><br />{t('rates_cross')}</>}
      </p>
    </section>
  )
}
