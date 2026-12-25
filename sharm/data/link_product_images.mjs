// Links catalog products to an illustrative photo from the Open Food Facts pool (off_pool.json, CC BY-SA).
// A photo is used only when it is from the same brand and its Open Food Facts name shares a word with our product
// name, so a product never gets a picture of a different kind of item. Usage: node link_product_images.mjs products.csv
import { readFileSync, writeFileSync } from 'node:fs'
const pool = JSON.parse(readFileSync('E:/madmona-app/sharm/data/off_pool.json', 'utf8'))
const byBrand = Object.fromEntries(Object.entries(pool).map(([b, v]) => [b.toLowerCase(), v.products || []]))
const STOP = new Set(['with', 'and', 'the', 'for', 'pack', 'size', 'large', 'small', 'medium', 'original', 'classic', 'extra'])
const words = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w))
const rows = readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, '').split(/\r?\n/).slice(1).filter(Boolean).map((l) => {
  const m = l.match(/^([^,]+),("(?:[^"]|"")*"|[^,]*),("(?:[^"]|"")*"|[^,]*)$/)
  const un = (x) => String(x || '').replace(/^"|"$/g, '').replace(/""/g, '"')
  return m ? { id: m[1], brand: un(m[2]), name: un(m[3]) } : null
}).filter(Boolean)
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'"
const out = ['begin;']
let hit = 0
for (const r of rows) {
  const list = byBrand[r.brand.toLowerCase()]
  if (!list?.length) continue
  const want = words(r.name)
  let best = null, score = 0
  for (const p of list) {
    if (!p.image_front_url) continue
    const have = new Set(words(`${p.product_name} ${p.product_name_en}`))
    const s = want.filter((w) => have.has(w) || [...have].some((h) => h.startsWith(w) || w.startsWith(h))).length
    if (s > score) { score = s; best = p }
  }
  if (best && score >= 1) { hit++; out.push(`update sharm.master_products set image_path = ${q(best.image_front_url)} where id = ${q(r.id)};`) }
}
out.push('commit;')
writeFileSync('E:/madmona-app/sharm/data/_product_images.sql', out.join('\n') + '\n')
console.log(`products: ${rows.length}, with a brand in the pool: ${rows.filter((r) => byBrand[r.brand.toLowerCase()]?.length).length}, matched to a photo: ${hit}`)
