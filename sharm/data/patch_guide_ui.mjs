// One-off patch (kept for the record): the "Tourist guide" tile on the home page now opens /guide instead of
// saying "soon"; the map opens on a category from a link (/map?c=pharmacy); /guide is in the sitemap.
import { readFileSync, writeFileSync } from 'node:fs'
const ROOT = 'E:/madmona-app/'
let ok = true
const edit = (file, pairs) => {
  let s = readFileSync(ROOT + file, 'utf8').replace(/\r\n/g, '\n')
  for (const [a, b] of pairs) { if (!s.includes(a)) { ok = false; console.log('ANCHOR MISSING in', file, '->', a.slice(0, 70)) } else s = s.replace(a, () => b) }
  writeFileSync(ROOT + file, s)
}
edit('src/components/sharm/HomeClient.tsx', [["{tile('guide', 'book', BookOpen, t('tile_guide'))}", "{tile('guide', 'book', BookOpen, t('tile_guide'), '/guide')}"]])
edit('src/components/sharm/MapClient.tsx', [[
  "    if (qp) { setQ(qp); setList(true) }\n",
  "    if (qp) { setQ(qp); setList(true) }\n    // لينك مباشر لتصنيف: /map?c=pharmacy أو /map?c=free\n    const cp = new URLSearchParams(window.location.search).get('c')\n    if (cp && (cp === 'free' || boot.categories.some((c) => c.code === cp))) setCat(cp)\n",
]])
edit('src/app/sitemap.ts', [["...['join', 'share', 'install']", "...['guide', 'join', 'share', 'install']"]])
console.log('all ok:', ok)
