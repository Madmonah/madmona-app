// Turns sharm/data/_osm_facts.json (from fetch_osm_facts.mjs) into SQL: free/paid entry and hotel
// amenities, each marked source = 'osm'. Admin edits (source 'admin') are never overwritten.
import { readFileSync, writeFileSync } from 'node:fs'
const rows = JSON.parse(readFileSync('E:/madmona-app/sharm/data/_osm_facts.json', 'utf8'))
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'"
const out = ['begin;']
for (const r of rows) {
  if (r.free !== undefined) out.push(`update sharm.places set is_free = ${r.free}, free_source = 'osm' where source_id = ${q(r.source_id)} and coalesce(free_source, 'osm') <> 'admin';`)
  for (const a of r.amenities || []) {
    out.push(`insert into sharm.place_amenities (place_id, amenity_code, is_free, source) select id, ${q(a.code)}, ${a.free === null ? 'null' : a.free}, 'osm' from sharm.places where source_id = ${q(r.source_id)} on conflict (place_id, amenity_code) do nothing;`)
  }
}
out.push('commit;')
writeFileSync('E:/madmona-app/sharm/data/_osm_facts.sql', out.join('\n') + '\n')
console.log('statements:', out.length - 2)
