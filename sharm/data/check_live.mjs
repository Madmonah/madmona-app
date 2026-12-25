// Checks the live site after a deploy: exchange rates API, the rates card on the home page, and that the pages
// that show money load the currency code.
const BASE = 'https://madmonacairo.com'
const bad = (s) => /[\u2500-\u257F]/.test(s)

async function bundle(path) {
  const res = await fetch(BASE + path, { cache: 'no-store' })
  const html = await res.text()
  // Vercel adds ?dpl=... after .js, and chunk names also appear inside the inline flight data
  const srcs = [...new Set([...html.matchAll(/\/_next\/static\/chunks\/[A-Za-z0-9_\-./%[\]()]+\.js(?:\?[A-Za-z0-9_=&-]+)?/g)].map((m) => m[0]))]
  let js = ''
  for (const s of srcs) js += await (await fetch(BASE + s)).text()
  return { status: res.status, html, js }
}
const fx = await (await fetch(BASE + '/api/fx', { cache: 'no-store' })).json()
console.log('fx api', { source: fx.source, as_of: fx.as_of, currencies: Object.keys(fx.rates).length, usdBuy: fx.rates.USD?.buy, usdSell: fx.rates.USD?.sell,
  fromCbe: Object.values(fx.rates).filter((r) => r.via === 'cbe').length, cross: Object.entries(fx.rates).filter(([, r]) => r.via === 'cross').map(([c]) => c).join(',') })

const home = await bundle('/'), mart = await bundle('/mart'), map = await bundle('/map')
console.log('home', { status: home.status, h1: home.html.includes('عايز إيه في شرم؟'), ratesTitleString: home.html.includes('أسعار العملات النهارده'), ratesCardInBundle: home.js.includes('rates_title'), callsFx: home.js.includes('/api/fx'), corrupted: bad(home.html) })
console.log('mart', { status: mart.status, callsFx: mart.js.includes('/api/fx'), corrupted: bad(mart.html) })
console.log('map', { status: map.status, callsFx: map.js.includes('/api/fx'), corrupted: bad(map.html) })
