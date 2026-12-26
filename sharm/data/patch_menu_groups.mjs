// الأصناف الجاهزة متقسمة بنوع المطبخ (فاست فود، شرقي، مشويات، أسماك، مقبلات، كافيه)
import { readFileSync, writeFileSync } from 'node:fs'
const root = 'E:/madmona-app/'
let allOk = true
const patch = (file, reps) => {
  const p = root + file
  let s = readFileSync(p, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of reps) {
    if (s.includes(b)) continue
    if (!s.includes(a)) { allOk = false; console.log('ANCHOR MISSING', file, '::', a.slice(0, 80)); continue }
    s = s.replace(a, () => b)
  }
  writeFileSync(p, s)
}

patch('src/components/sharm/MenuEditor.tsx', [
  ["export default function MenuEditor({ sid }: { sid: string }) {", "export default function MenuEditor({ sid, kind }: { sid: string; kind?: string }) {"],
  ["  const [q, setQ] = useState('')\n", "  const [q, setQ] = useState('')\n  const [grp, setGrp] = useState('')\n"],
  ["  useEffect(() => { first.current = true; setItems(null); setReady(null); setF(null); load() }, [load])",
   "  useEffect(() => { first.current = true; setItems(null); setReady(null); setF(null); setGrp(''); load() }, [load])"],
  ["  const shownReady = useMemo(() => {\n    const w = q.trim().toLowerCase()\n    if (!w) return ready || []",
   `  // أنواع المطابخ، وجنب كل نوع عدد الأصناف اللي صاحب المكان مسعّرها منه
  const tplGroups = useMemo(() => {
    const m = new Map<string, { code: string; name: string; n: number }>()
    for (const s of ready || []) {
      const g = m.get(s.group) || { code: s.group, name: s.group_name, n: 0 }
      g.n += s.items.filter((x: any) => x.price != null && x.available).length
      m.set(s.group, g)
    }
    return Array.from(m.values())
  }, [ready])
  // بنفتح على النوع اللي هو شغال منه فعلًا، ولو لسه: الكافيه على المشروبات والمطعم على أول مطبخ
  useEffect(() => {
    if (!tplGroups.length || tplGroups.some((g) => g.code === grp)) return
    const used = [...tplGroups].sort((a, b) => b.n - a.n)[0]
    setGrp(used.n > 0 ? used.code : (kind === 'cafe' ? tplGroups.find((g) => g.code === 'cafe') : tplGroups.find((g) => g.code !== 'cafe'))?.code || tplGroups[0].code)
  }, [tplGroups, grp, kind])
  const shownReady = useMemo(() => {
    const w = q.trim().toLowerCase()
    if (!w) return (ready || []).filter((s) => s.group === grp)`],
  ["  }, [ready, q])\n  const picked =", "  }, [ready, q, grp])\n  const picked ="],
  ["الأصناف المعروفة جاهزة ومترجمة للسياح. اكتب سعر الصنف اللي عندك بس، وهو يظهر للزبون.", "الأصناف المعروفة جاهزة ومترجمة للسياح. اختار نوع الأكل، واكتب سعر الصنف اللي عندك بس، وهو يظهر للزبون."],
  ["          {ready === null && <div className=\"h-40 animate-pulse rounded-2xl bg-white\" />}",
   `          {!q.trim() && tplGroups.length > 1 && (
            <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
              {tplGroups.map((g) => (
                <button key={g.code} type="button" data-ready-group={g.code} aria-pressed={g.code === grp} onClick={() => setGrp(g.code)}
                  className={\`h-11 shrink-0 rounded-full px-4 text-sm font-bold \${g.code === grp ? 'bg-[#2B4521] text-white' : 'bg-white text-[#2B4521]'}\`}>{g.name}{g.n ? \` · \${g.n}\` : ''}</button>
              ))}
            </div>
          )}
          {ready === null && <div className="h-40 animate-pulse rounded-2xl bg-white" />}
          {ready !== null && q.trim() && shownReady.length === 0 && <p className="rounded-2xl bg-white px-4 py-3 text-sm text-[#55605A]">مفيش صنف جاهز بالاسم ده. ضيفه من «المنيو بتاعي» بزرار «ضيف صنف من عندك».</p>}`],
])

patch('src/components/sharm/StoreClient.tsx', [
  ["<MenuEditor sid={sid} />", "<MenuEditor sid={sid} kind={store?.kind} />"],
])

patch('sharm/data/e2e_menu.mjs', [
  ["  ok('clearing the price takes the item off the menu', gone === false)\n",
   `  ok('clearing the price takes the item off the menu', gone === false)
  // ── restaurant lists: pick a cuisine, price an item, the tourist reads it in his language ──
  const chips = await dash.locator('[data-ready-group]').allInnerTexts()
  ok('a cafe opens on the cafe list and can switch to fast food, Egyptian, grills, seafood and starters', await dash.locator('[data-ready-group="cafe"][aria-pressed="true"]').count() === 1 && ['فاست فود', 'أكل شرقي', 'مشويات', 'أسماك', 'مقبلات وسلطات'].every((x) => chips.some((c) => c.includes(x))), chips.join(' | '))
  await dash.locator('[data-ready-group="seafood"]').click()
  const seaText = await dash.locator('[data-menu-editor]').innerText()
  const shrimp = dash.locator('[data-ready-item]', { hasText: 'جمبري مشوي' }).locator('input[inputmode="decimal"]')
  await shrimp.fill('450'); await shrimp.blur()
  await dash.waitForTimeout(2500)
  const sea = (await call(guest, 'sharm_store_menu', { p_provider: cafeId })).data?.categories
  const seaCat = sea?.find((c) => c.name?.ru === 'Креветки и кальмары')
  ok('the seafood list shows fish and shrimp only, and a priced item reaches the menu translated, before the drinks', seaText.includes('بوري مشوي') && !seaText.includes('إسبريسو') && seaCat?.products?.some((x) => x.name?.de === 'Gegrillte Garnelen' && Number(x.price) === 450) && sea.indexOf(seaCat) < sea.findIndex((c) => c.name?.en === 'Coffee'), JSON.stringify(sea?.map((c) => c.name?.en || c.name?.ar)))
  await dash.locator('input[type="search"]').fill('كشري')
  await dash.waitForTimeout(400)
  ok('search finds an item in any cuisine', await dash.locator('[data-ready-item]').count() === 3)
  await dash.locator('input[type="search"]').fill('')
  await dash.locator('[data-ready-group="seafood"]').click()
  const shrimp2 = dash.locator('[data-ready-item]', { hasText: 'جمبري مشوي' }).locator('input[inputmode="decimal"]')
  await shrimp2.fill(''); await shrimp2.blur()
  await dash.waitForTimeout(2500)
`],
])
console.log('ok:', allOk)
