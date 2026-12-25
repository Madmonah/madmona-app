// Reads pages saved from the live site (by PowerShell, as raw bytes) and reports what is on them.
import { readFileSync, existsSync } from 'node:fs'
const read = (f) => (existsSync('E:/madmona-app/' + f) ? readFileSync('E:/madmona-app/' + f, 'utf8') : '')
const bad = (s) => /[\u2500-\u257F]/.test(s)
const h = read('_live_home.html'), m = read('_live_mart.html'), p = read('_live_pharmacy.html'), s = read('_live_store.html'), a = read('_live_admin.html')
console.log('home', {
  trendingTitle: h.includes('الأكتر زيارة دلوقتي'), h1: h.includes('عايز إيه في شرم؟'), softBadge: h.includes('افتتاح تجريبي'),
  martTileIsLink: h.includes('href="/mart"'), pharmacyTileIsLink: h.includes('href="/pharmacy"'), corrupted: bad(h),
})
console.log('mart', { loaded: m.length > 0, title: m.includes('مارت'), chooseStore: m.includes('اختار المحل'), corrupted: bad(m) })
console.log('pharmacy', { loaded: p.length > 0, title: p.includes('صيدلية'), chooseStore: p.includes('اختار المحل'), corrupted: bad(p) })
console.log('store', { loaded: s.length > 0, shell: s.includes('واجهة المحل'), corrupted: bad(s) })
console.log('admin', { loaded: a.length > 0, title: a.includes('لوحة أدمن مضمونة'), corrupted: bad(a) })
