// One-off patch script (kept for the record): wires the mart, pharmacy and store pages into the app.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'

const ROOT = 'E:/madmona-app/src/'
let ok = true
function patch(file, pairs) {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) {
    if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, ':', a.slice(0, 60).replace(/\n/g, ' ')) ; continue }
    s = s.replace(a, b)
  }
  writeFileSync(ROOT + file, s)
}

const page = (comp, props, title) => `import ${comp} from '@/components/sharm/${comp}'
import { getBoot } from '@/lib/sharm'

export const dynamic = 'force-dynamic'
export const metadata = { title: '${title}' }

export default async function Page() {
  const boot = await getBoot()
  if (!boot) return <main className="flex min-h-dvh items-center justify-center p-8 text-center">الخدمة مش متاحة دلوقتي. جرّب تاني بعد شوية.</main>
  return <${comp} boot={boot} ${props} />
}
`
for (const d of ['mart', 'pharmacy', 'store']) mkdirSync(ROOT + 'app/' + d, { recursive: true })
writeFileSync(ROOT + 'app/mart/page.tsx', page('MartClient', 'kind="supermarket" service="mart"', 'مارت — مضمونة شرم الشيخ'))
writeFileSync(ROOT + 'app/pharmacy/page.tsx', page('MartClient', 'kind="pharmacy" service="pharmacy"', 'صيدلية — مضمونة شرم الشيخ'))
writeFileSync(ROOT + 'app/store/page.tsx', `import StoreClient from '@/components/sharm/StoreClient'

export const metadata = { title: 'واجهة المحل — مضمونة', robots: { index: false, follow: false } }

export default function StorePage() {
  return <StoreClient />
}
`)

patch('components/sharm/MartClient.tsx', [['max-w-[calc(32rem-2rem)]', 'max-w-[30rem]']])

patch('lib/sharm.ts', [[
  "services: { code: string; name: I18n; icon: string | null; payment: string }[]",
  "services: { code: string; name: I18n; icon: string | null; payment: string; config?: { href?: string } | null }[]",
]])

patch('components/sharm/HomeClient.tsx', [[
`            return (
              <button key={s.code} onClick={soon} className={TILE}>
                <Icon size={26} className="text-[#2B4521]" aria-hidden />
                <span>{pick(s.name, lang)}</span>
                <span className="text-[10px] font-bold text-[#7A3A05]">{t('soon')}</span>
              </button>
            )`,
`            // الخدمة اللي ليها لينك في القاعدة بتتفتح، والباقي «قريبًا»
            if (s.config?.href) return (
              <Link key={s.code} href={s.config.href} className={TILE}>
                <Icon size={26} className="text-[#2B4521]" aria-hidden />
                <span>{pick(s.name, lang)}</span>
              </Link>
            )
            return (
              <button key={s.code} onClick={soon} className={TILE}>
                <Icon size={26} className="text-[#2B4521]" aria-hidden />
                <span>{pick(s.name, lang)}</span>
                <span className="text-[10px] font-bold text-[#7A3A05]">{t('soon')}</span>
              </button>
            )`,
]])

patch('components/sharm/AdminClient.tsx', [
  [`import { createClient } from '@supabase/supabase-js'
import { pick, type I18n } from '@/lib/sharm'

const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, storageKey: 'sharm-admin-auth' },
})`,
   `import { pick, type I18n } from '@/lib/sharm'
import { sharmAuth as db } from '@/lib/sharmAuth'`],
  [`  const shell = (children: React.ReactNode) => (`,
   `  const setOwner = async (id: string, em: string) => {
    const r = await db.rpc('sharm_admin_set_owner', { p_id: id, p_email: em })
    if (r.error) setErr(r.error.message); else load()
  }

  const shell = (children: React.ReactNode) => (`],
  [`                {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>`,
   `                {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <form onSubmit={(e) => { e.preventDefault(); setOwner(p.id, (e.currentTarget.elements.namedItem('em') as HTMLInputElement).value) }} className="flex w-full gap-2">
                <input name="em" defaultValue={p.owner_email || ''} placeholder="إيميل جوجل لصاحب المحل (بيه يدخل واجهة المحل)" dir="ltr" inputMode="email" className={INPUT} />
                <button className="h-11 shrink-0 rounded-xl bg-[#2B4521] px-4 text-sm font-bold text-white">احفظ</button>
              </form>`],
  [`        <h2 className="text-base font-bold">مقدمو الخدمة ({providers.length})</h2>`,
   `        <h2 className="text-base font-bold">مقدمو الخدمة ({providers.length})</h2>
        <p className="mt-1 text-xs leading-5 text-[#55605A]">صاحب المحل بيدخل من <span dir="ltr">madmonacairo.com/store</span> بإيميل جوجل المسجل هنا. وإنت كأدمن تقدر تفتح نفس الصفحة وتدير أي محل.</p>`],
])
console.log('all anchors ok:', ok)
