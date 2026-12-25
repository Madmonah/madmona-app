// يجمع صور استرشادية للأصناف من قواعد مفتوحة الترخيص (Open Food Facts / Open Beauty Facts / Open Products Facts).
// الصور هناك بترخيص CC BY-SA، فلازم يتكتب المصدر جنبها. الناتج: sharm/data/off_pool.json
// التشغيل: node sharm/data/fetch_open_images.mjs   (بيكمّل من حيث وقف)
import { existsSync, readFileSync, writeFileSync, appendFileSync } from 'node:fs'

const BRANDS = ["Nestle Pure Life","Aquafina","Dasani","Baraka","Siwa","Hayat","Safi","Evian","Perrier","San Pellegrino","Coca-Cola","Pepsi","Sprite","7UP","Fanta","Mirinda","Schweppes","V Cola","Fayrouz","Birell","Juhayna","Beyti","Lamar","Best","Red Bull","Power Horse","Sting","Monster","Lipton","Gatorade","El Arosa","Ahmad Tea","Isis","Nescafe","Bonjorno","Abu Auf","Shaheen","Coffee-Mate","Cadbury","El Doha","Canderel","Almarai","Danone","Activia","Nido","Domty","Obour Land","President","La Vache Qui Rit","Kiri","Panda","Teama","Philadelphia","Katilo","Lurpak","Ganna","Puck","Rich Bake","Molto","Todo","HoHos","Twinkies","Bake Rolz","Shamedan","Kellogg's","Nestle","Temmy's","Quaker","Imtenan","Vitrac","Hero","El Rashidi El Mizan","El Bawadi","Nutella","Americana","California Garden","Sunshine","Dolphin","Harvest","Heinz","Freshly","Halwani","Faragello","Regina","El Maleka","Indomie","Crystal","Afia","Wadi Food","Cook's","Maggi","Knorr","Tabasco","Kikkoman","Koki","Atyab","Farm Frites","Givrex","Basma","Chipsy","Doritos","Cheetos","Tiger","Pringles","Oreo","Bisco Misr","Ulker","Lotus","TUC","Galaxy","KitKat","Snickers","Mars","Twix","Bounty","Kinder","Corona","Ferrero Rocher","Clorets","Trident","Mentos","Haribo","Pampers","Molfix","Johnson's","Bebelac","Aptamil","Cerelac","Hero Baby","Sudocrem","Farlin","Pantene","Head & Shoulders","Sunsilk","Clear","Dove","Lux","Dettol","Signal","Colgate","Sensodyne","Closeup","Oral-B","Listerine","Rexona","Nivea","Axe","Gillette","Always","o.b.","Fine","Zeina","Vaseline","Garnier","Nivea Sun","Garnier Ambre Solaire","Eva","Hawaiian Tropic","Labello","Off!","Ariel","Persil","Tide","OXI","Downy","Comfort","Fairy","Pril","Clorox","General","Harpic","Raid","Glade","BIC","Duracell","Energizer","Hansaplast","Betadine","La Roche-Posay","Bioderma","CeraVe","Cetaphil","ReNu","Durex"]

const DIR = 'E:/madmona-app/sharm/data'
const OUT = `${DIR}/off_pool.json`
const LOG = `${DIR}/off_fetch.log`
const SOURCES = [
  ['openfoodfacts', 'https://world.openfoodfacts.org', true],
  ['openfoodfacts', 'https://world.openfoodfacts.org', false],
  ['openbeautyfacts', 'https://world.openbeautyfacts.org', false],
  ['openproductsfacts', 'https://world.openproductsfacts.org', false],
]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const tag = (b) => b.toLowerCase().replace(/'/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')
const pool = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {}

async function query(base, brand, egyptOnly) {
  const p = new URLSearchParams({
    brands_tags: tag(brand),
    fields: 'code,product_name,product_name_ar,product_name_en,quantity,image_front_url',
    page_size: '50',
    sort_by: 'unique_scans_n',
  })
  if (egyptOnly) p.set('countries_tags_en', 'egypt')
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(`${base}/api/v2/search?${p}`, {
        headers: { 'User-Agent': 'MadmonaSharmCatalog/0.1 (catalog seeding)' },
        signal: AbortSignal.timeout(45000),
      })
      if (res.ok) return ((await res.json()).products || []).filter((x) => x.image_front_url)
    } catch {}
    await sleep(10000)
  }
  return null
}

for (const brand of BRANDS) {
  if (pool[brand]) continue
  let found = null
  let failed = false
  for (const [name, base, egyptOnly] of SOURCES) {
    const r = await query(base, brand, egyptOnly)
    await sleep(7000)
    if (r === null) { failed = true; continue }
    if (r.length) { found = { source: name, license: 'CC BY-SA', products: r }; break }
  }
  if (!found && failed) { appendFileSync(LOG, `${new Date().toISOString()} retry-later ${brand}\n`); continue }
  pool[brand] = found || { source: null, products: [] }
  writeFileSync(OUT, JSON.stringify(pool))
  appendFileSync(LOG, `${new Date().toISOString()} ${brand}: ${pool[brand].products.length} (${pool[brand].source})\n`)
}
appendFileSync(LOG, `${new Date().toISOString()} DONE ${Object.keys(pool).length}/${BRANDS.length}\n`)
