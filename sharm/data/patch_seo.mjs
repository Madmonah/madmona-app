// One-off SEO patch (kept for the record): a title and description for every public page, old-site addresses
// redirected to the new home, and the share image (public/og-sharm.png) drawn from an HTML template.
import { readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
const ROOT = 'E:/madmona-app/'
const META = {
  map: ['خريطة شرم الشيخ: فنادق، مزارات، مطاعم وصيدليات', 'خريطة تفاعلية لشرم الشيخ فيها أكتر من 800 مكان: فنادق ومنتجعات بأسعار استرشادية، مزارات مجانية، مطاعم، كافيهات، صيدليات، بنوك وشواطئ. دوّر على أي مكان واطلب توصيلة له. Interactive map of Sharm El Sheikh.'],
  stays: ['غرف ووحدات فندقية للإيجار في شرم الشيخ', 'غرف وشاليهات وشقق فندقية للإيجار في فنادق ومنتجعات شرم الشيخ، من صاحبها أو السمسار مباشرة وبسعر الليلة. الدفع عند الوصول. Hotel rooms and units for rent in Sharm El Sheikh.'],
  cars: ['إيجار عربيات في شرم الشيخ بالسعر اليومي', 'عربيات للإيجار في شرم الشيخ من مكاتب التأجير مباشرة: اقتصادية، سيدان، SUV وفان، بسواق أو من غير. الدفع عند الاستلام. Car rental in Sharm El Sheikh.'],
  trips: ['رحلات وسهرات شرم الشيخ: بحرية، سفاري وغطس', 'احجز رحلة بحرية، سفاري، غطس وسنوركلينج أو سهرة في شرم الشيخ من منظم الرحلة مباشرة وبسعر الفرد. الدفع يوم الرحلة. Trips, safari, diving and night shows in Sharm El Sheikh.'],
  food: ['مطاعم وكافيهات شرم الشيخ: حجز ترابيزات وعروض', 'احجز ترابيزة أو عرض وجبة في مطاعم وكافيهات شرم الشيخ بسعر الفرد، والدفع في المكان. Restaurants and cafes in Sharm El Sheikh.'],
  mart: ['سوبرماركت شرم الشيخ: توصيل للفندق', 'اطلب من سوبرماركت قريب في شرم الشيخ ويوصلك لحد الفندق أو الشاليه. الأسعار باينة قبل الطلب والدفع كاش عند الاستلام. Supermarket delivery in Sharm El Sheikh.'],
  pharmacy: ['صيدلية شرم الشيخ: توصيل أدوية للفندق', 'اطلب من صيدلية في شرم الشيخ ويوصلك لحد الفندق: أدوية بدون روشتة، عناية ووقاية من الشمس وإسعافات أولية. الدفع عند الاستلام. Pharmacy delivery in Sharm El Sheikh.'],
  join: ['سجّل نشاطك في مضمونة شرم الشيخ مجانًا', 'سواق، سوبرماركت، صيدلية، مطعم، منظم رحلات، صاحب غرفة فندقية، سمسار، مكتب تأجير عربيات أو شركة سياحة في شرم الشيخ؟ سجّل مجانًا في دقيقتين ومن غير موافقات، والزبون بيدفعلك كاش.'],
  share: ['شير واكسب: نص عمولة مضمونة على كل اللي ييجي من عندك', 'اعمل كود وQR خاص بيك وشيّره. أي حد يتضاف عن طريقك في مضمونة شرم الشيخ، ليك نص عمولة مضمونة عليه لمدة شهر.'],
  install: ['نزّل تطبيق مضمونة شرم الشيخ', 'ثبّت تطبيق مضمونة على موبايلك من المتصفح مباشرة: مشاوير، غرف فندقية، عربيات، رحلات وخريطة شرم الشيخ بتسع لغات.'],
}
let ok = true
for (const [p, [title, description]] of Object.entries(META)) {
  const f = ROOT + `src/app/${p}/page.tsx`
  let s = readFileSync(f, 'utf8')
  const re = /export const metadata = \{[^\n]*\}/
  if (!re.test(s)) { ok = false; console.log('metadata line missing in', p); continue }
  s = s.replace(re, () => `export const metadata = { title: ${JSON.stringify(title)}, description: ${JSON.stringify(description)}, alternates: { canonical: '/${p}' } }`)
  writeFileSync(f, s)
}

// old marketplace addresses still sit in Google and in old messages: send them to the new home instead of a 404
const cf = ROOT + 'next.config.mjs'
let c = readFileSync(cf, 'utf8').replace(/\r\n/g, '\n')
const a = c.indexOf('  async redirects() {'), b = c.indexOf('  async headers() {')
if (a < 0 || b < 0) { ok = false; console.log('next.config anchors missing') } else {
  c = c.slice(0, a) + `  async redirects() {
    // عناوين الماركتبليس القديم لسه في جوجل وفي رسايل قديمة: بتتحول للرئيسية الجديدة بدل 404
    const OLD = ['marketplace', 'categories', 'add-listing', 'auth', 'supplier', 'reserve', 'borsa', 'bourse', 'at', 'book', 's', 'l', 'listing', 'listings', 'dashboard', 'chat', 'work', 'business', 'blog', 'areas', 'developers', 'projects']
    const ONE = ['login', 'signup', 'start', 'coworking', 'list-your-asset', 'mahalak', 'about', 'contact', 'pricing', 'terms', 'privacy']
    return [
      ...OLD.flatMap((p) => [{ source: \`/\${p}\`, destination: '/', permanent: true }, { source: \`/\${p}/:path*\`, destination: '/', permanent: true }]),
      ...ONE.map((p) => ({ source: \`/\${p}\`, destination: '/', permanent: true })),
    ]
  },
` + c.slice(b)
  writeFileSync(cf, c)
}

// share image, 1200x630, brand colours and type only (no photo, so no photo credit is needed)
const require = createRequire(ROOT)
const { chromium } = require('playwright')
const logo = 'data:image/png;base64,' + readFileSync(ROOT + 'public/madmona-logo.png').toString('base64')
const html = `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Arabic:wght@500;700&display=swap" rel="stylesheet">
<style>*{margin:0;box-sizing:border-box}body{width:1200px;height:630px;background:#2B4521;color:#fff;font-family:'IBM Plex Sans Arabic',sans-serif;position:relative;overflow:hidden}
.c1{position:absolute;left:-140px;top:-160px;width:520px;height:520px;border-radius:50%;background:#FA8125;opacity:.9}
.c2{position:absolute;left:150px;bottom:-260px;width:520px;height:520px;border-radius:50%;background:#3C5E2E}
.w{position:absolute;inset:0;padding:64px 72px;display:flex;flex-direction:column;justify-content:space-between}
.top{display:flex;align-items:center;gap:22px}.top img{width:104px;height:104px;border-radius:26px;background:#fff}
.b{font-size:40px;font-weight:700}.s{display:inline-block;background:#FA8125;color:#16201A;font-size:24px;font-weight:700;border-radius:999px;padding:4px 20px;margin-top:6px}
h1{font-size:86px;font-weight:700;line-height:1.2;max-width:900px}
.l{font-size:34px;font-weight:500;color:#DCE6D6;line-height:1.5}.e{font-size:26px;color:#fff;opacity:.85;direction:ltr;text-align:right;margin-top:6px}</style></head>
<body><div class="c1"></div><div class="c2"></div><div class="w">
<div class="top"><img src="${logo}"><div><div class="b">مضمونة</div><div class="s">شرم الشيخ</div></div></div>
<div><h1>كل اللي تحتاجه في شرم من تطبيق واحد</h1>
<div class="l">مشاوير · غرف فندقية · إيجار عربيات · رحلات · سوبرماركت وصيدلية · خريطة المدينة</div>
<div class="e">Rides, hotel rooms, car rental, trips and a city map of Sharm El Sheikh · madmonacairo.com</div></div></div></body></html>`
const browser = await chromium.launch({ channel: 'chrome' })
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 })
await page.setContent(html, { waitUntil: 'networkidle' })
await page.evaluate(() => document.fonts.ready)
await page.screenshot({ path: ROOT + 'public/og-sharm.png' })
await browser.close()
console.log('all ok:', ok)
