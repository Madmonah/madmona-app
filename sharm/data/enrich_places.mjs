// إثراء أماكن شرم من مصادر مفتوحة ومن مواقع الأماكن نفسها:
//  1) Wikivoyage (وصف جاهز بكذا لغة — CC BY-SA)   2) Wikimedia Commons (صور قريبة من المكان — تراخيص حرة)
//  3) موقع المكان نفسه (العنوان والوصف وصورة المعاينة، زي معاينة أي لينك — مع رابط المصدر)
// المدخل: sharm/data/places_export.json   الناتج: ملفات _enrich_NN.sql + _wv_new.sql
import { readFileSync, writeFileSync, readdirSync, unlinkSync } from 'node:fs'

const DIR = 'E:/madmona-app/sharm/data'
const UA = { 'User-Agent': 'MadmonaSharm/0.1 (places enrichment)' }
const places = JSON.parse(readFileSync(`${DIR}/places_export.json`, 'utf8').replace(/^\uFEFF/, ''))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const getJson = async (u) => { try { const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(30000) }); return r.ok ? await r.json() : null } catch { return null } }
const norm = (s) => (s || '').toLowerCase().replace(/hotel|resort|restaurant|cafe|sharm el[- ]sheikh|sharm|the |&/g, ' ').replace(/[^a-z0-9\u0400-\u04FF\u0600-\u06FF]+/g, ' ').trim()
const dist = (a, b, c, d) => { const R = 6371000, x = ((d - b) * Math.PI / 180) * Math.cos(((a + c) / 2) * Math.PI / 180), y = (c - a) * Math.PI / 180; return Math.sqrt(x * x + y * y) * R }
const out = new Map() // id -> { description:{}, media:{} }
const slot = (id) => { if (!out.has(id)) out.set(id, { description: {}, media: {} }); return out.get(id) }

// ───── 1) Wikivoyage ─────
const WV_LANGS = ['en', 'ru', 'de', 'it', 'pl', 'uk', 'zh', 'ja']
const titles = { en: 'Sharm el-Sheikh' }
const ll = await getJson('https://en.wikivoyage.org/w/api.php?action=query&prop=langlinks&titles=Sharm%20el-Sheikh&lllimit=100&format=json&redirects=1')
for (const p of Object.values(ll?.query?.pages || {})) for (const l of p.langlinks || []) if (WV_LANGS.includes(l.lang)) titles[l.lang] = l['*']
const clean = (s) => (s || '').replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1').replace(/\[https?:\/\/\S+\s+([^\]]*)\]/g, '$1').replace(/\{\{[^{}]*\}\}/g, '').replace(/'{2,}/g, '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim()
function listings(wt) {
  const res = []
  const re = /\{\{\s*(see|do|buy|eat|drink|sleep|listing|vcard)\s*\|/gi
  let m
  while ((m = re.exec(wt))) {
    let depth = 2, i = re.lastIndex, sq = 0, start = i
    const parts = []
    for (; i < wt.length && depth > 0; i++) {
      const c = wt[i], n = wt[i + 1]
      if (c === '{' && n === '{') { depth += 2; i++ } else if (c === '}' && n === '}') { depth -= 2; if (depth === 0) { parts.push(wt.slice(start, i)); break } i++ }
      else if (c === '[') sq++; else if (c === ']') sq = Math.max(0, sq - 1)
      else if (c === '|' && depth === 2 && sq === 0) { parts.push(wt.slice(start, i)); start = i + 1 }
    }
    const o = { type: m[1].toLowerCase() }
    for (const p of parts) { const k = p.indexOf('='); if (k > 0) o[p.slice(0, k).trim().toLowerCase()] = p.slice(k + 1).trim() }
    if (o.type === 'vcard' || o.type === 'listing') o.type = (o.type_ || o.type2 || 'see')
    res.push(o)
  }
  return res
}
const WV_CAT = { see: 'sight', do: 'fun', buy: 'shop', eat: 'restaurant', drink: 'cafe', sleep: 'hotel' }
const wvNew = []
const wvStats = {}
for (const [lang, title] of Object.entries(titles)) {
  const d = await getJson(`https://${lang}.wikivoyage.org/w/api.php?action=parse&page=${encodeURIComponent(title)}&prop=wikitext&format=json&redirects=1`)
  const wt = d?.parse?.wikitext?.['*']
  if (!wt) { wvStats[lang] = 'no page'; continue }
  let matched = 0, total = 0
  for (const L of listings(wt)) {
    const text = clean(L.content || L.description || L.comment)
    const name = clean(L.name)
    if (!name || !text) continue
    total++
    const lat = parseFloat(L.lat), lng = parseFloat(L.long)
    let best = null
    for (const p of places) {
      const names = Object.values(p.name).map(norm)
      const sameName = names.some((n) => n && (n === norm(name) || (n.length > 5 && norm(name).includes(n)) || (norm(name).length > 5 && n.includes(norm(name)))))
      const near = !isNaN(lat) && dist(lat, lng, p.lat, p.lng) < 120
      if (sameName || (near && names.some((n) => n.split(' ')[0] && norm(name).includes(n.split(' ')[0])))) { best = p; break }
    }
    const src = `https://${lang}.wikivoyage.org/wiki/${encodeURIComponent(title.replace(/ /g, '_'))}`
    if (best) { matched++; const s = slot(best.id); s.description[lang] = text; s.media.sources = [...new Set([...(s.media.sources || []), src])] }
    else if (lang === 'en' && !isNaN(lat) && !isNaN(lng)) wvNew.push({ source_id: `wikivoyage:en:${norm(name).replace(/ /g, '-')}`, category_code: WV_CAT[L.type] || 'other', name: { en: name, default: name }, description: { en: text }, lat, lng, phone: L.phone || null, website: /^https?:/.test(L.url || '') ? L.url : null, hours: L.hours ? { text: clean(L.hours) } : null, extra: { price: clean(L.price) || null, source_url: src } })
  }
  wvStats[lang] = `${matched}/${total} matched`
  await sleep(500)
}

// ───── 2) Wikimedia Commons — صور قريبة ─────
const PHOTO_CATS = { sight: 250, beach: 250, fun: 120, diving: 120, hotel: 120, transport: 300 }
let withPhotos = 0
const targets = places.filter((p) => PHOTO_CATS[p.category_code])
for (let i = 0; i < targets.length; i += 6) {
  await Promise.all(targets.slice(i, i + 6).map(async (p) => {
    const d = await getJson(`https://commons.wikimedia.org/w/api.php?action=query&generator=geosearch&ggscoord=${p.lat}%7C${p.lng}&ggsradius=${PHOTO_CATS[p.category_code]}&ggsnamespace=6&ggslimit=6&prop=imageinfo&iiprop=url%7Cextmetadata&iiurlwidth=900&format=json`)
    const imgs = Object.values(d?.query?.pages || {}).map((pg) => { const ii = pg.imageinfo?.[0]; const md = ii?.extmetadata || {}; return ii?.thumburl && /\.(jpe?g|png|webp)$/i.test(pg.title) ? { url: ii.thumburl, page: ii.descriptionurl, license: md.LicenseShortName?.value || null, author: clean(md.Artist?.value || '').slice(0, 80) || null, source: 'wikimedia_commons' } : null }).filter(Boolean).slice(0, 4)
    if (imgs.length) { withPhotos++; slot(p.id).media.photos = imgs }
  }))
  await sleep(300)
}

// ───── 3) موقع المكان نفسه ─────
const meta = (html, re) => { const m = html.match(re); return m ? m[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").trim() : null }
let sitesOk = 0
const withSite = places.filter((p) => p.website && !/facebook|instagram/i.test(p.website))
for (let i = 0; i < withSite.length; i += 5) {
  await Promise.all(withSite.slice(i, i + 5).map(async (p) => {
    try {
      const url = /^https?:/.test(p.website) ? p.website : `https://${p.website}`
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MadmonaSharm/0.1; link preview)' }, signal: AbortSignal.timeout(20000), redirect: 'follow' })
      if (!r.ok) return
      const html = (await r.text()).slice(0, 300000)
      const desc = meta(html, /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']{20,600})["']/i) || meta(html, /<meta[^>]+name=["']description["'][^>]+content=["']([^"']{20,600})["']/i)
      let img = meta(html, /<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i)
      if (img && !/^https?:/.test(img)) img = new URL(img, r.url).href
      if (!desc && !img) return
      sitesOk++
      slot(p.id).media.website_preview = { url: r.url, description: desc, image: img, title: meta(html, /<title[^>]*>([^<]{2,150})<\/title>/i) }
    } catch {}
  }))
}

// ───── الناتج ─────
for (const f of readdirSync(DIR)) if (/^_enrich_\d+\.sql$/.test(f) || f === '_wv_new.sql') unlinkSync(`${DIR}/${f}`)
const rows = [...out.entries()].map(([id, v]) => ({ id, description: Object.keys(v.description).length ? v.description : null, media: Object.keys(v.media).length ? v.media : null }))
let n = 0
for (let i = 0; i < rows.length; i += 200) {
  writeFileSync(`${DIR}/_enrich_${String(++n).padStart(2, '0')}.sql`, `update sharm.places p set description = coalesce(p.description, '{}'::jsonb) || coalesce(x.description, '{}'::jsonb), media = coalesce(p.media, '{}'::jsonb) || coalesce(x.media, '{}'::jsonb)
from jsonb_to_recordset($enr$${JSON.stringify(rows.slice(i, i + 200))}$enr$::jsonb) as x(id uuid, description jsonb, media jsonb) where p.id = x.id;
`)
}
if (wvNew.length) writeFileSync(`${DIR}/_wv_new.sql`, `insert into sharm.places (city_id, category_code, name, description, lat, lng, phone, website, hours, extra, source, source_id)
select (select id from sharm.cities where slug = 'sharm-el-sheikh'), x.category_code, x.name, x.description, x.lat, x.lng, x.phone, x.website, x.hours, x.extra, 'wikivoyage', x.source_id
from jsonb_to_recordset($wv$${JSON.stringify(wvNew)}$wv$::jsonb) as x(source_id text, category_code text, name jsonb, description jsonb, lat double precision, lng double precision, phone text, website text, hours jsonb, extra jsonb)
on conflict (source_id) do nothing;
`)
console.log('wikivoyage pages:', JSON.stringify(titles))
console.log('wikivoyage listings:', JSON.stringify(wvStats), '| new places from wikivoyage:', wvNew.length)
console.log('commons: photo targets', targets.length, '| with photos', withPhotos)
console.log('websites tried', withSite.length, '| with preview', sitesOk)
console.log('places to update', rows.length, '| files', n)
