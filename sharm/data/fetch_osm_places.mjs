// يسحب كل أماكن شرم الشيخ المسماة من OpenStreetMap (ترخيص ODbL — لازم يتكتب «© OpenStreetMap contributors» على الخريطة)
// ويطلّع ملفات SQL جاهزة للتحميل في sharm.places. التشغيل: node sharm/data/fetch_osm_places.mjs
import { writeFileSync, readdirSync, unlinkSync } from 'node:fs'

const DIR = 'E:/madmona-app/sharm/data'
const BBOX = '27.70,34.20,28.10,34.50' // من رأس محمد لنبق
const Q = `[out:json][timeout:120];
(
  nwr["name"]["amenity"](${BBOX});
  nwr["name"]["shop"](${BBOX});
  nwr["name"]["tourism"](${BBOX});
  nwr["name"]["leisure"](${BBOX});
  nwr["name"]["historic"](${BBOX});
  nwr["name"]["natural"="beach"](${BBOX});
  nwr["name"]["aeroway"~"aerodrome|terminal"](${BBOX});
  nwr["name"]["office"="telecommunication"](${BBOX});
);
out center tags;`

const CATS = {
  sight: ['مزارات ومعالم', 'Sights'], hotel: ['فنادق ومنتجعات', 'Hotels & resorts'], restaurant: ['مطاعم', 'Restaurants'],
  cafe: ['كافيهات', 'Cafes & bars'], supermarket: ['سوبرماركت', 'Supermarkets'], shop: ['محلات', 'Shops'],
  pharmacy: ['صيدليات', 'Pharmacies'], fun: ['ترفيه', 'Fun & leisure'], beach: ['شواطئ', 'Beaches'],
  diving: ['غطس', 'Diving'], exchange: ['بنوك وصرافة', 'Banks & exchange'], telecom: ['شركات المحمول', 'Mobile operators'],
  hospital: ['مستشفيات وعيادات', 'Hospitals & clinics'], police: ['شرطة', 'Police'], fuel: ['بنزينات', 'Fuel'],
  transport: ['مطار ومواصلات', 'Airport & transport'], other: ['أماكن تانية', 'Other places'],
}
const has = (v, list) => list.includes(v)
function categorize(t) {
  if (t.amenity === 'pharmacy') return 'pharmacy'
  if (has(t.amenity, ['hospital', 'clinic', 'doctors', 'dentist'])) return 'hospital'
  if (t.amenity === 'police') return 'police'
  if (t.amenity === 'fuel') return 'fuel'
  if (has(t.amenity, ['bank', 'atm', 'bureau_de_change'])) return 'exchange'
  if (t.shop === 'mobile_phone' || t.office === 'telecommunication') return 'telecom'
  if (t.aeroway || has(t.amenity, ['bus_station', 'taxi', 'ferry_terminal'])) return 'transport'
  if (t.amenity === 'dive_centre' || t.sport === 'scuba_diving' || t.shop === 'scuba_diving') return 'diving'
  if (has(t.amenity, ['restaurant', 'fast_food', 'food_court'])) return 'restaurant'
  if (has(t.amenity, ['cafe', 'bar', 'pub', 'ice_cream'])) return 'cafe'
  if (has(t.shop, ['supermarket', 'convenience'])) return 'supermarket'
  if (t.natural === 'beach' || t.leisure === 'beach_resort') return 'beach'
  if (has(t.tourism, ['hotel', 'resort', 'guest_house', 'hostel', 'apartment', 'motel', 'chalet'])) return 'hotel'
  if (has(t.tourism, ['attraction', 'viewpoint', 'museum', 'artwork', 'theme_park', 'zoo', 'aquarium', 'gallery']) || t.historic || t.amenity === 'place_of_worship') return 'sight'
  if (has(t.amenity, ['nightclub', 'cinema', 'casino', 'theatre']) || t.leisure) return 'fun'
  if (t.shop) return 'shop'
  return 'other'
}

let data = null
for (const host of ['https://overpass-api.de', 'https://overpass.kumi.systems', 'https://overpass.private.coffee']) {
  try {
    const res = await fetch(`${host}/api/interpreter`, { method: 'POST', body: 'data=' + encodeURIComponent(Q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'MadmonaSharm/0.1' }, signal: AbortSignal.timeout(150000) })
    if (res.ok) { data = await res.json(); break }
    console.log(host, 'status', res.status)
  } catch (e) { console.log(host, 'failed', String(e).slice(0, 80)) }
}
if (!data) { console.log('overpass failed'); process.exit(1) }

const seen = new Set()
const rows = []
for (const el of data.elements) {
  const t = el.tags || {}
  const lat = el.lat ?? el.center?.lat, lng = el.lon ?? el.center?.lon
  if (!t.name || lat == null) continue
  const id = `osm:${el.type}/${el.id}`
  if (seen.has(id)) continue
  seen.add(id)
  const name = {}
  for (const l of ['ar', 'en', 'ru', 'uk', 'it', 'de', 'pl', 'zh', 'ja']) if (t[`name:${l}`]) name[l] = t[`name:${l}`]
  name[/[\u0600-\u06FF]/.test(t.name) ? 'ar' : 'en'] ??= t.name
  name.default = t.name
  const desc = {}
  for (const l of ['ar', 'en', 'ru']) if (t[`description:${l}`]) desc[l] = t[`description:${l}`]
  if (t.description) desc.default = t.description
  const address = {}
  for (const k of ['street', 'housenumber', 'suburb', 'city']) if (t[`addr:${k}`]) address[k] = t[`addr:${k}`]
  rows.push({
    source_id: id, category_code: categorize(t), name, description: Object.keys(desc).length ? desc : null,
    lat, lng, address: Object.keys(address).length ? address : null,
    phone: t.phone || t['contact:phone'] || null, website: t.website || t['contact:website'] || null,
    hours: t.opening_hours ? { osm: t.opening_hours } : null,
    extra: { kind: t.amenity || t.shop || t.tourism || t.leisure || t.historic || null, cuisine: t.cuisine || null, stars: t.stars || null, wikidata: t.wikidata || null, wikipedia: t.wikipedia || null, image: t.image || null, wikimedia_commons: t.wikimedia_commons || null },
  })
}

for (const f of readdirSync(DIR)) if (/^_places_\d+\.sql$/.test(f)) unlinkSync(`${DIR}/${f}`)
const head = `alter table sharm.places add column if not exists source text, add column if not exists source_id text, add column if not exists website text, add column if not exists extra jsonb, add column if not exists media jsonb;
create unique index if not exists places_source_id_key on sharm.places (source_id);
insert into sharm.place_categories (code, name, sort) select x.code, x.name, x.sort from jsonb_to_recordset($cats$${JSON.stringify(Object.entries(CATS).map(([code, [ar, en]], i) => ({ code, name: { ar, en }, sort: i + 1 })))}$cats$::jsonb) as x(code text, name jsonb, sort int) on conflict (code) do nothing;
`
const SIZE = 250
let n = 0
for (let i = 0; i < rows.length; i += SIZE) {
  const chunk = rows.slice(i, i + SIZE)
  const sql = (i === 0 ? head : '') + `insert into sharm.places (city_id, category_code, name, description, lat, lng, address, phone, website, hours, extra, source, source_id)
select (select id from sharm.cities where slug = 'sharm-el-sheikh'), x.category_code, x.name, x.description, x.lat, x.lng, x.address, x.phone, x.website, x.hours, x.extra, 'openstreetmap', x.source_id
from jsonb_to_recordset($osm$${JSON.stringify(chunk)}$osm$::jsonb) as x(source_id text, category_code text, name jsonb, description jsonb, lat double precision, lng double precision, address jsonb, phone text, website text, hours jsonb, extra jsonb)
on conflict (source_id) do nothing;
`
  writeFileSync(`${DIR}/_places_${String(++n).padStart(2, '0')}.sql`, sql)
}
const counts = {}
for (const r of rows) counts[r.category_code] = (counts[r.category_code] || 0) + 1
console.log('places:', rows.length, '| files:', n)
console.log(JSON.stringify(counts))
