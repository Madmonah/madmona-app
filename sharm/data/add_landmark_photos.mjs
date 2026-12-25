// Real photos for the main landmarks, from Wikimedia Commons (free licences, author and licence kept for the credit
// line). A photo is taken only when its file title contains the landmark's own name, so a card never shows a
// picture of somewhere else. Places that already have photos are left alone.
import { writeFileSync } from 'node:fs'
const WANT = [
  { en: 'Al Sahaba Mosque', q: 'Al Sahaba Mosque Sharm El Sheikh', alt: ['Sahaba Mosque', 'Al-Sahaba mosque Sharm'], must: ['sahaba'] },
  { en: 'Old Market', q: 'Sharm El Sheikh Old Market', must: ['old market', 'old town', 'sharm el maya', 'souk'] },
  { en: 'Soho Square', q: 'Soho Square Sharm El Sheikh', alt: ['SOHO Square Sharm', 'Soho Square Egypt'], must: ['soho'] },
  { en: 'Naama Bay', q: 'Naama Bay Sharm El Sheikh', alt: ['Naama Bay', 'Naama Bay beach'], must: ['naama'] },
  { en: 'Naama Bay Promenade', q: 'Naama Bay promenade', must: ['naama'] },
  { en: 'Ras Mohammed National Park', q: 'Ras Muhammad National Park', alt: ['Ras Mohammed', 'Ras Muhammad Sinai'], must: ['ras m'] },
  { en: 'Cathedral of All Saints Who Live in Heaven', q: 'Heavenly Cathedral Sharm El Sheikh', must: ['cathedral', 'coptic'] },
  { en: 'Farsha Cafe', q: 'Farsha cafe Sharm El Sheikh', alt: ['Farsha Sharm'], must: ['farsha'] },
  { en: 'Hollywood Sharm El Sheikh', q: 'Hollywood Sharm El Sheikh', alt: ['Hollywood Sharm'], must: ['hollywood'] },
  { en: 'Sharm El Sheikh International Airport', q: 'Sharm El Sheikh International Airport', must: ['airport'] },
  { en: 'IL Mercato', q: 'Il Mercato Sharm El Sheikh', must: ['mercato'] },
  { en: 'Al-Mostafa Mosque', q: 'Al Mustafa Mosque Sharm El Sheikh', alt: ['Mustafa Mosque Sharm', 'Al-Mustafa Mosque'], must: ['mustafa', 'mostafa'] },
  { en: 'King Tut Museum', q: 'King Tut Museum Sharm El Sheikh', must: ['tut'] },
  { en: 'Genena City', q: 'Genena City Sharm El Sheikh', must: ['genena'] },
]
const strip = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim().slice(0, 80)
const q = (s) => "'" + String(s).replace(/'/g, "''") + "'"
const sql = ['begin;']
for (const w of WANT) {
  const pages = []; for (const qq of [w.q, ...(w.alt || [])]) { const url = 'https://commons.wikimedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=' + encodeURIComponent(qq) +
    '&prop=imageinfo&iiprop=url|mime|extmetadata&iiurlwidth=900'
  const r = await fetch(url, { headers: { 'User-Agent': 'MadmonaSharm/0.1 (madmona@madmonacairo.com)' } })
  pages.push(...Object.values((r.ok ? await r.json() : {})?.query?.pages || {}).sort((a, b) => a.index - b.index)); await new Promise((s) => setTimeout(s, 300)) }
  const photos = []
  const seen = new Set(); for (const p of pages) { if (seen.has(p.title)) continue; seen.add(p.title)
    const ii = p.imageinfo?.[0]
    const title = String(p.title || '').toLowerCase()
    const lic = ii?.extmetadata?.LicenseShortName?.value || ''
    if (!ii || ii.mime !== 'image/jpeg') continue
    if (!w.must.some((m) => title.includes(m))) continue
    // a name that exists in other cities too (old market, airport, cathedral...) must also say Sharm or Sinai
    const specific = w.must.some((m) => ['sahaba', 'soho', 'naama', 'ras m', 'farsha', 'genena'].includes(m))
    if (!specific && !/sharm|sinai/.test(title + ' ' + String(ii.extmetadata?.ImageDescription?.value || '').toLowerCase() + ' ' + String(ii.extmetadata?.Categories?.value || '').toLowerCase())) continue
    if (!/^(cc|public domain|pd)/i.test(lic)) continue
    photos.push({ url: ii.thumburl || ii.url, page: ii.descriptionurl, source: 'wikimedia_commons', author: strip(ii.extmetadata?.Artist?.value) || 'Wikimedia Commons', license: lic, title: p.title })
    if (photos.length === 3) break
  }
  console.log(w.en.padEnd(44), photos.length ? photos.map((p) => p.title.replace('File:', '').slice(0, 46)).join(' | ') : 'no matching photo')
  if (photos.length) sql.push(`update sharm.places set media = coalesce(media, '{}'::jsonb) || jsonb_build_object('photos', ${q(JSON.stringify(photos.map(({ title, ...p }) => p)))}::jsonb)
 where is_active and lower(coalesce(name ->> 'en', name ->> 'default')) = lower(${q(w.en)}) and not (coalesce(media, '{}'::jsonb) ? 'photos');`)
  await new Promise((s) => setTimeout(s, 400))
}
sql.push('commit;')
writeFileSync('E:/madmona-app/sharm/data/_landmark_photos.sql', sql.join('\n') + '\n')
console.log('places to update:', sql.length - 2)
