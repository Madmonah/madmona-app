// Applies the hand-written translations of mart sections, hotel services and provider kinds (names_sections.json)
// through the translation queue. Usage: node load_names_sections.mjs pending.json
//   pending.json = rows {id, table_name, row_key, column_name, target_lang, en} for the pending "name" entries.
import { readFileSync, writeFileSync } from 'node:fs'
const T = JSON.parse(readFileSync('E:/madmona-app/sharm/data/names_sections.json', 'utf8'))
const rows = JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''))
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'"
const out = ['begin;']
let miss = 0
for (const r of rows) {
  const i = T._order.indexOf(r.target_lang)
  const v = T[r.en]?.[i]
  if (!v) { miss++; continue }
  out.push(`select sharm.apply_translation(${r.id}, ${q(v)}, 'claude-chat');`)
}
out.push('commit;')
writeFileSync('E:/madmona-app/sharm/data/_sections.sql', out.join('\n') + '\n')
console.log('pending rows:', rows.length, '| translated:', out.length - 2, '| no translation written:', miss)
