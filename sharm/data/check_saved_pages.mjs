// Reads pages saved from the live site (by PowerShell, as raw bytes) and reports what is on them.
import { readFileSync, existsSync } from 'node:fs'
const read = (f) => (existsSync('E:/madmona-app/' + f) ? readFileSync('E:/madmona-app/' + f, 'utf8') : '')
const bad = (s) => /[\u2500-\u257F]/.test(s)
const h = read('_live_home.html'), j = read('_live_join.html'), s = read('_live_store.html'), d = read('_live_driver.html'), a = read('_live_admin.html')
console.log('home', { h1: h.includes('عايز إيه في شرم؟'), joinLink: h.includes('href="/join"'), joinText: h.includes('انضم كمقدم خدمة أو سواق'), corrupted: bad(h) })
console.log('join', { loaded: j.length > 0, chooseType: j.includes('اختار نوع نشاطك'), softBadge: j.includes('افتتاح تجريبي'), corrupted: bad(j) })
console.log('store', { loaded: s.includes('واجهة المحل'), corrupted: bad(s) })
console.log('driver', { loaded: d.includes('واجهة السواق'), corrupted: bad(d) })
console.log('admin', { loaded: a.includes('لوحة أدمن مضمونة'), corrupted: bad(a) })
