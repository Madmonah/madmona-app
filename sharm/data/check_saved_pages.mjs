// Reads pages saved from the live site (by PowerShell, as raw bytes) and reports what is on them.
import { readFileSync, existsSync } from 'node:fs'
const read = (f) => (existsSync('E:/madmona-app/' + f) ? readFileSync('E:/madmona-app/' + f, 'utf8') : '')
const bad = (s) => /[\u2500-\u257F]/.test(s)
const h = read('_live_home.html'), m = read('_live_mart.html'), mp = read('_live_map.html'), s = read('_live_store.html'), a = read('_live_admin.html'), d = read('_live_driver.html')
console.log('home', {
  h1: h.includes('عايز إيه في شرم؟'), softBadge: h.includes('افتتاح تجريبي'), martLink: h.includes('href="/mart"'),
  rideTilesOpenMap: (h.match(/href="\/map"/g) || []).length, corrupted: bad(h),
})
console.log('map', { loaded: mp.length > 0, hasRideStrings: mp.includes('يبدأ من {n} دولار للاتجاه الواحد'), usdRatePassed: /usdRate\\?":\s*\d/.test(mp), minUsdPassed: /minUsd\\?":\s*5/.test(mp), corrupted: bad(mp) })
console.log('mart', { loaded: m.length > 0, chooseStore: m.includes('اختار المحل'), faresPassed: m.includes('taxi_per_km_egp'), corrupted: bad(m) })
console.log('store', { loaded: s.includes('واجهة المحل'), corrupted: bad(s) })
console.log('driver', { loaded: d.includes('واجهة السواق'), corrupted: bad(d) })
console.log('admin', { loaded: a.includes('لوحة أدمن مضمونة'), corrupted: bad(a) })
