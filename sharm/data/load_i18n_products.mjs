// Product names for the supermarket and pharmacy catalog in the 8 languages that were missing
// (i18n_products_1..3.json: English name -> [ru, uk, it, de, pl, zh, ja, es], written by hand in the chat).
// A key "Category::Name" applies only inside that category (for names that mean different things in two categories).
// Writes sharm/data/_i18n_products.sql; the waiting queue jobs are closed in the same transaction.
import { readFileSync, writeFileSync } from 'node:fs'
const D = 'E:/madmona-app/sharm/data/'
const q = (s) => s == null ? 'null' : "'" + String(s).replace(/'/g, "''") + "'"
const rows = []
let order = null
for (const n of [1, 2, 3]) {
  const T = JSON.parse(readFileSync(`${D}i18n_products_${n}.json`, 'utf8'))
  order = T._order
  for (const [k, vals] of Object.entries(T)) {
    if (k === '_order') continue
    if (vals.length !== order.length || vals.some((v) => !String(v || '').trim())) throw new Error('wrong number of languages: ' + k)
    const [cat, en] = k.includes('::') ? k.split('::') : [null, k]
    vals.forEach((v, i) => rows.push(`(${q(cat)},${q(en)},${q(order[i])},${q(v)})`))
  }
}
writeFileSync(D + '_i18n_products.sql', `begin;
create temp table _t (cat text, en text, lang text, v text) on commit drop;
insert into _t values
${rows.join(',\n')};
update sharm.master_products m set name = m.name || x.j from (
  select m2.id, jsonb_object_agg(t.lang, t.v) as j
    from sharm.master_products m2 join sharm.categories c on c.id = m2.category_id
    join _t t on t.en = m2.name ->> 'en'
     and (t.cat = c.name ->> 'en' or (t.cat is null and not exists (select 1 from _t s where s.en = t.en and s.cat = c.name ->> 'en')))
   group by m2.id) x where x.id = m.id;
update sharm.translation_queue j set status = 'done', provider = 'claude-chat', translated_text = m.name ->> j.target_lang, error = null, updated_at = now()
  from sharm.master_products m
 where j.table_name = 'master_products' and j.column_name = 'name' and j.row_key = m.id::text and j.status = 'pending' and m.name ? j.target_lang;
commit;
select 'products' as what, count(*)::text as n from sharm.master_products
union all select 'products with all 10 languages', count(*)::text from sharm.master_products m where (select count(*) from sharm.languages l where l.is_active and m.name ? l.code) = (select count(*) from sharm.languages where is_active)
union all select 'names still untranslated', coalesce(string_agg(distinct m.name ->> 'en', ' | '), '-') from sharm.master_products m where not m.name ? 'es'
union all select 'queue jobs still waiting (products)', count(*)::text from sharm.translation_queue where table_name = 'master_products' and status = 'pending';
`)
console.log('rows:', rows.length)
