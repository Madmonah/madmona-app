// One-off patch (kept for the record): cafes and restaurants get a menu.
//  - the customer ordering screen (MartClient) also serves kind "food": sections, photos and descriptions from the place's own menu;
//  - the store dashboard shows the menu editor for cafes and restaurants instead of the supermarket catalog.
import { readFileSync, writeFileSync } from 'node:fs'
const ROOT = 'E:/madmona-app/'
let ok = true
const edit = (file, pairs) => {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) { if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, '->', a.slice(0, 70)) } else s = s.replace(a, () => b) }
  writeFileSync(ROOT + file, s)
}
edit('src/components/sharm/MartClient.tsx', [
  ["type Product = { id: string; brand?: I18n; name: I18n; size?: string; rx?: boolean; price: number; img?: string }", "type Product = { id: string; brand?: I18n; name: I18n; size?: string; rx?: boolean; price: number; img?: string; photo?: string; desc?: I18n }"],
  ["const SAVED = 'sharm_customer'\n", "const SAVED = 'sharm_customer'\n// صورة صنف من منيو مطعم أو كافيه (مرفوعة عندنا)\nconst photoUrl = (path: string) => `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public/listings/${path}`\n"],
  ["kind: 'supermarket' | 'pharmacy'; service: string;", "kind: 'supermarket' | 'pharmacy' | 'food'; service: string;"],
  ["          <h1 className=\"text-xl font-bold\">{t('choose_store')}</h1>\n", "          <h1 className=\"text-xl font-bold\">{kind === 'food' ? t('food_pick') : t('choose_store')}</h1>\n"],
  ["          {stores?.length === 0 && <p className=\"rounded-2xl bg-white p-5 text-center text-sm leading-7 text-[#55605A]\">{t('no_stores')}</p>}\n", "          {stores?.length === 0 && <p className=\"rounded-2xl bg-white p-5 text-center text-sm leading-7 text-[#55605A]\">{kind === 'food' ? t('no_menus') : t('no_stores')}</p>}\n"],
  ["              <h2 className=\"mb-2 text-sm font-bold text-[#3F4A43]\">{pick(c.name, lang)}</h2>", "              <h2 className=\"mb-2 text-sm font-bold text-[#3F4A43]\">{pick(c.name, lang) || t('menu_other')}</h2>"],
  ["{p.img && <img src={p.img} alt=\"\" loading=\"lazy\" className=\"h-16 w-16 shrink-0 rounded-xl bg-white object-contain\" />}", "{(p.img || p.photo) && <img src={p.img || photoUrl(p.photo!)} alt=\"\" loading=\"lazy\" className={`h-16 w-16 shrink-0 rounded-xl bg-white ${p.photo ? 'object-cover' : 'object-contain'}`} />}"],
  ["                      <div className=\"text-xs text-[#55605A]\">{p.size}</div>", "                      <div className=\"text-xs leading-5 text-[#55605A]\">{p.size}{pick(p.desc, lang)}</div>"],
])
// the food page: links to table booking and to registering a place, under the list of menus
{
  const f = 'src/components/sharm/MartClient.tsx'
  let s = readFileSync(ROOT + f, 'utf8')
  const a = "          ))}\n        </main>\n      )}\n\n      {step === 'menu' && ("
  if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', f, '-> stores list end') }
  else s = s.replace(a, () => "          ))}\n          {kind === 'food' && (\n            <div className=\"mt-auto flex flex-col gap-2.5 pt-2\">\n              <Link href=\"/food/tables\" className=\"flex h-[52px] items-center justify-center rounded-2xl bg-[#2B4521] text-sm font-bold text-white\">{t('book_table')}</Link>\n              <Link href=\"/join?kind=cafe\" className=\"flex h-[52px] items-center justify-center rounded-2xl border border-[#2B4521] bg-white text-sm font-bold text-[#2B4521]\">{t('add_yours')}</Link>\n            </div>\n          )}\n        </main>\n      )}\n\n      {step === 'menu' && (")
  writeFileSync(ROOT + f, s)
}
edit('src/components/sharm/StoreClient.tsx', [
  ["import Alerts from './Alerts'\n", "import Alerts from './Alerts'\nimport MenuEditor from './MenuEditor'\n"],
  ["  useEffect(() => { if (sid && tab === 'catalog') loadCatalog() }, [sid, tab, loadCatalog])", "  // الكافيه والمطعم ليهم منيو خاص بيهم بدل الكتالوج الجاهز\n  const hasMenu = !!stores?.find((s) => s.id === sid)?.menu\n  useEffect(() => { if (sid && tab === 'catalog' && !hasMenu) loadCatalog() }, [sid, tab, loadCatalog, hasMenu])"],
  ["      <Alerts id={sid} count={newCount} />\n", "      <Alerts id={sid} count={newCount} />\n      {hasMenu && <Link href=\"/host\" className=\"flex h-12 items-center justify-center rounded-2xl border border-[#2B4521] bg-white text-sm font-bold text-[#2B4521]\">حجز الترابيزات والعروض</Link>}\n"],
  [">أصنافي وأسعاري</button>", ">{hasMenu ? 'المنيو' : 'أصنافي وأسعاري'}</button>"],
  ["      {tab === 'catalog' && (\n        <>", "      {tab === 'catalog' && hasMenu && <MenuEditor sid={sid} />}\n\n      {tab === 'catalog' && !hasMenu && (\n        <>"],
])
edit('src/app/sitemap.ts', [["['stays', 'cars', 'trips', 'food', 'mart', 'pharmacy']", "['stays', 'cars', 'trips', 'food', 'food/tables', 'mart', 'pharmacy']"]])
console.log('all ok:', ok)
