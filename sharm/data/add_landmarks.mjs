// Adds well-known Sharm landmarks that the first OpenStreetMap import missed. Coordinates come from OpenStreetMap's
// own search (Nominatim, one request per second); a landmark is only added when the search returns a result
// inside the Sharm area. The free/ticketed flag is from general knowledge and is marked as such (editable in admin).
import { writeFileSync } from 'node:fs'
const WANT = [
  { q: 'Genena City, Sharm El Sheikh', en: 'Genena City', ar: 'جنينة سيتي', cat: 'shop', free: true },
  { q: 'Hollywood Sharm El Sheikh', en: 'Hollywood Sharm El Sheikh', ar: 'هوليوود شرم الشيخ', cat: 'fun', free: null },
  { q: 'Sharm El Sheikh Museum', en: 'Sharm El Sheikh Museum', ar: 'متحف شرم الشيخ', cat: 'sight', free: false },
  { q: 'Ras Mohammed National Park', en: 'Ras Mohammed National Park', ar: 'محمية رأس محمد', cat: 'sight', free: false },
  { q: 'Nabq Protected Area', en: 'Nabq Protected Area', ar: 'محمية نبق', cat: 'sight', free: false },
  { q: 'Farsha Cafe, Sharm El Sheikh', en: 'Farsha Cafe', ar: 'كافيه فرشة', cat: 'cafe', free: null },
  { q: 'Sharm El Sheikh International Airport', en: 'Sharm El Sheikh International Airport', ar: 'مطار شرم الشيخ الدولي', cat: 'transport', free: null },
  { q: 'Naama Bay, Sharm El Sheikh', en: 'Naama Bay', ar: 'خليج نعمة', cat: 'sight', free: true },
]
const inArea = (lat, lon) => lat > 27.70 && lat < 28.45 && lon > 34.05 && lon < 34.60
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'"
const sql = ['begin;']
for (const w of WANT) {
  const r = await fetch('https://nominatim.openstreetmap.org/search?format=jsonv2&limit=3&accept-language=en&q=' + encodeURIComponent(w.q), { headers: { 'User-Agent': 'MadmonaSharm/0.1 (madmona@madmonacairo.com)' } })
  const hits = r.ok ? await r.json() : []
  const h = hits.find((x) => inArea(Number(x.lat), Number(x.lon)))
  console.log(w.en.padEnd(40), h ? `${Number(h.lat).toFixed(4)}, ${Number(h.lon).toFixed(4)}  (${h.osm_type}/${h.osm_id}: ${String(h.display_name).slice(0, 60)})` : 'NOT FOUND in the Sharm area, skipped')
  if (h) {
    const sid = `osm:${h.osm_type}/${h.osm_id}`
    sql.push(`insert into sharm.places (city_id, category_code, name, lat, lng, source, source_id, is_free, free_source)
select (select id from sharm.cities where slug = 'sharm-el-sheikh'), ${q(w.cat)}, jsonb_build_object('en', ${q(w.en)}, 'ar', ${q(w.ar)}, 'default', ${q(w.en)}), ${Number(h.lat)}, ${Number(h.lon)}, 'nominatim', ${q(sid)}, ${w.free === null ? 'null' : w.free}, ${w.free === null ? 'null' : w.free ? "'known_public_place'" : "'known_ticketed_place'"}
where not exists (select 1 from sharm.places p where p.source_id = ${q(sid)} or lower(coalesce(p.name ->> 'en', p.name ->> 'default')) = lower(${q(w.en)}));`)
  }
  await new Promise((s) => setTimeout(s, 1100))
}
sql.push('commit;')
writeFileSync('E:/madmona-app/sharm/data/_landmarks.sql', sql.join('\n') + '\n')
console.log('inserts prepared:', sql.length - 2)
