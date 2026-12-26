// Turns the ready-made menu lists into sharm/db/038b_menu_templates_seed.sql:
//   restaurant_template.json  – cuisines (fast food, Egyptian, grills, seafood, starters), each with its sections
//   cafe_template.json        – the cafe and drinks sections
// Every name is in 9 languages. Safe to run again after editing a json: sections are matched by code, items by position.
import { readFileSync, writeFileSync } from 'node:fs'
const ROOT = 'E:/madmona-app/sharm/'
const R = JSON.parse(readFileSync(ROOT + 'data/restaurant_template.json', 'utf8'))
const C = JSON.parse(readFileSync(ROOT + 'data/cafe_template.json', 'utf8'))
const LANGS = R._order
if (JSON.stringify(LANGS) !== JSON.stringify(C._order)) throw new Error('language order differs between the two files')
const groups = [...R.groups, { code: 'cafe', name: 'كافيه ومشروبات', base: 1000, sections: C.sections }]
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'"
const obj = (vals) => {
  if (!Array.isArray(vals) || vals.length !== LANGS.length || vals.some((v) => !String(v || '').trim())) throw new Error('wrong number of languages: ' + JSON.stringify(vals).slice(0, 60))
  return q(JSON.stringify(Object.fromEntries(LANGS.map((l, i) => [l, vals[i]])))) + '::jsonb'
}
const g = [], secs = [], items = [], codes = new Set(), names = new Set()
groups.forEach((gr, gi) => {
  g.push(`(${q(gr.code)}, ${q(gr.name)}, ${(gi + 1) * 10})`)
  gr.sections.forEach((s, si) => {
    if (codes.has(s.code)) throw new Error('section code used twice: ' + s.code)
    if (names.has(s.name[0])) throw new Error('section name used twice: ' + s.name[0])
    codes.add(s.code); names.add(s.name[0])
    // sort = the order the customer sees the sections in (starters first, drinks last)
    secs.push(`(${q(s.code)}, ${obj(s.name)}, ${s.sort ?? gr.base + (si + 1) * 10}, ${q(gr.code)})`)
    const seen = new Set()
    s.items.forEach((it, ii) => {
      if (seen.has(it[0])) throw new Error('item twice in ' + s.code + ': ' + it[0])
      seen.add(it[0])
      items.push(`(${q(s.code)}, ${obj(it)}, ${(ii + 1) * 10})`)
    })
  })
})
writeFileSync(ROOT + 'db/038b_menu_templates_seed.sql', `-- 038b: الأصناف الجاهزة للمطاعم والكافيهات. متولّد من sharm/data/restaurant_template.json + cafe_template.json (load_menu_templates.mjs).
insert into sharm.menu_groups (code, name, sort) values
${g.join(',\n')}
on conflict (code) do update set name = excluded.name, sort = excluded.sort;
insert into sharm.menu_sections (code, name, sort, grp) values
${secs.join(',\n')}
on conflict (code) do update set name = excluded.name, sort = excluded.sort, grp = excluded.grp;
insert into sharm.menu_templates (section_code, name, sort) values
${items.join(',\n')}
on conflict (section_code, sort) do update set name = excluded.name;
`)
console.log('groups:', g.length, 'sections:', secs.length, 'items:', items.length)
