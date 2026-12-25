// Arabic names for map places, written by hand in the chat (names_ar_1..3.json: English/Latin name -> Arabic).
// They are applied through the translation queue (apply_translation), the same path every other translation
// takes, so the queue jobs for these names are closed instead of being left pending.
import { readFileSync, writeFileSync } from 'node:fs'
const D = 'E:/madmona-app/sharm/data/'
const map = {}
for (const n of [1, 2, 3]) Object.assign(map, JSON.parse(readFileSync(`${D}names_ar_${n}.json`, 'utf8')))
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'"
const values = Object.entries(map).map(([k, v]) => `(${q(k)},${q(v)})`).join(',\n')
writeFileSync(D + '_names_ar.sql', `begin;
create temp table _ar (nm text primary key, ar text) on commit drop;
insert into _ar values
${values};
-- through the queue where a job is waiting
select count(*) as applied_from_queue from (
  select sharm.apply_translation(j.id, a.ar, 'claude-chat')
    from sharm.translation_queue j join _ar a on a.nm = j.source_text
   where j.table_name = 'places' and j.column_name = 'name' and j.target_lang = 'ar' and j.status = 'pending') s;
-- and directly for any place that had no waiting job
update sharm.places p set name = p.name || jsonb_build_object('ar', a.ar)
  from _ar a where a.nm = coalesce(p.name ->> 'en', p.name ->> 'default') and coalesce(p.name ->> 'ar', '') = '';
commit;
`)
console.log('names in the files:', Object.keys(map).length)
