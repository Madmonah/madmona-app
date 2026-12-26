// Turns a strings json ({key: [ar,en,ru,uk,it,de,pl,zh,ja,es]}) into an upsert for sharm.translations.
// Usage: node load_strings.mjs strings_rentals.json  -> writes _strings.sql next to it.
import { readFileSync, writeFileSync } from 'node:fs'
const D = 'E:/madmona-app/sharm/data/'
const T = JSON.parse(readFileSync(D + process.argv[2], 'utf8'))
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'"
const rows = []
for (const [k, vals] of Object.entries(T)) {
  if (k === '_order') continue
  if (vals.length !== T._order.length) throw new Error('wrong number of languages for ' + k)
  vals.forEach((v, i) => rows.push(`(${q(k)},${q(T._order[i])},${q(v)})`))
}
writeFileSync(D + '_strings.sql', `begin;\ninsert into sharm.translations (key, language_code, value) values\n${rows.join(',\n')}\non conflict (key, language_code) do update set value = excluded.value;\ncommit;\n`)
console.log('strings:', rows.length)
