// One-off patch script (kept for the record): share-and-earn, the install tab, home design pass (photo cards only,
// compact rates, five working tabs), product photos in the mart, and old-site leftovers removed from /public.
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs'

const ROOT = 'E:/madmona-app/'
let ok = true
const read = (f) => readFileSync(ROOT + f, 'utf8').replace(/\r\n/g, '\n')
function patch(file, pairs) {
  let s = read(file)
  for (const [a, b] of pairs) {
    const hit = a instanceof RegExp ? a.test(s) : s.includes(a)
    if (!hit) { ok = false; console.log('ANCHOR MISSING in', file, ':', String(a).slice(0, 80).replace(/\n/g, ' ')); continue }
    s = s.replace(a, () => b)
  }
  writeFileSync(ROOT + file, s)
}
const C = 'src/components/sharm/'

// ── pages ──
for (const d of ['share', 'install']) mkdirSync(ROOT + 'src/app/' + d, { recursive: true })
writeFileSync(ROOT + 'src/app/share/page.tsx', `import ShareClient from '@/components/sharm/ShareClient'
import { getBoot, getFares } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'شير واكسب — مضمونة شرم الشيخ' }

export default async function SharePage() {
  const [boot, fares] = await Promise.all([getBoot(), getFares()])
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الصفحة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <ShareClient boot={boot} percent={fares.referral_percent ?? 50} days={fares.referral_days ?? 30} />
}
`)
writeFileSync(ROOT + 'src/app/install/page.tsx', `import InstallClient from '@/components/sharm/InstallClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: 'نزّل التطبيق — مضمونة شرم الشيخ' }

export default async function InstallPage() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الصفحة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <InstallClient boot={boot} />
}
`)

// ── installable app ──
patch('src/app/layout.tsx', [
  ["  icons: { icon: '/favicon.ico', apple: '/apple-touch-icon.png' },", "  icons: { icon: '/favicon.ico', apple: '/apple-touch-icon.png' },\n  manifest: '/manifest.webmanifest',\n  appleWebApp: { capable: true, title: 'مضمونة', statusBarStyle: 'default' },"],
])

// ── home ──
patch('src/lib/sharm.ts', [['img?: string; v: number }', 'img?: string; v: number; free?: boolean }']])
patch(C + 'HomeClient.tsx', [
  ["  Sun, Globe, Search, Home, Map as MapIcon, ListOrdered, User, Flame, Maximize2,\n} from 'lucide-react'", "  Sun, Globe, Search, Flame, Maximize2, QrCode,\n} from 'lucide-react'"],
  ["import RatesCard from './RatesCard'", "import RatesCard from './RatesCard'\nimport BottomNav from './BottomNav'"],
  // كروت الأكتر زيارة: صورة حقيقية دايمًا، أكبر، ومعاها شارة «مجاني»
  [/              <Link key=\{p\.id\} href=\{`\/map\?p=\$\{p\.id\}`\} className="relative h-\[124px\] w-\[164px\][\s\S]*?<\/Link>/,
`              <Link key={p.id} href={\`/map?p=\${p.id}\`} className="relative h-[168px] w-[212px] shrink-0 snap-start overflow-hidden rounded-3xl bg-[#16201A]">
                <img src={p.img} alt="" loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
                <span className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/5 to-transparent" />
                {p.free && <span className="absolute start-2.5 top-2.5 rounded-full bg-[#FA8125] px-2.5 text-[11px] font-bold leading-6 text-[#16201A]">{t('free')}</span>}
                <span className="absolute inset-x-3 bottom-2.5 text-start">
                  <span className="block truncate text-[15px] font-bold text-white">{pick(p.n, lang)}</span>
                  <span className="block truncate text-xs text-white/85">{pick(boot.categories.find((c) => c.code === p.c)?.name, lang)}</span>
                </span>
              </Link>`],
  ['{trending.length > 0 && (', '{trending.filter((p) => p.img).length > 0 && ('],
  ['{trending.map((p) => (', '{trending.filter((p) => p.img).map((p) => ('],
  // البانر القديم «قريبًا» اتبدّل ببانر الشير
  [/        <button onClick=\{soon\} className="flex items-center gap-3 rounded-2xl bg-\[#2B4521\] p-4 text-start text-white">[\s\S]*?<\/button>\n/,
`        <Link href="/share" className="flex items-center gap-3 rounded-3xl bg-[#2B4521] p-4 text-start text-white">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/15"><QrCode size={26} aria-hidden /></span>
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-bold">{t('share_title')}</span>
            <span className="block text-xs leading-5 text-[#DCE6D6]">{t('share_cta')}</span>
          </span>
          <span className="whitespace-nowrap rounded-xl bg-[#FA8125] px-4 py-3 text-[13px] font-bold text-[#16201A]">{t('share_make')}</span>
        </Link>
`],
  [/      <nav className="sticky bottom-0 z-\[1100\] grid grid-cols-4[\s\S]*?<\/nav>/, '      <BottomNav t={t} active="/" />'],
])

// ── rates: four rows first, the rest on demand ──
patch(C + 'RatesCard.tsx', [
  ["import { useMoney } from './useMoney'", "import { useState } from 'react'\nimport { useMoney } from './useMoney'"],
  ["  const { fx, cur, setCur } = useMoney(lang)", "  const { fx, cur, setCur } = useMoney(lang)\n  const [all0, setAll] = useState(false)"],
  ["          {codes.map((c) => {", "          {(all0 ? codes : codes.filter((c, i) => i < 4 || c === cur)).map((c) => {"],
  ["      <p className=\"mt-2 text-[11px] leading-5 text-[#55605A]\">", "      {!all0 && codes.length > 4 && <button onClick={() => setAll(true)} className=\"mt-2 h-10 w-full rounded-xl border border-[#C9CFC6] text-sm font-bold text-[#2B4521]\">{t('show_all')}</button>}\n      <p className=\"mt-2 text-[11px] leading-5 text-[#55605A]\">"],
])

// ── mart: product photo, share code on the first order ──
patch(C + 'MartClient.tsx', [
  ["import { useMoney } from './useMoney'", "import { useMoney } from './useMoney'\nimport { savedRef } from './ref'"],
  ["type Product = { id: string; brand?: I18n; name: I18n; size?: string; rx?: boolean; price: number }", "type Product = { id: string; brand?: I18n; name: I18n; size?: string; rx?: boolean; price: number; img?: string }"],
  ['                  <div key={p.id} className="flex items-center gap-3 p-3">\n                    <div className="min-w-0 flex-1">',
   '                  <div key={p.id} className="flex items-center gap-3 p-3">\n                    {p.img && <img src={p.img} alt="" loading="lazy" className="h-16 w-16 shrink-0 rounded-xl bg-white object-contain" />}\n                    <div className="min-w-0 flex-1">'],
  ["    setOrder({ ...(data as any), status: 'new' }); setCart({}); setStep('done')", "    if (savedRef()) sharmDb.rpc('sharm_ref_attach', { p_code: savedRef(), p_phone: form.phone }).then(() => {})\n    setOrder({ ...(data as any), status: 'new' }); setCart({}); setStep('done')"],
  ["          {count > 0 && (\n            <button onClick={() => setStep('checkout')}", "          {menu?.some((c) => c.products.some((p) => p.img)) && <p className=\"text-center text-[11px] text-[#55605A]\" dir=\"ltr\">Product photos: Open Food Facts (CC BY-SA)</p>}\n          {count > 0 && (\n            <button onClick={() => setStep('checkout')}"],
])
patch(C + 'RideSheet.tsx', [
  ["import { useMoney } from './useMoney'", "import { useMoney } from './useMoney'\nimport { savedRef } from './ref'"],
  ["    const r = await sharmDb.rpc('sharm_ride', { p_id: (data as any).id })", "    if (savedRef()) sharmDb.rpc('sharm_ref_attach', { p_code: savedRef(), p_phone: form.phone }).then(() => {})\n    const r = await sharmDb.rpc('sharm_ride', { p_id: (data as any).id })"],
])
patch(C + 'JoinClient.tsx', [
  ["import { useLang } from './useLang'", "import { useLang } from './useLang'\nimport { captureRef, savedRef } from './ref'"],
  ["    setKind(new URLSearchParams(window.location.search).get('kind') || '')", "    captureRef()\n    setKind(new URLSearchParams(window.location.search).get('kind') || '')"],
  ["p_data: { ...data, ...(loc || {}) } })", "p_data: { ...data, ...(loc || {}), ref: savedRef() || undefined } })"],
])
patch(C + 'MapClient.tsx', [
  ["import { avatarPin } from './Avatar'", "import { avatarPin } from './Avatar'\nimport { captureRef } from './ref'"],
  ["  useEffect(() => {\n    sharmDb.rpc('sharm_places')", "  useEffect(() => {\n    captureRef()\n    sharmDb.rpc('sharm_places')"],
])

// ── admin ──
patch(C + 'CommissionPanel.tsx', [
  ["  ['driver_search_minutes', 'بعد كام دقيقة نقول للزبون والمحل مفيش سواق'],", "  ['driver_search_minutes', 'بعد كام دقيقة نقول للزبون والمحل مفيش سواق'],\n  ['referral_percent', 'شير واكسب: نسبة صاحب الكود من عمولة مضمونة (٪)'],\n  ['referral_days', 'شير واكسب: المدة بالأيام من أول ما الشخص ينضم'],"],
])
patch(C + 'AdminClient.tsx', [
  ["import CommissionPanel from './CommissionPanel'", "import CommissionPanel from './CommissionPanel'\nimport ReferralPanel from './ReferralPanel'"],
  ['      <CommissionPanel />', '      <CommissionPanel />\n\n      <ReferralPanel />'],
])
// مقدم الخدمة يشيّر من لوحته
for (const [f, id] of [['StoreClient.tsx', 'sid'], ['DriverClient.tsx', 'did']]) patch(C + f, [
  [`      <CommissionDue id={${id}} />`, `      <CommissionDue id={${id}} />\n      <Link href="/share" className="flex h-12 items-center justify-center rounded-2xl border border-[#2B4521] bg-white text-sm font-bold text-[#2B4521]">شير واكسب: هات سواقين ومحلات وزباين وخد نصيبك</Link>`],
])

// ── leftovers of the old site that were still reachable by address ──
for (const f of ['company-profile.html', 'cosmos.html', 'fix.html', 'genesis.html', 'mahalak.html', 'mua.html', 'storyboard.html', 'offline.html', 'Elite.jpg', 'elite.webmanifest', 'chat-manifest.webmanifest', 'manifest.json', 'llms.txt',
                 'areas', 'brand', 'campaigns', 'developers', 'hero', 'pro']) {
  if (existsSync(ROOT + 'public/' + f)) rmSync(ROOT + 'public/' + f, { recursive: true, force: true })
}
console.log('all anchors ok:', ok)
