// Pulls, from OpenStreetMap, the tags that say whether a place is free to enter and what a hotel offers
// (wifi, pool, beach, gym...). Writes sharm/data/_osm_facts.json. Nothing is guessed: a place gets a
// fact only when its OSM entry carries the tag.
import { writeFileSync } from 'node:fs'

const BBOX = '27.70,34.20,28.10,34.50'
const Q = `[out:json][timeout:120];
(
  nwr["name"]["fee"](${BBOX});
  nwr["name"]["tourism"~"hotel|resort|guest_house|hostel|apartment"](${BBOX});
);
out tags;`
let data = null
for (let round = 0; round < 4 && !data; round++) {
  for (const host of ['https://overpass-api.de', 'https://overpass.kumi.systems', 'https://overpass.private.coffee']) {
    try {
      const r = await fetch(`${host}/api/interpreter`, { method: 'POST', body: 'data=' + encodeURIComponent(Q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'MadmonaSharm/0.1' }, signal: AbortSignal.timeout(150000) })
      if (r.ok) { data = await r.json(); break }
    } catch {}
  }
  if (!data) await new Promise((r) => setTimeout(r, 25000))
}
if (!data) { console.log('overpass failed'); process.exit(1) }

const yes = (v) => v && !['no', 'none', '0'].includes(String(v).toLowerCase())
const out = []
const stats = { fee_no: 0, fee_yes: 0, hotels: 0, hotels_with_any_amenity: 0 }
const amenityCount = {}
for (const el of data.elements) {
  const t = el.tags || {}
  const row = { source_id: `osm:${el.type}/${el.id}` }
  if (t.fee === 'no') { row.free = true; stats.fee_no++ }
  else if (t.fee && t.fee !== 'no') { row.free = false; stats.fee_yes++ }
  if (/hotel|resort|guest_house|hostel|apartment/.test(t.tourism || '')) {
    stats.hotels++
    const am = []
    const net = t.internet_access
    if (yes(net) && net !== 'no') am.push({ code: 'wifi', free: t['internet_access:fee'] === 'no' ? true : t['internet_access:fee'] && t['internet_access:fee'] !== 'no' ? false : null })
    if (yes(t.swimming_pool)) am.push({ code: 'pool', free: null })
    if (yes(t.beach) || yes(t['beach_resort'])) am.push({ code: 'private_beach', free: null })
    if (yes(t.fitness_centre) || yes(t.gym)) am.push({ code: 'gym', free: null })
    if (yes(t.spa) || yes(t.sauna)) am.push({ code: 'spa', free: null })
    if (yes(t.parking)) am.push({ code: 'parking', free: t['parking:fee'] === 'no' ? true : null })
    if (yes(t.bar)) am.push({ code: 'bar', free: null })
    if (yes(t.restaurant)) am.push({ code: 'restaurant', free: null })
    if (am.length) { row.amenities = am; stats.hotels_with_any_amenity++; am.forEach((a) => { amenityCount[a.code] = (amenityCount[a.code] || 0) + 1 }) }
  }
  if (row.free !== undefined || row.amenities) out.push(row)
}
writeFileSync('E:/madmona-app/sharm/data/_osm_facts.json', JSON.stringify(out))
console.log(JSON.stringify(stats), JSON.stringify(amenityCount), '| rows with a fact:', out.length)
