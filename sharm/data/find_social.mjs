// يدوّر على صفحات السوشيال للأماكن من مصدرين: وسوم OpenStreetMap، وروابط جوه مواقع الأماكن نفسها.
// بيخزّن اللينك بس (فيسبوك / إنستجرام / تريب أدفايزر / واتساب / تيك توك / يوتيوب). الناتج: _social.sql
import { readFileSync, writeFileSync } from 'node:fs'

const DIR = 'E:/madmona-app/sharm/data'
const places = JSON.parse(readFileSync(`${DIR}/places_export.json`, 'utf8').replace(/^\uFEFF/, ''))
const bySource = new Map(places.map((p) => [p.source_id, p]))
const social = new Map()
const add = (id, k, v) => { if (!v) return; if (!social.has(id)) social.set(id, {}); social.get(id)[k] ??= v }
const fix = (k, v) => (/^https?:/.test(v) ? v : k === 'facebook' ? `https://www.facebook.com/${v.replace(/^@/, '')}` : k === 'instagram' ? `https://www.instagram.com/${v.replace(/^@/, '')}` : v)

// 1) OpenStreetMap
const BBOX = '27.70,34.20,28.10,34.50'
const Q = `[out:json][timeout:90];(nwr["name"]["contact:facebook"](${BBOX});nwr["name"]["facebook"](${BBOX});nwr["name"]["contact:instagram"](${BBOX});nwr["name"]["instagram"](${BBOX});nwr["name"]["contact:tripadvisor"](${BBOX});nwr["name"]["contact:whatsapp"](${BBOX});nwr["name"]["contact:youtube"](${BBOX});nwr["name"]["contact:tiktok"](${BBOX}););out tags;`
let osm = null
for (let round = 0; round < 3 && !osm; round++) {
  for (const host of ['https://overpass-api.de', 'https://overpass.kumi.systems', 'https://overpass.private.coffee']) {
    try {
      const r = await fetch(`${host}/api/interpreter`, { method: 'POST', body: 'data=' + encodeURIComponent(Q), headers: { 'Content-Type': 'application/x-www-form-urlencoded', 'User-Agent': 'MadmonaSharm/0.1' }, signal: AbortSignal.timeout(120000) })
      if (r.ok) { osm = await r.json(); break }
    } catch {}
  }
  if (!osm) await new Promise((r) => setTimeout(r, 30000))
}
let osmHits = 0
for (const el of osm?.elements || []) {
  const p = bySource.get(`osm:${el.type}/${el.id}`)
  if (!p) continue
  osmHits++
  const t = el.tags
  for (const k of ['facebook', 'instagram', 'tripadvisor', 'whatsapp', 'youtube', 'tiktok']) add(p.id, k, (t[`contact:${k}`] || t[k]) && fix(k, t[`contact:${k}`] || t[k]))
}

// 2) مواقع الأماكن
const RX = {
  facebook: /https?:\/\/(?:www\.|m\.)?facebook\.com\/(?!sharer|share|tr\b|plugins|dialog)[A-Za-z0-9_.\-\/]{3,80}/i,
  instagram: /https?:\/\/(?:www\.)?instagram\.com\/(?!p\/|explore)[A-Za-z0-9_.]{2,40}/i,
  tripadvisor: /https?:\/\/(?:www\.)?tripadvisor\.[a-z.]{2,6}\/[A-Za-z_]+-g\d+-d\d+[^"'\s<]*/i,
  whatsapp: /https?:\/\/(?:wa\.me|api\.whatsapp\.com\/send)[^"'\s<]{3,60}/i,
  youtube: /https?:\/\/(?:www\.)?youtube\.com\/(?:channel\/|c\/|user\/|@)[A-Za-z0-9_\-@.]{2,60}/i,
  tiktok: /https?:\/\/(?:www\.)?tiktok\.com\/@[A-Za-z0-9_.]{2,40}/i,
}
let siteHits = 0
const sites = places.filter((p) => p.website)
for (let i = 0; i < sites.length; i += 5) {
  await Promise.all(sites.slice(i, i + 5).map(async (p) => {
    for (const [k, rx] of Object.entries(RX)) if (rx.test(p.website)) { add(p.id, k, p.website.match(rx)[0]); return }
    try {
      const url = /^https?:/.test(p.website) ? p.website : `https://${p.website}`
      const r = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; MadmonaSharm/0.1; link preview)' }, signal: AbortSignal.timeout(20000) })
      if (!r.ok) return
      const html = (await r.text()).slice(0, 600000)
      let any = false
      for (const [k, rx] of Object.entries(RX)) { const m = html.match(rx); if (m) { add(p.id, k, m[0].replace(/\/$/, '')); any = true } }
      if (any) siteHits++
    } catch {}
  }))
}

const rows = [...social.entries()].map(([id, s]) => ({ id, social: s }))
if (rows.length) writeFileSync(`${DIR}/_social.sql`, `update sharm.places p set media = coalesce(p.media, '{}'::jsonb) || jsonb_build_object('social', x.social)
from jsonb_to_recordset($soc$${JSON.stringify(rows)}$soc$::jsonb) as x(id uuid, social jsonb) where p.id = x.id;
`)
const counts = {}
for (const r of rows) for (const k of Object.keys(r.social)) counts[k] = (counts[k] || 0) + 1
console.log('osm reachable:', !!osm, '| osm places with social tags:', osmHits, '| websites with social links:', siteHits, 'of', sites.length)
console.log('places with at least one social link:', rows.length, JSON.stringify(counts))
