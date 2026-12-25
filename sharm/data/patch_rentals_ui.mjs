// One-off patch script (kept for the record): pages for stays, cars and the host dashboard, home tiles for them,
// travel-agency offers and rentable units inside a hotel's card on the map, and the booking notification.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
const ROOT = 'E:/madmona-app/'
let ok = true
function patch(file, pairs) {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) {
    if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, ':', a.slice(0, 80)); continue }
    s = s.replace(a, () => b)
  }
  writeFileSync(ROOT + file, s)
}
const page = (dir, body) => { mkdirSync(ROOT + 'src/app/' + dir, { recursive: true }); writeFileSync(ROOT + 'src/app/' + dir + '/page.tsx', body) }
const NA = `<main className="flex min-h-dvh items-center justify-center p-8 text-center">الصفحة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>`
for (const [dir, type, title] of [['stays', 'stay', 'شاليهات وغرف فندقية للإيجار — مضمونة شرم الشيخ'], ['cars', 'car', 'إيجار عربيات — مضمونة شرم الشيخ']]) page(dir, `import RentalsClient from '@/components/sharm/RentalsClient'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: '${title}' }

export default async function Page() {
  const boot = await getBoot()
  if (!boot) return ${NA}
  return <RentalsClient boot={boot} type="${type}" />
}
`)
page('host', `import HostClient from '@/components/sharm/HostClient'

export const metadata = { title: 'لوحة الإيجارات والعروض — مضمونة', robots: { index: false, follow: false } }

export default function HostPage() {
  return <HostClient />
}
`)

patch('src/app/api/push/route.ts', [
  ["!['order', 'delivery', 'ride'].includes(b.kind)", "!['order', 'delivery', 'ride', 'rental'].includes(b.kind)"],
  ["  const claim = await rpc('sharm_push_claim', { p_kind: b.kind, p_id: b.id })", "  const claim = b.kind === 'rental' ? await rpc('sharm_push_claim_rental', { p_id: b.id }) : await rpc('sharm_push_claim', { p_kind: b.kind, p_id: b.id })"],
])

const C = 'src/components/sharm/'
patch(C + 'HomeClient.tsx', [
  ["  Sun, Globe, Search, Flame, Maximize2, QrCode, Camera, ChevronLeft,\n", "  Sun, Globe, Search, Flame, Maximize2, QrCode, Camera, ChevronLeft, BedDouble, KeyRound,\n"],
  ["bag: ShoppingBag, pill: Pill, ship: Ship }", "bag: ShoppingBag, pill: Pill, ship: Ship, bed: BedDouble, key: KeyRound }"],
  ["pin: ['#E2EEDB', '#2B4521'], book: ['#ECE4F7', '#523783'],", "pin: ['#E2EEDB', '#2B4521'], book: ['#ECE4F7', '#523783'], bed: ['#E4E6FA', '#3A3F9E'], key: ['#FBE4D8', '#9A3D0B'],"],
])

patch(C + 'MapClient.tsx', [
  ["  const first = useRef(true)\n", "  const first = useRef(true)\n  const [more, setMore] = useState<{ offers: any[]; stays: number } | null>(null)\n  // الفندق المفتوح: عروض شركات السياحة عليه + الوحدات المعروضة للإيجار جواه\n  useEffect(() => {\n    setMore(null)\n    if (sel?.c === 'hotel') sharmDb.rpc('sharm_place_offers', { p_place: sel.id }).then(({ data }) => setMore((data as any) || null))\n  }, [sel?.id])\n"],
  ["              {sel.h && <div className=\"mt-2.5 break-words", `              {more && (more.offers.length > 0 || more.stays > 0) && (
                <div className="mt-3 flex flex-col gap-2">
                  {more.offers.length > 0 && <div className="text-xs font-bold text-[#2B4521]">{t('agency_offers')}</div>}
                  {more.offers.map((o) => (
                    <Link key={o.id} href={\`/stays?offer=\${o.id}\`} data-offer={o.id} className="flex items-center justify-between gap-3 rounded-2xl border border-[#DDE3D8] px-3.5 py-2.5">
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold">{pick(o.by?.name, lang)}</span>
                        <span className="block truncate text-xs text-[#55605A]" dir="ltr">{o.board}{o.room ? \` · \${o.room}\` : ''}</span>
                      </span>
                      <span className="shrink-0 text-end">
                        <span className="block text-base font-bold text-[#2B4521]" dir="ltr">{o.final} {o.currency === 'USD' ? '$' : o.currency === 'EUR' ? '€' : t('egp')}</span>
                        <span className="block text-[11px] text-[#55605A]">{t('per_night')}{o.per === 'person' ? \` · \${t('per_person')}\` : ''}{Number(o.discount) > 0 ? \` · \${Number(o.discount)}% \${t('discount')}\` : ''}</span>
                      </span>
                    </Link>
                  ))}
                  {more.stays > 0 && <Link href={\`/stays?place=\${sel.id}\`} className="flex h-12 items-center justify-center rounded-2xl bg-[#EEF3EA] text-sm font-bold text-[#2B4521]">{t('stays_here')} · {more.stays}</Link>}
                </div>
              )}
              {sel.h && <div className="mt-2.5 break-words`],
])
console.log('all anchors ok:', ok)
