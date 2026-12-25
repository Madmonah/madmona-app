// Real "from" prices per night for Sharm hotels, read from hotel-only listing pages (Hotels.com and Kayak; copies dated
// Oct 2026, plus Hotels.com cards for nights in Jan 2027 given in GBP and converted at 1.28). They replace the star-based
// estimate where a hotel on our map matches by name; the rest keep the estimate. Prices move with the date, so the note
// on each says where it came from. Usage: node hotel_prices.mjs hotels.json  -> writes _hotel_prices.sql and prints the matches.
import { readFileSync, writeFileSync } from 'node:fs'
const RAW = `Stella Di Mare Beach Hotel & Spa|187
Four Seasons Resort Sharm El Sheikh|532
Movenpick Resort Sharm El Sheikh Naama Bay|185
SUNRISE Arabian Beach Resort|256
Naama Bay Promenade Beach Resort|90
Novotel Sharm El Sheikh|181
Sharm Resort|106
Swissotel Sharm El Sheikh|297
Rixos Radamis Sharm El Sheikh|352
DoubleTree by Hilton Sharm El Sheikh Sharm Bay|144
Reef Oasis Blue Bay Resort|243
Continental Plaza Beach Resort|116
Jaz Fanara Resort|215
Jaz Sharm Dreams|143
Naama Bay Hotel & Resort|149
Xperience Sea Breeze Resort|193
V Hotel Sharm El Sheikh|181
Renaissance Sharm El Sheikh Golden View Beach Resort|154
Amphoras Beach|201
Park Regency Sharm El Sheikh Resort|392
Sanafir Hotel|55
Jaz Fayrouz|167
Falcon Naama Star Hotel|35
The Grand Hotel Sharm El Sheikh|139
Sharm Reef Hotel|93
Falcon Hills Hotel|46
Sharm Hills Resort|96
Naama Bay Suites & Spa|219
Delta Sharm Resort|40
Sun Resort & Aqua Park|88
Royal Savoy Sharm El Sheikh|300
Jaz Neo Naama Bay|103
Xperience Kiroseiz Parkland Resort|147
Charmillion Club Aqua Park|152
Grand Oasis Resort|172
Ghazala Gardens|96
Naama Blue Hotel|54
Oriental Rivoli Hotel & Spa|88
Siva Sharm Resort & Spa|83
Invidia Coral Beach Tiran|170
Eden Rock Hotel|44
Safir Sharm Waterfalls Resort|137
Tivoli Hotel Aqua Park|67
Parrotel Aquapark Resort|110
Savoy Sharm El Sheikh|215
Faraana Reef|117
Viking Club Hotel|32
Regency Star Hotel|30
Domina Coral Bay Resort|210
Pickalbatros Royal Grand Sharm|245
Rixos Sharm El Sheikh Adults Only|378
Xperience St. George Homestay|126
Jaz Sharks Bay|139
Steigenberger Alcazar|372
Amar Sina Village|21
Kahramana Hotel|24
Sharm Inn Amarein|28
El Hayat Sharm Hotel|38
Rixos Premium Seagate|416
Sheraton Sharm Hotel Resort Villas & Spa|159
Pickalbatros Aqua Park Sharm El Sheikh|270
Sierra Sharm El Sheikh|155
Pickalbatros Golf Luxury Suites|240
Sharming Inn Hotel|41
Coral Hills Resort Sharm El-Sheikh|48
Desert View Sharm Hotel|33
Turquoise Beach Hotel|76
Dive Inn Resort|109
Aurora Oriental Resort|152
Sharm Grand Plaza Resort|155
Amphoras Aqua|110
Jaz Belvedere|164
Fun & Sun Naama Waves|114
Xperience Golden Sandy Beach|58
SUNRISE Montemare Resort|193
Camel Dive Club & Boutique Hotel|127
Xperience Hill-Top Beach Resort|61
Reef Oasis Beach Aqua Park Resort|230
Amphoras Blu|151
Dreams Beach Sharm el Sheikh|133
SENTIDO Reef Oasis Aqua Park Resort|241
Xperience Kiroseiz Premier|159
Baron Palms|256
Meraki Sharm El Sheikh Resort|305
White Hills Resort|444`
const STOP = new Set('hotel resort sharm el sheikh sheik spa and the by all inclusive adults adult only friendly ultra collection egypt private residential families couples diving casino villas years plus accor style boutique select grand'.split(' '))
const toks = (s) => new Set(String(s || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/aquapark/g, 'aqua park').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w)))
const hotels = JSON.parse(readFileSync(process.argv[2], 'utf8').replace(/^\uFEFF/, ''))
const src = RAW.split('\n').map((l) => { const [n, p] = l.split('|'); return { n, p: Number(p), t: toks(n) } })
const used = new Map()
for (const s of src) {
  let best = null, score = 0
  for (const h of hotels) {
    const t = toks(h.en); if (!t.size || !s.t.size) continue
    const inter = [...s.t].filter((w) => t.has(w)).length
    if (inter !== Math.min(s.t.size, t.size)) continue           // the shorter name must be fully inside the longer one
    const j = inter / (s.t.size + t.size - inter)
    if (j > score) { score = j; best = h }
  }
  if (best && score >= 0.5 && (!used.has(best.id) || used.get(best.id).score < score)) used.set(best.id, { ...s, score, h: best })
}
const NOTE = JSON.stringify({ ar: 'أقل سعر لليلة ظهر على Hotels.com أو Kayak (أكتوبر 2026 إلى يناير 2027). بيتغير حسب التاريخ ونظام الإقامة.', en: 'Lowest nightly price seen on Hotels.com or Kayak (Oct 2026 to Jan 2027). It changes with dates and board.', ru: 'Минимальная цена за ночь на Hotels.com или Kayak (окт. 2026 – янв. 2027). Зависит от дат и питания.', uk: 'Найнижча ціна за ніч на Hotels.com або Kayak (жовт. 2026 – січ. 2027). Залежить від дат і харчування.', it: 'Prezzo minimo a notte visto su Hotels.com o Kayak (ott 2026 – gen 2027). Varia con date e trattamento.', de: 'Niedrigster Preis pro Nacht auf Hotels.com oder Kayak (Okt. 2026 – Jan. 2027). Ändert sich je nach Datum und Verpflegung.', pl: 'Najniższa cena za noc z Hotels.com lub Kayak (paź 2026 – sty 2027). Zależy od terminu i wyżywienia.', zh: 'Hotels.com 或 Kayak 上看到的每晚最低价（2026年10月至2027年1月），随日期和餐食而变。', ja: 'Hotels.com または Kayak で確認した1泊の最安値（2026年10月〜2027年1月）。日程と食事条件で変わります。' })
const sql = ['begin;']
for (const [id, m] of used) {
  console.log(String(m.p).padStart(4), '|', m.n.padEnd(46), '->', m.h.en, m.score < 1 ? `(${m.score.toFixed(2)})` : '')
  sql.push(`update sharm.places set price_from = ${m.p}, price_currency = 'USD', price_note = '${NOTE.replace(/'/g, "''")}'::jsonb, extra = coalesce(extra, '{}'::jsonb) || '{"price_source":"hotels.com/kayak"}'::jsonb where id = '${id}';`)
}
sql.push('commit;')
writeFileSync('E:/madmona-app/sharm/data/_hotel_prices.sql', sql.join('\n') + '\n')
console.log(`\nsource hotels: ${src.length} | matched on our map: ${used.size} of ${hotels.length} hotels`)
