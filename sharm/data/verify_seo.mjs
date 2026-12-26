// Live check of the SEO work: robots, sitemap, home tags, a place page, the share image and old-site redirects.
const S = 'https://www.madmonacairo.com'
let pass = 0, fail = 0
const ok = (name, cond, extra = '') => { cond ? pass++ : fail++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' -> ' + extra : '')) }
const get = (u, o = {}) => fetch(u, { redirect: 'manual', ...o })

const robots = await (await get(S + '/robots.txt')).text()
ok('robots lists the sitemap', /Sitemap: https:\/\/www\.madmonacairo\.com\/sitemap\.xml/.test(robots))
ok('robots closes dashboards and api', ['/admin', '/store', '/driver', '/host', '/api/'].every((p) => robots.includes('Disallow: ' + p)))

const sm = await get(S + '/sitemap.xml')
const xml = await sm.text()
const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1])
const places = urls.filter((u) => u.includes('/place/'))
ok('sitemap answers 200', sm.status === 200, 'status ' + sm.status)
ok('sitemap has the main pages', ['/', '/map', '/stays', '/cars', '/trips', '/food', '/mart', '/pharmacy', '/join'].every((p) => urls.includes(S + p)))
ok('sitemap has place pages', places.length > 500, places.length + ' places, ' + urls.length + ' addresses in all')
ok('no dashboard in the sitemap', !urls.some((u) => /\/(admin|store|driver|host)(\/|$)/.test(u)))

const home = await (await get(S + '/')).text()
ok('home title is the Sharm one', /<title>[^<]*شرم الشيخ[^<]*<\/title>/.test(home))
ok('home has description, canonical, og image', /name="description"/.test(home) && /rel="canonical" href="https:\/\/www\.madmonacairo\.com"/.test(home.replace(/com\/"/g, 'com"')) && /og-madmona-2\.png/.test(home))
ok('the name is written Madmona in the title, site name and app name', /<title>Madmona /.test(home) && /property="og:site_name" content="Madmona"/.test(home) && /name="application-name" content="Madmona"/.test(home))
const mf = await (await get(S + '/manifest.webmanifest')).json()
ok('the installed app is called Madmona', mf.short_name === 'Madmona' && mf.name.startsWith('Madmona'), mf.name)
ok('home has structured data', /application\/ld\+json/.test(home) && /SearchAction/.test(home))

const img = await get(S + '/og-madmona-2.png')
ok('share image is served', img.status === 200 && /image\/png/.test(img.headers.get('content-type') || ''), 'status ' + img.status)

// three place pages: first, middle, last
for (const u of [places[0], places[Math.floor(places.length / 2)], places[places.length - 1]]) {
  const r = await get(u); const h = await r.text()
  const title = (h.match(/<title>([^<]*)<\/title>/) || [])[1] || ''
  ok('place page ' + u.slice(-8), r.status === 200 && /<h1/.test(h) && h.includes(`rel="canonical" href="${u}"`) && /"@type":"/.test(h) && /GeoCoordinates/.test(h), title.slice(0, 70))
}
const bad = await get(S + '/place/00000000-0000-0000-0000-000000000000')
ok('unknown place answers 404', bad.status === 404, 'status ' + bad.status)

for (const p of ['/map', '/stays', '/pharmacy']) {
  const h = await (await get(S + p)).text()
  ok('own description and canonical on ' + p, /name="description"/.test(h) && h.includes(`rel="canonical" href="${S}${p}"`))
}
for (const p of ['/admin', '/host']) {
  const h = await (await get(S + p)).text()
  ok(p + ' stays out of search', /name="robots" content="[^"]*noindex/.test(h))
}
for (const p of ['/marketplace/some-old-listing', '/categories/cars', '/signup', '/mahalak', '/supplier/register']) {
  const r = await get(S + p)
  const to = r.headers.get('location') || ''
  ok('old address ' + p + ' goes home', (r.status === 308 || r.status === 301) && /^(\/|https:\/\/www\.madmonacairo\.com\/?)$/.test(to), r.status + ' ' + to)
}
console.log(`\n${pass} passed, ${fail} failed`)
