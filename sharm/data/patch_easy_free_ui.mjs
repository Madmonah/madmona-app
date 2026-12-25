// One-off patch script (kept for the record): easy sign-up, free places, resort services and prices on the map.
import { readFileSync, writeFileSync } from 'node:fs'

const ROOT = 'E:/madmona-app/src/'
let ok = true
const read = (f) => readFileSync(ROOT + f, 'utf8').replace(/\r\n/g, '\n')
function patch(file, pairs) {
  let s = read(file)
  for (const [a, b] of pairs) {
    if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, ':', a.slice(0, 70).replace(/\n/g, ' ')); continue }
    s = s.replace(a, () => b)
  }
  writeFileSync(ROOT + file, s)
}

patch('lib/sharm.ts', [[
  '  ph?: string; w?: string; h?: string; m?: any; r?: number; rc?: number',
  '  ph?: string; w?: string; h?: string; m?: any; r?: number; rc?: number\n  /** دخول مجاني، سعر «يبدأ من» وعملته وملاحظته، وخدمات المكان (f = ببلاش للنزيل) */\n  free?: boolean; pf?: number; pc?: string; pn?: I18n; am?: { c: string; f?: boolean }[]',
]])

patch('components/sharm/MapClient.tsx', [
  ["import { sharmDb, pick, type Boot, type Place } from '@/lib/sharm'", "import { sharmDb, pick, type Boot, type Place, type I18n } from '@/lib/sharm'"],
  ['  const [ready, setReady] = useState(false)',
   "  const [ready, setReady] = useState(false)\n  const [onlyFree, setOnlyFree] = useState(false)\n  const [amen, setAmen] = useState<Record<string, I18n>>({})\n  useEffect(() => { sharmDb.rpc('sharm_amenities').then(({ data }) => setAmen((data as any) || {})) }, [])"],
  ["(cat === 'all' || p.c === cat) &&", "(cat === 'all' || p.c === cat) && (!onlyFree || p.free === true) &&"],
  ['  }, [places, cat, q])', '  }, [places, cat, q, onlyFree])'],
  [`          <button onClick={() => setCat('all')} className={chip(cat === 'all')}>{t('all')} · {places.length}</button>`,
   `          <button onClick={() => setCat('all')} className={chip(cat === 'all')}>{t('all')} · {places.length}</button>
          <button onClick={() => setOnlyFree((v) => !v)} aria-pressed={onlyFree} className={chip(onlyFree)}>{t('free')} · {places.filter((p) => p.free === true).length}</button>`],
  [`          {photos.length > 0 && (`,
   `          {(sel.free === true || sel.pf != null) && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {sel.free === true && <span className="rounded-full bg-[#E7EEE2] px-3 text-xs font-bold leading-6 text-[#2B4521]">{t('free_entry')}</span>}
              {sel.pf != null && <span className="rounded-full bg-[#FDE7D3] px-3 text-xs font-bold leading-6 text-[#7A3A05]">{t('price_from').replace('{n}', \`\${sel.pf} \${sel.pc === 'USD' ? '$' : sel.pc === 'EUR' ? '€' : t('egp')}\`)}{sel.pn ? \` · \${pick(sel.pn, lang)}\` : ''}</span>}
            </div>
          )}
          {photos.length > 0 && (`],
  [`          {sel.d && <p className="mt-2.5 text-sm leading-7">{pick(sel.d, lang)}</p>}`,
   `          {sel.d && <p className="mt-2.5 text-sm leading-7">{pick(sel.d, lang)}</p>}
          {sel.am && sel.am.length > 0 && (
            <div className="mt-2.5">
              {sel.am.some((a) => a.f === true) && (
                <>
                  <div className="text-xs font-bold text-[#2B4521]">{t('free_for_guests')}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">{sel.am.filter((a) => a.f === true).map((a) => <span key={a.c} className="rounded-full bg-[#E7EEE2] px-3 text-xs font-semibold leading-6 text-[#2B4521]">{pick(amen[a.c], lang) || a.c}</span>)}</div>
                </>
              )}
              {sel.am.some((a) => a.f !== true) && (
                <>
                  <div className="mt-2 text-xs font-bold text-[#3F4A43]">{t('hotel_services')}</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">{sel.am.filter((a) => a.f !== true).map((a) => <span key={a.c} className="rounded-full bg-[#EEEDE6] px-3 text-xs font-semibold leading-6 text-[#3F4A43]">{pick(amen[a.c], lang) || a.c}</span>)}</div>
                </>
              )}
            </div>
          )}`],
])

patch('components/sharm/JoinClient.tsx', [
  ['type Field = { code: string; label: I18n; hint?: I18n; type: string;', 'type Field = { code: string; label: I18n; hint?: I18n; type: string; stage?: string;'],
  // أول تسجيل: الخانات الأساسية بس. باقي البيانات بتظهر لما يرجع يعدّل.
  ['              {k.fields.map((f) => (', "              {k.fields.filter((f) => !!app || f.stage !== 'later').map((f) => ("],
  ["{app.status === 'active' ? t('st_active') : t('under_review')}", "{app.status === 'active' ? t('account_ready') : t('under_review')}"],
  [`              <h2 className="mb-2 text-sm font-bold text-[#3F4A43]">{t('documents')}</h2>`,
   `              <h2 className="text-sm font-bold text-[#3F4A43]">{t('documents')}</h2>
              <p className={\`mb-2 mt-1 text-xs leading-5 \${app.docs_due ? 'font-bold text-[#8A1C1C]' : 'text-[#55605A]'}\`}>{(app.docs_due ? t('docs_due_msg') : t('docs_after')).replace('{n}', String(app.docs_after))}</p>`],
])
{
  // لوحة الشغل قبل المستندات: أول حاجة يشوفها بعد التسجيل هي «افتح لوحة شغلك»
  let s = read('components/sharm/JoinClient.tsx')
  const dash = `            {app.dashboard && <Link href={app.dashboard} className="flex h-14 items-center justify-center rounded-2xl bg-[#FA8125] text-base font-bold text-[#16201A]">{t('open_dashboard')}</Link>}\n`
  const docsCard = `            <div className={CARD}>\n              <h2 className="text-sm font-bold text-[#3F4A43]">{t('documents')}</h2>`
  if (!s.includes(dash) || !s.includes(docsCard)) { ok = false; console.log('ANCHOR MISSING in JoinClient (dashboard move)') }
  else { s = s.replace(dash, () => '').replace(docsCard, () => dash + docsCard); writeFileSync(ROOT + 'components/sharm/JoinClient.tsx', s) }
}

const DUE = (href) => `      {DOCS_DUE && <Link href={${href}} className="rounded-xl bg-[#FBE3E3] px-4 py-3 text-sm font-bold leading-6 text-[#8A1C1C] underline">كمّلت عدد الطلبات المسموح من غير مستندات. ارفع مستنداتك من هنا عشان تكمّل شغل.</Link>}\n`
patch('components/sharm/StoreClient.tsx', [
  ['      <div className="rounded-2xl bg-[#2B4521] px-4 py-3 text-sm font-semibold leading-6 text-white">فلوسك كاش كاملة من العميل.',
   DUE('`/join?kind=${store?.kind}`').replace('DOCS_DUE', 'store?.docs_due') + '      <div className="rounded-2xl bg-[#2B4521] px-4 py-3 text-sm font-semibold leading-6 text-white">فلوسك كاش كاملة من العميل.'],
  ['    if (error) setErr(error.message); else loadOrders()', "    if (error) setErr(error.message.includes('docs_required') ? 'ارفع مستنداتك الأول عشان تقبل طلبات جديدة.' : error.message); else loadOrders()"],
  ['المحل منتظر تفعيل مضمونة. تقدر تجهّز أصنافك وأسعارك دلوقتي.', 'المحل موقوف من مضمونة. كلّمنا عشان نراجع الحساب.'],
])
patch('components/sharm/DriverClient.tsx', [
  ['      <div className="rounded-2xl bg-[#2B4521] px-4 py-3 text-sm font-semibold leading-6 text-white">فلوسك كاش كاملة من الزبون.',
   DUE("'/join?kind=driver'").replace('DOCS_DUE', 'me?.docs_due') + '      <div className="rounded-2xl bg-[#2B4521] px-4 py-3 text-sm font-semibold leading-6 text-white">فلوسك كاش كاملة من الزبون.'],
  ["error.message.includes('driver_not_active') ? 'حسابك لسه مش مفعّل.'", "error.message.includes('docs_required') ? 'ارفع مستنداتك الأول عشان تقبل طلبات جديدة.' : error.message.includes('driver_not_active') ? 'حسابك موقوف.'"],
  ['حسابك منتظر تفعيل مضمونة. هتقدر تقبل طلبات بعد التفعيل.', 'حسابك موقوف من مضمونة. كلّمنا عشان نراجع الحساب.'],
])

patch('components/sharm/AdminClient.tsx', [
  ["import { sharmAuth as db } from '@/lib/sharmAuth'", "import { sharmAuth as db } from '@/lib/sharmAuth'\nimport PlaceEditor from './PlaceEditor'"],
  [`      <section className={CARD}>
        <h2 className="text-base font-bold">الكتالوج الجاهز</h2>`,
   `      <PlaceEditor />

      <section className={CARD}>
        <h2 className="text-base font-bold">الكتالوج الجاهز</h2>`],
  ['ويظهروا هنا «منتظر التفعيل».', 'وحسابهم بيشتغل فورًا من غير موافقة، والمستندات بتتطلب بعد 10 طلبات. تقدر توقف أي حساب من الحالة.'],
])
console.log('all anchors ok:', ok)
