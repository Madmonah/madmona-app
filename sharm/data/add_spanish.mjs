// Adds Spanish (es) as the 10th language, from es_data.json:
//  1. appends the Spanish name to every section and item in cafe_template.json / restaurant_template.json
//  2. writes sharm/db/039_spanish.sql: the language row, every interface string, and the names of
//     categories, place categories, amenities, services and provider kinds
// Run load_menu_templates.mjs afterwards to regenerate the menu seed. Safe to run again.
import { readFileSync, writeFileSync } from 'node:fs'
const ROOT = 'E:/madmona-app/sharm/'
const E = JSON.parse(readFileSync(ROOT + 'data/es_data.json', 'utf8'))
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'"
const compact = (o) => JSON.stringify(o, null, 2).replace(/\[\n\s+("(?:[^"\\]|\\.)*"(?:,\n\s+"(?:[^"\\]|\\.)*")*)\n\s+\]/g, (m, inner) => '[' + inner.replace(/,\n\s+/g, ', ') + ']') + '\n'

// 1. menu templates
const missing = []
const es = (arr) => { const v = E.menu_by_ar[arr[0]]; if (!v) missing.push(arr[0]); return v }
for (const f of ['cafe_template.json', 'restaurant_template.json']) {
  const T = JSON.parse(readFileSync(ROOT + 'data/' + f, 'utf8'))
  if (T._order.includes('es')) { console.log(f, 'already has es'); continue }
  const secs = T.sections || T.groups.flatMap((g) => g.sections)
  for (const s of secs) { s.name.push(es(s.name)); for (const it of s.items) it.push(es(it)) }
  T._order.push('es')
  if (!missing.length) { writeFileSync(ROOT + 'data/' + f, compact(T)); console.log(f, 'sections', secs.length, 'items', secs.reduce((a, s) => a + s.items.length, 0)) }
}
if (missing.length) { console.log('NO SPANISH FOR:', missing.join(' | ')); process.exit(1) }

// 2. sql
const strings = Object.entries(E.strings)
const upd = (table, col, where, val) => `update sharm.${table} set ${col} = coalesce(${col}, '{}'::jsonb) || jsonb_build_object('es', ${q(val)}) where ${where};`
const sql = [
  '-- 039: اللغة الإسبانية (es) لغة عاشرة. متولّد من sharm/data/es_data.json (add_spanish.mjs).',
  `insert into sharm.languages (code, name, dir, is_active, sort) values ('es', 'Español', 'ltr', true, 10) on conflict (code) do update set name = excluded.name, is_active = true;`,
  'insert into sharm.translations (key, language_code, value) values',
  strings.map(([k, v]) => `(${q(k)},'es',${q(v)})`).join(',\n'),
  'on conflict (key, language_code) do update set value = excluded.value;',
  ...Object.entries(E.amenities).map(([c, v]) => upd('amenities', 'name', `code = ${q(c)}`, v)),
  ...Object.entries(E.categories_by_en).map(([en, v]) => upd('categories', 'name', `name ->> 'en' = ${q(en)}`, v)),
  ...Object.entries(E.place_categories).map(([c, v]) => upd('place_categories', 'name', `code = ${q(c)}`, v)),
  ...Object.entries(E.services).map(([c, v]) => upd('services', 'name', `code = ${q(c)}`, v)),
  ...Object.entries(E.provider_kinds).flatMap(([c, [n, b]]) => [upd('provider_kinds', 'name', `code = ${q(c)}`, n), upd('provider_kinds', 'blurb', `code = ${q(c)}`, b)]),
  `update sharm.cities set name = name || jsonb_build_object('es', 'Sharm El Sheikh') where name ->> 'en' = 'Sharm El Sheikh';`,
  // أصناف المنيو اللي أصحاب الأماكن اختاروها من الجاهز قبل كده ولسه باسمها الأصلي: تاخد الاسم الإسباني من التمبلت (بيتنفذ بعد 038b)
  '',
].join('\n')
writeFileSync(ROOT + 'db/039_spanish.sql', sql)
writeFileSync(ROOT + 'db/039c_spanish_menu_items.sql', `-- 039c: بعد تحديث التمبلت (038b): الأصناف اللي أصحاب الأماكن اختاروها من الجاهز ولسه باسمها العربي الأصلي تاخد الاسم الإسباني.
update sharm.menu_items mi set name = mi.name || jsonb_build_object('es', t.name ->> 'es')
  from sharm.menu_templates t where t.id = mi.template_id and mi.name ->> 'ar' = t.name ->> 'ar' and t.name ? 'es' and not (mi.name ? 'es');
`)
console.log('strings:', strings.length)
