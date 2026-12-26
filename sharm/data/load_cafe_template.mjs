// Turns cafe_template.json (sections and items, each in 9 languages) into sharm/db/036b_cafe_template_seed.sql.
// Safe to run again after editing the json: rows are matched by section code and position.
import { readFileSync, writeFileSync } from 'node:fs'
const ROOT = 'E:/madmona-app/sharm/'
const T = JSON.parse(readFileSync(ROOT + 'data/cafe_template.json', 'utf8'))
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'"
const obj = (vals) => { if (vals.length !== T._order.length) throw new Error('wrong number of languages: ' + vals[0]); return q(JSON.stringify(Object.fromEntries(T._order.map((l, i) => [l, vals[i]])))) + '::jsonb' }
const secs = [], items = []
T.sections.forEach((s, si) => {
  secs.push(`(${q(s.code)}, ${obj(s.name)}, ${(si + 1) * 10})`)
  s.items.forEach((it, ii) => items.push(`(${q(s.code)}, ${obj(it)}, ${(ii + 1) * 10})`))
})
writeFileSync(ROOT + 'db/036b_cafe_template_seed.sql', `-- 036b: أصناف تمبلت الكافيه. الملف ده متولّد من sharm/data/cafe_template.json (load_cafe_template.mjs).
insert into sharm.menu_sections (code, name, sort) values
${secs.join(',\n')}
on conflict (code) do update set name = excluded.name, sort = excluded.sort;
insert into sharm.menu_templates (section_code, name, sort) values
${items.join(',\n')}
on conflict (section_code, sort) do update set name = excluded.name;
`)
console.log('sections:', secs.length, 'items:', items.length)
