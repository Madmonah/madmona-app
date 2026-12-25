// One-off patch script (kept for the record): exchange-rate card on the home page, and every customer-facing
// amount shown with its equivalent in the account holder's currency.
import { readFileSync, writeFileSync } from 'node:fs'

const ROOT = 'E:/madmona-app/src/'
let ok = true
const read = (f) => readFileSync(ROOT + f, 'utf8').replace(/\r\n/g, '\n')
function patch(file, pairs) {
  let s = read(file)
  for (const [a, b] of pairs) {
    if (a instanceof RegExp) {
      if (!a.test(s)) { ok = false; console.log('ANCHOR MISSING in', file, ':', String(a).slice(0, 70)); continue }
      s = s.replace(a, () => b)
    } else {
      if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, ':', a.slice(0, 70).replace(/\n/g, ' ')); continue }
      s = s.replace(a, () => b)
    }
  }
  writeFileSync(ROOT + file, s)
}
const EQ = (expr) => `{fx.eq(${expr}) && <span className="font-normal text-[#55605A]"> · {fx.eq(${expr})}</span>}`

patch('components/sharm/HomeClient.tsx', [
  ["import SharmLogo from './SharmLogo'", "import SharmLogo from './SharmLogo'\nimport RatesCard from './RatesCard'"],
  ['        <button onClick={soon} className="flex items-center gap-3 rounded-2xl bg-[#2B4521] p-4 text-start text-white">',
   '        <RatesCard lang={lang} t={t} />\n\n        <button onClick={soon} className="flex items-center gap-3 rounded-2xl bg-[#2B4521] p-4 text-start text-white">'],
])

patch('components/sharm/MartClient.tsx', [
  ["import { useLang } from './useLang'", "import { useLang } from './useLang'\nimport { useMoney } from './useMoney'"],
  ['  const [order, setOrder] = useState<any>(null)', '  const [order, setOrder] = useState<any>(null)\n  const fx = useMoney(lang)'],
  ['{money(p.price)}</div>', `{money(p.price)}${EQ('p.price')}</div>`],
  ["<span>{t('total')}</span><span>{money(grand)}</span></div>", `<span>{t('total')}</span><span>{money(grand)}</span></div>\n            {fx.eq(grand) && <div className="text-end text-xs text-[#55605A]">{fx.eq(grand)}</div>}`],
  ["<span>{t('total')}</span><span>{money(order.total)}</span></div>", `<span>{t('total')}</span><span>{money(order.total)}</span></div>\n            {fx.eq(order.total) && <div className="text-end text-xs text-[#55605A]">{fx.eq(order.total)}</div>}`],
])

patch('components/sharm/RideSheet.tsx', [
  ["import { sharmDb, pick, type Boot, type Place } from '@/lib/sharm'", "import { sharmDb, pick, type Boot, type Place } from '@/lib/sharm'\nimport { useMoney } from './useMoney'"],
  [/  const egp = \(usd: number\) => .*\n/, "  const fx = useMoney(lang)\n  // المعادل بعملة صاحب الحساب بالسعر الرسمي\n  const egp = (usd: number) => (fx.eq(usd, 'USD') ? ` · ${fx.eq(usd, 'USD')}` : '')\n"],
])

patch('components/sharm/MapClient.tsx', [
  ["import RideSheet from './RideSheet'", "import RideSheet from './RideSheet'\nimport { useMoney } from './useMoney'"],
  ['  const [ready, setReady] = useState(false)', '  const [ready, setReady] = useState(false)\n  const fx = useMoney(lang)'],
  ["{sel.pn ? `", "{fx.eq(sel.pf, sel.pc || 'EGP') ? ` · ${fx.eq(sel.pf, sel.pc || 'EGP')}` : ''}{sel.pn ? `"],
  ["{t('from_fee').replace('{n}', String(minUsd))}\n            </button>", "{t('from_fee').replace('{n}', String(minUsd))}{fx.eq(minUsd, 'USD') ? ` (${fx.eq(minUsd, 'USD')})` : ''}\n            </button>"],
])
console.log('all anchors ok:', ok)
