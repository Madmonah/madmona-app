'use client'

// عملة صاحب الحساب وتحويل أي مبلغ ليها بسعر /api/fx (البنك المركزي المصري).
// العملة بتتحدد بالترتيب: اختيار المستخدم، كود دولة رقم موبايله المحفوظ، وبعدها لغة الواجهة.
// المبلغ الأصلي هو اللي بيتدفع؛ المعادل للعرض بس.
import { useCallback, useEffect, useState } from 'react'
import type { Fx } from '@/lib/fx'

const KEY = 'sharm_currency'
const BY_LANG: Record<string, string> = { ar: 'EGP', en: 'USD', ru: 'RUB', uk: 'UAH', it: 'EUR', de: 'EUR', pl: 'PLN', zh: 'CNY', ja: 'JPY' }
// أطول كود بيتجرب الأول
const BY_DIAL: [string, string][] = [
  ['380', 'UAH'], ['966', 'SAR'], ['971', 'AED'], ['965', 'KWD'], ['974', 'QAR'], ['973', 'BHD'], ['968', 'OMR'], ['962', 'JOD'],
  ['351', 'EUR'], ['353', 'EUR'], ['358', 'EUR'], ['372', 'EUR'], ['371', 'EUR'], ['370', 'EUR'], ['421', 'EUR'], ['386', 'EUR'], ['385', 'EUR'],
  ['76', 'KZT'], ['77', 'KZT'],
  ['20', 'EGP'], ['48', 'PLN'], ['44', 'GBP'], ['86', 'CNY'], ['81', 'JPY'], ['41', 'CHF'], ['46', 'SEK'], ['47', 'NOK'], ['45', 'DKK'], ['61', 'AUD'],
  ['39', 'EUR'], ['49', 'EUR'], ['33', 'EUR'], ['34', 'EUR'], ['31', 'EUR'], ['32', 'EUR'], ['43', 'EUR'], ['30', 'EUR'],
  ['7', 'RUB'], ['1', 'USD'],
]

export function currencyForPhone(phone: string | undefined | null): string | null {
  const p = String(phone || '').trim()
  if (!p.startsWith('+') && !p.startsWith('00')) return null
  const digits = p.replace(/^00/, '+').replace(/[^0-9]/g, '')
  for (const [dial, cur] of BY_DIAL) if (digits.startsWith(dial)) return cur
  return null
}

let cache: Promise<Fx | null> | null = null
const loadFx = () => (cache ||= fetch('/api/fx').then((r) => (r.ok ? r.json() : null)).catch(() => null))

export function useMoney(lang: string) {
  const [fx, setFx] = useState<Fx | null>(null)
  const [cur, setCurState] = useState('EGP')
  useEffect(() => { loadFx().then(setFx) }, [])
  useEffect(() => {
    let c: string | null = null
    try {
      c = localStorage.getItem(KEY)
      if (!c) c = currencyForPhone(JSON.parse(localStorage.getItem('sharm_customer') || 'null')?.phone)
    } catch {}
    setCurState(c || BY_LANG[lang] || 'USD')
  }, [lang])
  const setCur = (c: string) => { setCurState(c); try { localStorage.setItem(KEY, c) } catch {} }

  const format = useCallback((v: number, c: string) => {
    try { return new Intl.NumberFormat(lang, { style: 'currency', currency: c, maximumFractionDigits: v >= 100 ? 0 : 2 }).format(v) }
    catch { return `${v.toFixed(2)} ${c}` }
  }, [lang])

  /** المعادل بعملة صاحب الحساب، زي «≈ 72 ₽». بيرجع نص فاضي لو نفس العملة أو السعر مش متاح. */
  const eq = useCallback((amount: number | null | undefined, from = 'EGP') => {
    if (amount == null || !fx || from === cur) return ''
    const egp = from === 'EGP' ? Number(amount) : fx.rates[from] ? Number(amount) * fx.rates[from].buy : null
    if (egp == null) return ''
    const v = cur === 'EGP' ? egp : fx.rates[cur] ? egp / fx.rates[cur].buy : null
    return v == null ? '' : `≈ ${format(v, cur)}`
  }, [fx, cur, format])

  return { fx, cur, setCur, eq, format }
}
